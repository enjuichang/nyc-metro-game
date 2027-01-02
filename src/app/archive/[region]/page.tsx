import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Page } from "@/components/Page";
import { archiveDays, type ArchiveDay } from "@/lib/archive";
import { REGIONS, getRegion } from "@/lib/region";

export const metadata: Metadata = { title: "Archive · Next Stop" };

export function generateStaticParams() {
  return Object.keys(REGIONS).map((region) => ({ region }));
}

export default function ArchivePage({ params }: PageProps<"/archive/[region]">) {
  return (
    <Page title="Archive" wide>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Days params={params} />
      </Suspense>
    </Page>
  );
}

async function Days({ params }: { params: PageProps<"/archive/[region]">["params"] }) {
  const { region } = await params;
  if (!getRegion(region)) notFound();
  // Which days are open depends on the time of the request.
  await connection();
  const days = await archiveDays(region);
  const last = days.find((d) => d.lastDay);
  const open = days.filter((d) => !last || d.date >= last.date);
  const older = days.slice(open.length);
  const past = open.length - 1;
  return (
    <>
      <p className="text-muted">
        {past} past {past === 1 ? "day" : "days"} still open.{last && ` Puzzle #${last.puzzleNo} closes at midnight, New York time.`}
      </p>
      <List days={open} region={region} />
      <p className="mt-5 text-sm text-muted">A day played late is saved here, but it doesn&apos;t count for the leaderboard.</p>
      {older.length > 0 && (
        <>
          <h2 className="mt-7 text-2xl">Your older results</h2>
          <List days={older} region={region} />
        </>
      )}
    </>
  );
}

function List({ days, region }: { days: ArchiveDay[]; region: string }) {
  return (
    <ul className="mt-4 grid gap-3">
      {days.map((d) => <Day key={d.date} d={d} region={region} />)}
    </ul>
  );
}

function Day({ d, region }: { d: ArchiveDay; region: string }) {
  const at = new Date(`${d.date}T12:00:00Z`);
  const part = (o: Intl.DateTimeFormatOptions) => at.toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  const r = d.result;
  const action = d.status === "finished" ? "Result" : d.status === "started" ? "Resume" : "Play";
  return (
    <li className="flex items-center gap-2.5 border-[3px] border-ink bg-white py-2 pl-2 pr-2 sm:gap-4">
      <div className="w-12 shrink-0 sm:w-14 border-r-[3px] border-dashed border-line pr-2 text-center leading-none">
        <div className="text-sm font-bold uppercase text-stop">{part({ month: "short" })}</div>
        <div className="font-display text-3xl">{part({ day: "numeric" })}</div>
      </div>
      <div className="min-w-0 flex-1 leading-tight">
        <h3 className="whitespace-nowrap text-xl">Puzzle #{d.puzzleNo}</h3>
        <p className="text-sm text-muted">
          {d.today ? "Today" : part({ weekday: "long" })}
          {d.lastDay && d.status !== "finished" && <strong className="ml-2 text-stop">Last day</strong>}
          {d.late && d.status === "finished" && <span>, played late</span>}
        </p>
        {r && <p className="text-base"><strong>{r.station}</strong>: {r.solved ? `hint ${r.hintsUsed}` : "missed"}, {r.score.toLocaleString("en-US")} points</p>}
      </div>
      <Link href={`/daily/${region}/${d.date}`} aria-label={`${action}, puzzle ${d.puzzleNo}`} className={`btn shrink-0 whitespace-nowrap !px-3 !text-xl sm:!px-4 ${d.status === "finished" ? "btn-plain" : d.status === "started" ? "" : "btn-go"}`}>
        {action}
      </Link>
    </li>
  );
}
