import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DailyGame } from "@/components/DailyGame";
import { REGIONS, getRegion } from "@/lib/region";

export const metadata: Metadata = { title: "Daily station · Next Stop" };

export function generateStaticParams() {
  return Object.keys(REGIONS).map((region) => ({ region }));
}

export default function DailyPage({ params }: PageProps<"/daily/[region]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12 text-muted">Boarding…</div>}>
      <Daily params={params} />
    </Suspense>
  );
}

async function Daily({ params }: { params: PageProps<"/daily/[region]">["params"] }) {
  const { region } = await params;
  const cfg = getRegion(region);
  if (!cfg) notFound();
  return <DailyGame region={cfg.id} gameName={cfg.gameName} center={cfg.center} />;
}
