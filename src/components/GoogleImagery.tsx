"use client";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { HintPayload } from "@/lib/types";

/**
 * Google's terms (3.2.3(e)) don't allow Street View or satellite images on the same screen as a non-Google
 * map, and our guess map is OpenStreetMap. So a page shows either the photos or the map, with a switch.
 */
type Panel = "photos" | "map";
const PanelContext = createContext<{ panel: Panel; show: (p: Panel) => void }>({ panel: "photos", show: () => {} });

const isPhoto = (h: HintPayload) => h.render.kind === "google_image";

/**
 * `current` is the newest hint. A new photo hint opens the photos, and any other hint opens the map,
 * until the player switches.
 */
export function usePanel(hints: HintPayload[], current: HintPayload | null, step: string | number) {
  const [choice, setChoice] = useState<{ step: string | number; panel: Panel } | null>(null);
  const hasPhotos = hints.some(isPhoto);
  const panel: Panel = !hasPhotos ? "map" : choice?.step === step ? choice.panel : current && isPhoto(current) ? "photos" : "map";
  return useMemo(() => ({ panel, show: (p: Panel) => setChoice({ step, panel: p }) }), [panel, step]);
}

export const PanelProvider = PanelContext.Provider;

/** Wraps the guess map: shows it, or a button to swap the photos for it. */
export function MapSlot({ children }: { children: ReactNode }) {
  const { panel, show } = useContext(PanelContext);
  if (panel === "map") return children;
  return (
    <button onClick={() => show("map")} className="w-full rounded-[12px] border border-line bg-card px-4 py-3 text-sm font-bold text-accent">
      Show the map instead of the photo
    </button>
  );
}

export function GoogleImage({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  const { panel, show } = useContext(PanelContext);
  const [failed, setFailed] = useState(false);
  if (panel === "map") {
    return (
      <button onClick={() => show("photos")} className="w-full rounded-lg bg-paper px-4 py-3 text-sm font-bold text-accent">
        Show the photo instead of the map
      </button>
    );
  }
  if (failed) return <p className="rounded-lg bg-paper px-4 py-6 text-sm text-muted">This photo couldn&apos;t be loaded.</p>;
  // A plain <img>: next/image would store and re-encode the picture, which Google's terms don't allow.
  // It is never cropped, because Google's logo and copyright are part of the picture.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={width} height={height} onError={() => setFailed(true)} className="h-auto w-full rounded-lg bg-paper" />;
}
