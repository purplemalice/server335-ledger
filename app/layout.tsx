import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Server 335 · Event Ledger",
  description: "Server 335 alliance & player war tracker for Last Asylum: Plague",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth">
      <body className="min-h-full flex flex-col bg-[#f4efe6] text-[#2c2520]">
        {children}
      </body>
    </html>
  );
}
