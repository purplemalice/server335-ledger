import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nevermore's 335 Watch",
  description: "Server 335 alliance & player war tracker for Last Asylum: Plague",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth">
      <body className="min-h-full flex flex-col bg-[#220d1c] text-white">
        {children}
      </body>
    </html>
  );
}
