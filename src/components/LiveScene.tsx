"use client";

import { useEffect, useState } from "react";
import type { Sky } from "@/lib/weather/sky";
import { Scene } from "./Scene";

const EVERY_MS = 10 * 60_000;

/** The street under the city's real sky. Keeps up with the weather while the page stays open. */
export function LiveScene({ region, initial, live }: { region: string; initial: Sky; live: boolean }) {
  const [sky, setSky] = useState(initial);
  useEffect(() => {
    if (!live) return;
    let last = Date.now();
    const refresh = async () => {
      if (document.hidden || Date.now() - last < EVERY_MS) return;
      last = Date.now();
      try {
        const res = await fetch(`/api/v1/weather/${region}`);
        if (res.ok) setSky(await res.json());
      } catch {
        // Offline: keep the sky we have and try again later.
      }
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [live, region]);
  return <Scene sky={sky} />;
}
