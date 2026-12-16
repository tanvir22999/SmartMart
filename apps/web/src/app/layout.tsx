import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SmartMart | আপনার এলাকার অনলাইন মার্কেটপ্লেস",
  description: "বাংলাদেশের স্থানীয় দোকান থেকে পণ্য খুঁজুন, তুলনা করুন এবং কাছের বিশ্বস্ত বিক্রেতাদের সঙ্গে যুক্ত হোন।",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
