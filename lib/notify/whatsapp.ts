import "server-only";
import type { SendResult } from "./email";

/**
 * WhatsApp Business Cloud API (spec Phase 3).
 * Business-initiated messages must use a pre-approved template, so the answer goes in as body params.
 */
export async function sendWhatsAppTemplate(toE164: string, template: string, params: string[]): Promise<SendResult> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) {
    console.info(`[whatsapp:dev] to=${toE164} template=${template} params=${JSON.stringify(params)}`);
    return { status: "skipped", error: "WhatsApp not configured" };
  }
  try {
    const res = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toE164.replace(/^\+/, ""),
        type: "template",
        template: {
          name: template,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
          components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: text.slice(0, 1000) })) }],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
    if (!res.ok) return { status: "failed", error: data.error?.message || `HTTP ${res.status}` };
    return { status: "sent", id: data.messages?.[0]?.id };
  } catch (e) {
    return { status: "failed", error: (e as Error).message.slice(0, 300) };
  }
}
