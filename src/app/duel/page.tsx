import type { Metadata } from "next";
import { Suspense } from "react";
import { DuelLobby } from "@/components/DuelLobby";

export const metadata: Metadata = { title: "Duel · Next Stop" };

export default function DuelPage() {
  return (
    <Suspense>
      <DuelLobby />
    </Suspense>
  );
}
