import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cookieName, verify } from "@/lib/attempt";
import { regionToday } from "@/lib/daily";
import { REGIONS, getRegion } from "@/lib/region";
import { adminClient } from "@/lib/supabase/server";

export function generateStaticParams() {
  return Object.keys(REGIONS).map((region) => ({ region }));
}

export default function LeaderboardPage({ params }: PageProps<"/leaderboard/[region]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl px-4 py-10 text-muted">Loading…</div>}>
      <Leaderboard params={params} />
    </Suspense>
  );
}

async function Leaderboard({ params }: { params: PageProps<"/leaderboard/[region]">["params"] }) {
  const { region } = await params;
  const cfg = getRegion(region);
  if (!cfg) notFound();
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold">Today&apos;s leaderboard</h1>
      <p className="mt-1 text-muted">{cfg.name}</p>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Board region={region} />
      </Suspense>
    </div>
  );
}

async function Board({ region }: { region: string }) {
  const admin = adminClient();
  if (!admin) return <p className="mt-6 rounded-[12px] border border-line bg-card p-4 text-sm">The leaderboard turns on once Supabase is connected.</p>;
  const date = regionToday(region);
  const jar = await cookies();
  const mine = verify(jar.get(cookieName(region))?.value);
  const finished = !!mine && mine.d === date && mine.f;
  const { data, count } = await admin
    .from("daily_leaderboard")
    .select("display_name, handle, score, hints_revealed, solved, rank", { count: "exact" })
    .eq("region_id", region)
    .eq("puzzle_date", date)
    .order("rank")
    .limit(100);
  // No spoilers: details show only after you finish today's puzzle (doc 09 §2).
  if (!finished) return <p className="mt-6">{count ?? 0} players have finished today. Finish yours to see the board.</p>;
  return (
    <table className="mt-6 w-full text-left">
      <thead className="text-xs uppercase tracking-wider text-muted">
        <tr><th className="py-2">#</th><th>Player</th><th className="text-right">Hints</th><th className="text-right">Score</th></tr>
      </thead>
      <tbody>
        {(data ?? []).map((r, i) => (
          <tr key={i} className="border-t border-line">
            <td className="py-2 font-bold">{r.rank}</td>
            <td>{r.handle ?? r.display_name ?? "Player"}</td>
            <td className="text-right">{r.solved ? r.hints_revealed : "—"}</td>
            <td className="text-right font-bold">{r.score.toLocaleString("en-US")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
