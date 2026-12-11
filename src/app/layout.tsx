import type { Metadata } from "next";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "PrepPulse — Company-Wise LeetCode DSA Tracker",
  description:
    "Minimalist modern full-stack DSA tracker with 470+ top companies, direct LeetCode links, per-user progress sync, and authorization keys.",
};

const themeInitScript = `
(function(){
  try {
    var t = localStorage.getItem('preppulse-theme');
    var d = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (t === 'dark' || (!t && d)) document.documentElement.classList.add('dark');
    var a = localStorage.getItem('preppulse-accent');
    if (a) document.documentElement.setAttribute('data-accent', a);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
