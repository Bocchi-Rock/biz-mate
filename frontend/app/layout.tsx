import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BizMate AI — Smart Business Record-Keeping",
  description:
    "AI-powered financial record-keeping and business assistant for Sri Lankan small businesses.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('bizmate_theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 flex flex-col font-sans transition-colors">
        {children}
      </body>
    </html>
  );
}
