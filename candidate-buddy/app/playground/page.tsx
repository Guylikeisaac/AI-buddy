import { notFound } from "next/navigation";
import { isDemo } from "@/lib/demo";
import DemoBar from "@/components/DemoBar";
import Playground from "@/components/Playground";

export const metadata = { title: "Playground · SyncUp" };

/** Development only: trigger every state and event by hand. The site itself never shows these buttons. */
export default function PlaygroundPage() {
  if (!isDemo()) notFound();
  return <><DemoBar /><Playground /></>;
}
