import { redirect } from "next/navigation";

export default function Home() {
  redirect(`/u/${process.env.DEV_USER || "kushagra-chaudhary-1"}`);
}
