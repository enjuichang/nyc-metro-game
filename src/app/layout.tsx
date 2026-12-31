import type { Metadata } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AccountLink } from "@/components/AccountLink";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-atkinson" });

export const metadata: Metadata = {
  title: "Next Stop: the daily subway station game",
  description: "Guess the mystery NYC subway station from clues about how it runs, where it is, and who rides it.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={atkinson.variable}>
      <body className="min-h-dvh flex flex-col antialiased">
        <header className="bg-band text-band-text">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
              <span aria-hidden className="inline-block h-3 w-3 rounded-full bg-white" />
              Next Stop
            </Link>
            <div className="flex gap-4 text-sm text-white/80">
              <Link href="/daily/nyc" className="hover:text-white">Daily</Link>
              <Link href="/duel" className="hover:text-white">Duel</Link>
              <Link href="/leaderboard/nyc" className="hover:text-white">Leaderboard</Link>
            </div>
            <div className="ml-auto">
              <Suspense>
                <AccountLink />
              </Suspense>
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line px-4 py-6 text-center text-xs text-muted">
          Not affiliated with or endorsed by the MTA. Schedule data from MTA GTFS.{" "}
          <Link href="/data-sources" className="underline">Data sources</Link>
          {" · "}
          <Link href="/terms" className="underline">Terms</Link>
          {" · "}
          <Link href="/privacy" className="underline">Privacy</Link>
        </footer>
      </body>
    </html>
  );
}
