import type { Metadata } from "next";
import "@fontsource-variable/syne";
import "@fontsource-variable/sora";
import "./globals.css";
import "./interface.css";

export const metadata: Metadata = {
  title: "BriefReady — Project brief review",
  description:
    "Turn a client message into a project brief, a task list and a reply with the right follow-up questions.",
};
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
