import type { Metadata } from "next";
import { Jersey_10, Pixelify_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AccountLink } from "@/components/AccountLink";
import { NavLinks } from "@/components/NavLinks";
import { Pigeon } from "@/components/art";
import "./globals.css";

// Jersey 10 carries all text: its 2, 5 and 8 stay easy to tell apart. Pixelify Sans is only for big titles.
const jersey = Jersey_10({ weight: "400", subsets: ["latin"], variable: "--font-jersey" });
const pixel = Pixelify_Sans({ subsets: ["latin"], variable: "--font-pixel" });

export const metadata: Metadata = {
  title: "Next Stop: the daily subway station game",
  description: "Guess the mystery NYC subway station from clues about how it runs, where it is, and who rides it.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jersey.variable} ${pixel.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <header className="bg-taxi">
          <nav className="flex h-14 items-center gap-4 px-4 sm:gap-7 lg:px-5">
            <Link href="/" className="flex shrink-0 items-center gap-2 font-display text-2xl font-bold sm:text-3xl">
              <Pigeon className="-my-2 h-[52px] w-[52px]" />
              <span className="max-[430px]:sr-only">Next Stop</span>
            </Link>
            <Suspense>
              <NavLinks />
            </Suspense>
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
          {" · "}
          <Link href="/terms" className="underline">Terms</Link>
          {" · "}
          <Link href="/privacy" className="underline">Privacy</Link>
        </footer>
      </body>
    </html>
  );
}
