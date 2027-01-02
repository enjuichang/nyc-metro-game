import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Page } from "@/components/Page";
import { cookieName, verify } from "@/lib/attempt";
import { regionToday } from "@/lib/daily";
import { REGIONS, getRegion } from "@/lib/region";
import { adminClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Today's leaderboard · Next Stop" };

export function generateStaticParams() {
  return Object.keys(REGIONS).map((region) => ({ region }));
}

export default function LeaderboardPage({ params }: PageProps<"/leaderboard/[region]">) {
  return (
    <Suspense fallback={<p className="p-8 font-bold">Loading…</p>}>
      <Leaderboard params={params} />
    </Suspense>
  );
}

async function Leaderboard({ params }: { params: PageProps<"/leaderboard/[region]">["params"] }) {
  const { region } = await params;
  const cfg = getRegion(region);
  if (!cfg) notFound();
  return (
    <Page title="Today's leaderboard" wide>
      <p className="text-muted">{cfg.name}</p>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Board region={region} />
      </Suspense>
    </Page>
  );
}

async function Board({ region }: { region: string }) {
  const admin = adminClient();
  if (!admin) return <p className="mt-4 border-2 border-[#e9c98b] bg-white p-3">The leaderboard turns on once Supabase is connected.</p>;
  // Today's date can only be read for a real request, not while prerendering.
  await connection();
  const jar = await cookies();
  const date = regionToday(region);
  const mine = verify(jar.get(cookieName(region))?.value);
  const finished = !!mine && mine.d === date && mine.f;
  const { data, count, error } = await admin
    .from("daily_leaderboard")
    .select("display_name, handle, score, hints_revealed, solved, rank", { count: "exact" })
    .eq("region_id", region)
    .eq("puzzle_date", date)
    .order("rank")
    .limit(100);
  if (error) {
    console.error("leaderboard failed", error);
    return <p className="mt-6" role="alert">The leaderboard couldn&apos;t load. Try again in a moment.</p>;
  }
  // No spoilers: details show only after you finish today's puzzle (doc 09 §2).
  if (!finished) return <p className="mt-6">{count === 1 ? "1 player has" : `${count ?? 0} players have`} finished today. Finish yours to see the board.</p>;
  return (
    <table className="mt-4 w-full text-left">
      <thead className="border-b-[3px] border-ink">
        <tr><th className="px-2 py-2">#</th><th>Player</th><th className="text-right">Hints</th><th className="pr-2 text-right">Score</th></tr>
      </thead>
      <tbody>
        {(data ?? []).map((r, i) => (
          <tr key={i} className={`border-t-2 border-line ${i === 0 ? "bg-taxi" : ""}`}>
            <td className="px-2 pb-1.5 pt-2.5 font-display text-xl">{r.rank}</td>
            <td>{r.handle ?? r.display_name ?? "Player"}</td>
            <td className="text-right">{r.solved ? r.hints_revealed : "—"}</td>
            <td className="pr-2 text-right font-display text-xl">{r.score.toLocaleString("en-US")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
