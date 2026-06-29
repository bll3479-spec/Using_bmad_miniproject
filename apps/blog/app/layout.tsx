import type { ReactNode } from "react";
import ChatWidget from "@/components/ChatWidget";
import "./globals.css";

export const metadata = {
  title: "My Obsidian Blog",
  description: "옵시디언에서 자동 발행되는 블로그",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <main className="container">{children}</main>
        <ChatWidget />
      </body>
    </html>
  );
}
