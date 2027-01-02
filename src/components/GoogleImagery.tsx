"use client";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { HintPayload } from "@/lib/types";
import { Street } from "./Street";

/**
 * Google's terms (3.2.3(e)) don't allow Street View or satellite images on the same screen as a non-Google
 * map, and our guess map is OpenStreetMap. So a page shows either the photos or the map, with a switch.
 */
type Panel = "photos" | "map";
const PanelContext = createContext<{ panel: Panel; show: (p: Panel) => void }>({ panel: "photos", show: () => {} });

const isPhoto = (h: HintPayload) => h.render.kind === "google_image";

/**
 * `current` is the hint on screen. A photo hint opens the photos, and any other hint opens the map,
 * until the player switches.
 */
export function usePanel(hints: HintPayload[], current: HintPayload | null, step: string | number) {
  const [choice, setChoice] = useState<{ step: string | number; panel: Panel } | null>(null);
  const hasPhotos = hints.some(isPhoto);
  const panel: Panel = !hasPhotos ? "map" : choice?.step === step ? choice.panel : current && isPhoto(current) ? "photos" : "map";
  return useMemo(() => ({ panel, show: (p: Panel) => setChoice({ step, panel: p }) }), [panel, step]);
}

export const PanelProvider = PanelContext.Provider;

/**
 * Wraps the guess map. While a photo is showing, the map is hidden and the street stands in for it.
 * The map stays mounted, so it keeps its place and zoom when the player switches back.
 */
export function MapSlot({ children }: { children: ReactNode }) {
  const { panel, show } = useContext(PanelContext);
  const photos = panel === "photos";
  return (
    <div className="relative h-full w-full">
      <div className={`h-full w-full ${photos ? "invisible **:invisible!" : ""}`}>{children}</div>
      {photos && (
        <div className="absolute inset-0 flex">
          <Street className="justify-center lg:items-end lg:justify-end lg:p-5">
            <button onClick={() => show("map")} className="btn">Show the map instead</button>
          </Street>
        </div>
      )}
    </div>
  );
}

/** `children` stands in for the picture when it can't be loaded. */
export function GoogleImage({ src, alt, width, height, children }: { src: string; alt: string; width: number; height: number; children?: ReactNode }) {
  const { panel, show } = useContext(PanelContext);
  const [failed, setFailed] = useState(false);
  if (failed) return children || <p className="border-[3px] border-ink bg-white px-4 py-6 text-muted">This photo couldn&apos;t be loaded.</p>;
  if (panel === "map") {
    return (
      <button onClick={() => show("photos")} className="btn btn-plain w-full !text-base">
        Show the photo instead of the map
      </button>
    );
  }
  // A plain <img>: next/image would store and re-encode the picture, which Google's terms don't allow.
  // It is never cropped, because Google's logo and copyright are part of the picture.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={width} height={height} onError={() => { setFailed(true); show("map"); }} className="h-auto w-full border-[3px] border-ink bg-white" />;
}
