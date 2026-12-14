import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

let transport: Transporter | null = null;

export type SendResult = { status: "sent" | "skipped" | "failed"; id?: string; error?: string };

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<SendResult> {
  if (!process.env.SMTP_HOST) {
    console.info(`[email:dev] to=${to} subject="${subject}"\n${text}`);
    return { status: "skipped", error: "SMTP_HOST not configured" };
  }
  try {
    transport ??= nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    const info = await transport.sendMail({ from: process.env.EMAIL_FROM || "SyncUp <no-reply@syncup.in>", to, subject, html, text });
    return { status: "sent", id: info.messageId };
  } catch (e) {
    return { status: "failed", error: (e as Error).message.slice(0, 300) };
  }
}

/* ---------- templates ---------- */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f2;font-family:Inter,Arial,sans-serif;color:#111">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:14px;border:1px solid #e6e6e3">
  <tr><td style="padding:28px 28px 8px;font-weight:800;font-size:18px">▲ SyncUp</td></tr>
  <tr><td style="padding:8px 28px 28px;font-size:15px;line-height:1.6">${body}</td></tr>
  </table><p style="font-size:12px;color:#888;margin-top:16px">You’re getting this because of a profile enquiry on SyncUp.</p>
  </td></tr></table></body></html>`;
}
const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-weight:600;padding:11px 18px;border-radius:9px;margin-top:8px">${esc(label)}</a>`;
const quote = (s: string) =>
  `<div style="background:#f6f6f4;border-left:3px solid #3b82f6;padding:12px 14px;border-radius:6px;margin:8px 0 16px">${esc(s)}</div>`;

export function candidateEnquiryEmail(p: { candidateName: string; question: string; channel: string; inboxUrl: string }) {
  const ch = p.channel === "email" ? "Email" : "WhatsApp";
  return {
    subject: "New profile enquiry on SyncUp",
    html: layout(`<p>Hi ${esc(p.candidateName)},</p><p>Someone viewing your profile wants to know:</p>${quote(p.question)}
      <p>They want the response by <b>${ch}</b>. You can reply or decline. Your contact details stay private.</p>${button(p.inboxUrl, "Reply to Enquiry")}`),
    text: `Someone viewing your profile wants to know: "${p.question}". They want the response by ${ch}. Reply: ${p.inboxUrl}`,
  };
}

export function recruiterAnswerEmail(p: { candidateName: string; question: string; answer: string; link: string }) {
  return {
    subject: `${p.candidateName} answered your question on SyncUp`,
    html: layout(`<p>You asked:</p>${quote(p.question)}<p><b>${esc(p.candidateName)}</b> replied:</p>${quote(p.answer)}${button(p.link, "View Conversation")}
      <p style="font-size:12px;color:#888;margin-top:20px">This private link only works for you and expires automatically.</p>`),
    text: `You asked: "${p.question}"\n${p.candidateName} replied: "${p.answer}"\nView conversation: ${p.link}`,
  };
}

export function recruiterDeclinedEmail(p: { candidateName: string; question: string; link: string }) {
  return {
    subject: `Update on your question to ${p.candidateName}`,
    html: layout(`<p>You asked:</p>${quote(p.question)}<p>${esc(p.candidateName)} has chosen not to share this information right now.</p>${button(p.link, "View Conversation")}`),
    text: `${p.candidateName} has chosen not to share this information right now. ${p.link}`,
  };
}
