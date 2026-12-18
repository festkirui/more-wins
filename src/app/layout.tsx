import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MORE WINS — Daily Football Intelligence",
  description:
    "Three considered football selections. Clear analysis. Transparent results.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
