import type { Metadata } from "next";
import { Lilita_One, Overpass } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AccountLink } from "@/components/AccountLink";
import { Pigeon } from "@/components/art";
import "./globals.css";

const lilita = Lilita_One({ weight: "400", subsets: ["latin"], variable: "--font-lilita" });
// Overpass is an open typeface based on Highway Gothic, the lettering on US street signs.
const overpass = Overpass({ subsets: ["latin"], variable: "--font-overpass" });

export const metadata: Metadata = {
  title: "Next Stop: the daily subway station game",
  description: "Guess the mystery NYC subway station from clues about how it runs, where it is, and who rides it.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${lilita.variable} ${overpass.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <header className="bg-taxi">
          <nav className="flex h-14 items-center gap-4 px-4 sm:gap-7 lg:px-5">
            <Link href="/" className="flex shrink-0 items-center gap-2 font-display text-xl sm:text-2xl">
              <Pigeon className="h-9 w-9" />
              <span className="max-[430px]:sr-only">Next Stop</span>
            </Link>
            <div className="flex gap-4 pt-0.5 font-bold sm:gap-6">
              <Link href="/daily/nyc" className="decoration-[3px] underline-offset-4 hover:underline">Daily</Link>
              <Link href="/duel" className="decoration-[3px] underline-offset-4 hover:underline">Duel</Link>
              <Link href="/leaderboard/nyc" className="decoration-[3px] underline-offset-4 hover:underline">Leaderboard</Link>
            </div>
            <div className="ml-auto">
              <Suspense>
                <AccountLink />
              </Suspense>
            </div>
          </nav>
          <div aria-hidden className="checker border-y-[3px] border-ink" />
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="border-t-[3px] border-ink bg-band px-4 py-5 text-center text-sm text-band-text">
          Not affiliated with or endorsed by the MTA. Schedule data from MTA GTFS.{" "}
          <Link href="/data-sources" className="underline">Data sources</Link>
        </footer>
      </body>
    </html>
  );
}
