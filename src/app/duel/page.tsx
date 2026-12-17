import { Suspense } from "react";
import { DuelLobby } from "@/components/DuelLobby";

export default function DuelPage() {
  return (
    <Suspense>
      <DuelLobby />
    </Suspense>
  );
}
