import type { Metadata } from "next";
import Link from "next/link";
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
      <body className="min-h-full flex flex-col bg-[#220d1c] text-white selection:bg-amber-400 selection:text-[#1d0a18]">
        {/* Persistent Top Navigation */}
        <header className="sticky top-0 z-40 border-b border-[#4a1d3d] bg-[#190915]/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-950/80 text-base shadow-sm group-hover:border-amber-400/60">
                🐦‍⬛
              </span>
              <div>
                <span className="block text-sm font-extrabold tracking-wide text-white group-hover:text-amber-300 transition-colors">
                  Nevermore&apos;s 335 Watch
                </span>
                <span className="block text-[11px] text-pink-200/60">
                  Server 335 Command &amp; War Ledger
                </span>
              </div>
            </Link>

            <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Link
                href="/"
                className="rounded-lg border border-transparent px-3 py-1.5 text-xs font-semibold text-pink-100/85 transition hover:border-[#562247] hover:bg-[#2e1227] hover:text-white"
              >
                📊 War Tracker
              </Link>
              <Link
                href="/desk"
                className="rounded-lg border border-transparent px-3 py-1.5 text-xs font-semibold text-pink-100/85 transition hover:border-[#562247] hover:bg-[#2e1227] hover:text-white"
              >
                🛡️ Officers&apos; Desk
              </Link>
              <Link
                href="/city-distributor"
                className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-[#3e1935] hover:text-amber-200"
              >
                🗺️ City Map
              </Link>
            </nav>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 flex flex-col">{children}</main>

        {/* Footer */}
        <footer className="border-t border-[#3d1733] bg-[#190915] px-6 py-4 text-center text-xs text-pink-200/50">
          Nevermore&apos;s 335 Watch &bull; Server 335 Last Asylum: Plague Ledger
        </footer>
      </body>
    </html>
  );
}
