import type { Metadata } from "next";
import ProfileEnquiries from "@/components/ask-syncup/ProfileEnquiries";

export const metadata: Metadata = { title: "Profile Enquiries · SyncUp", robots: { index: false } };

export default function InboxPage() {
  return <ProfileEnquiries />;
}
