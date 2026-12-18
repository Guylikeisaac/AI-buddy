import type { Metadata } from "next";
import GuestConversation from "@/components/ask-syncup/GuestConversation";
import { conversationView, HttpError, sessionByToken } from "@/lib/enquiries";

export const metadata: Metadata = { title: "Conversation · SyncUp", robots: { index: false, follow: false } };

export default async function GuestPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    const view = await conversationView(await sessionByToken(token), "recruiter");
    return <GuestConversation token={token} initial={view} error={null} />;
  } catch (e) {
    if (e instanceof HttpError) return <GuestConversation token={token} initial={null} error={e.message} />;
    throw e;
  }
}
