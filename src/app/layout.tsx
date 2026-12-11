import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Event Platform",
  description: "Organizations sign up, sign in and manage their events.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
