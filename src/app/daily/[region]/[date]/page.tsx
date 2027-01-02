import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DailyGame } from "@/components/DailyGame";
import { regionToday } from "@/lib/daily";
import { getRegion } from "@/lib/region";

export const metadata: Metadata = { title: "Past station · Next Stop" };

/** One exact day's puzzle, reached from the archive. The API decides whether the day is still open. */
export default function PastDailyPage({ params }: PageProps<"/daily/[region]/[date]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12 text-muted">Boarding…</div>}>
      <PastDaily params={params} />
    </Suspense>
  );
}

async function PastDaily({ params }: { params: PageProps<"/daily/[region]/[date]">["params"] }) {
  const { region, date } = await params;
  const cfg = getRegion(region);
  if (!cfg || !/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  await connection();
  const today = regionToday(region);
  if (date > today) notFound();
  return <DailyGame key={date} region={cfg.id} gameName={cfg.gameName} center={cfg.center} date={date} past={date < today} />;
}
