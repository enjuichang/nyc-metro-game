import { notFound } from "next/navigation";
import { DailyGame } from "@/components/DailyGame";
import { REGIONS, getRegion } from "@/lib/region";

export function generateStaticParams() {
  return Object.keys(REGIONS).map((region) => ({ region }));
}

export default async function DailyPage({ params }: PageProps<"/daily/[region]">) {
  const { region } = await params;
  const cfg = getRegion(region);
  if (!cfg) notFound();
  return <DailyGame region={cfg.id} gameName={cfg.gameName} center={cfg.center} />;
}
