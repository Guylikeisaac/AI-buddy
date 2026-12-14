import "server-only";
import { cols, type ProfileEnquiryDoc, type UserDoc, type NotificationLogDoc } from "../db";
import { candidateEnquiryEmail, recruiterAnswerEmail, recruiterDeclinedEmail, sendEmail, type SendResult } from "./email";
import { sendWhatsAppTemplate } from "./whatsapp";

const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");

async function log(entry: Omit<NotificationLogDoc, "createdAt">, r?: SendResult) {
  const { logs } = await cols();
  await logs.insertOne({
    ...entry,
    ...(r ? { status: r.status, providerMessageId: r.id, error: r.error } : {}),
    createdAt: new Date(),
  });
}

/** Spec §4: in-app notification + email to the candidate's registered address. */
export async function notifyCandidate(enq: ProfileEnquiryDoc, user: UserDoc) {
  const base = { enquiryId: enq.enquiryId, sessionId: enq.sessionId, recipient: "candidate" as const, event: "enquiry_created" as const };
  await log({ ...base, channel: "in_app", to: user.username, status: "sent", read: false });
  const m = candidateEnquiryEmail({ candidateName: user.name, question: enq.question, channel: enq.channel, inboxUrl: `${appUrl()}/inbox` });
  const r = await sendEmail(user.email, m.subject, m.html, m.text);
  await log({ ...base, channel: "email", to: user.email.replace(/^(.).*(@.*)$/, "$1***$2"), status: r.status }, r);
}

/** Spec §5: deliver the answer (or decline) through the recruiter's chosen channel. */
export async function notifyRecruiter(enq: ProfileEnquiryDoc, user: UserDoc, link: string, answer: string | null) {
  const event = answer ? ("enquiry_answered" as const) : ("enquiry_declined" as const);
  const base = { enquiryId: enq.enquiryId, sessionId: enq.sessionId, recipient: "recruiter" as const, event, to: enq.contactMasked };
  let r: SendResult;
  if (enq.channel === "email") {
    const m = answer
      ? recruiterAnswerEmail({ candidateName: user.name, question: enq.question, answer, link })
      : recruiterDeclinedEmail({ candidateName: user.name, question: enq.question, link });
    r = await sendEmail(enq.contact, m.subject, m.html, m.text);
  } else {
    r = answer
      ? await sendWhatsAppTemplate(enq.contact, process.env.WHATSAPP_TEMPLATE_ANSWER || "profile_enquiry_answer", [user.name, answer, link])
      : await sendWhatsAppTemplate(enq.contact, process.env.WHATSAPP_TEMPLATE_DECLINED || "profile_enquiry_declined", [user.name, link]);
  }
  await log({ ...base, channel: enq.channel, status: r.status }, r);
  return r;
}
