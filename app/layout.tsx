import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Study Buddy",
  description: "Friendly Hinglish mentor for chill, realistic study plans."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
