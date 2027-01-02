import type { Metadata } from "next";
import { Suspense } from "react";
import { DuelMatch } from "@/components/DuelMatch";

export const metadata: Metadata = { title: "Duel · Next Stop" };

export default function DuelMatchPage({ params }: PageProps<"/duel/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12 text-muted">Boarding…</div>}>
      <Match params={params} />
    </Suspense>
  );
}

async function Match({ params }: { params: PageProps<"/duel/[id]">["params"] }) {
  const { id } = await params;
  return <DuelMatch id={id} />;
}
