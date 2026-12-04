import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BizMate AI — Smart Business Record-Keeping",
  description:
    "AI-powered financial record-keeping and business assistant for Sri Lankan small businesses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-neutral-50 text-neutral-900 flex flex-col font-sans">
        {children}
      </body>
    </html>
  );
}
