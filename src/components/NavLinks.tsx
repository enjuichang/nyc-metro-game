"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/daily/nyc", "Daily"], ["/duel", "Duel"], ["/leaderboard/nyc", "Leaderboard"], ["/archive/nyc", "Archive"], ["/explore/nyc", "Explore"]] as const;

/** Main links. The current one sits on a green street sign. Phones have no room for Archive and Explore: both are on the home page. */
export function NavLinks() {
  const path = usePathname();
  return (
    <div className="flex gap-0.5 font-bold sm:gap-2">
      {LINKS.map(([href, label]) => {
        // A past day lives under the daily's address but belongs to the archive.
        const on = (/^\/daily\/[^/]+\/./.test(path) ? "/archive/nyc" : path).startsWith(href);
        return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`${label === "Archive" ? "max-sm:hidden" : label === "Explore" ? "max-md:hidden" : ""} border-[3px] px-2 py-0.5 sm:px-3 ${on ? "border-ink bg-go text-white" : "border-transparent hover:border-ink"}`}>{label}</Link>;
      })}
    </div>
  );
}
