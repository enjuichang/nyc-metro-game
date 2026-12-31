"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/daily/nyc", "Daily"], ["/duel", "Duel"], ["/leaderboard/nyc", "Leaderboard"]] as const;

/** Main links. The current one sits on a green street sign. */
export function NavLinks() {
  const path = usePathname();
  return (
    <div className="flex gap-0.5 font-bold sm:gap-2">
      {LINKS.map(([href, label]) => {
        const on = path.startsWith(href);
        return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`rounded-md border-2 px-2 pb-0.5 pt-1 sm:px-3 ${on ? "border-ink bg-go text-white" : "border-transparent hover:border-ink"}`}>{label}</Link>;
      })}
    </div>
  );
}
