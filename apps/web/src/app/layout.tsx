import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-bengali/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartMart | আপনার এলাকার অনলাইন মার্কেটপ্লেস",
  description: "বাংলাদেশের স্থানীয় দোকান থেকে পণ্য খুঁজুন, তুলনা করুন এবং কাছের বিশ্বস্ত বিক্রেতাদের সঙ্গে যুক্ত হোন।",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
