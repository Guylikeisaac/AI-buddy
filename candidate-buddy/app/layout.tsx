import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import BuddyLoader from "@/components/buddy/BuddyLoader";
import "@/components/demo.css";

// Both fonts are files in app/fonts (free, SIL Open Font License), so nothing waits for Google's servers
const inter = localFont({ src: "./fonts/inter-latin.woff2", weight: "100 900", variable: "--font-inter" });
// the mascot's handwriting, same as the recruiter bot
const caveat = localFont({ src: "./fonts/caveat-latin.woff2", weight: "700", variable: "--font-caveat" });

export const metadata: Metadata = { title: "SyncUp mascot demo" };
// viewportFit: lets safe-area insets work, so the mascot clears the iPhone home bar
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${caveat.variable}`}>
      <body>
        <main>{children}</main>
        <BuddyLoader />
      </body>
    </html>
  );
}
