import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import { connection } from "next/server";
import { getStudio } from "@/lib/data";
import "./globals.css";

const display = Newsreader({ subsets: ["latin", "vietnamese"], variable: "--font-display" });
const body = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-body" });

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const { name } = await getStudio();
  return {
    title: { default: `${name} | Nails and spa`, template: `%s | ${name}` },
    description: `Nails, facials and massage at ${name}. Pick a service, a person and a time, and book online.`,
  };
}

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
