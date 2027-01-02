import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Explore } from "@/components/Explore";
import { exploreData } from "@/lib/explore.server";
import { REGIONS, getComplexes, getRegion } from "@/lib/region";

export const metadata: Metadata = { title: "Explore the city · Next Stop", description: "See income, race and ethnicity, and newcomers around every subway station, and filter for the stations you want." };

export function generateStaticParams() {
  return Object.keys(REGIONS).map((region) => ({ region }));
}

export default function ExplorePage({ params }: PageProps<"/explore/[region]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12 text-muted">Loading the city…</div>}>
      <City params={params} />
    </Suspense>
  );
}

async function City({ params }: { params: PageProps<"/explore/[region]">["params"] }) {
  const { region } = await params;
  const cfg = getRegion(region);
  const data = cfg && exploreData(region);
  if (!data) notFound();
  return <Explore region={region} center={cfg.center} complexes={getComplexes(region)} data={data} />;
}
