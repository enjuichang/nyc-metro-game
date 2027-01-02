"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  return <ZoomableImage src={src} alt={alt} width={width} height={height} onFail={() => { setFailed(true); show("map"); }} />;
}

/** x and y are the view's center as a fraction of the whole picture. */
type View = { scale: number; x: number; y: number };
const WHOLE: View = { scale: 1, x: 0.5, y: 0.5 };
const CLOSEST = 4;

/** The view twice as close around a point, kept inside the picture and on the steps the server accepts. */
function closer(v: View, x: number, y: number): View {
  const scale = v.scale * 2;
  const snap = (n: number) => Math.min(2 * scale - 1, Math.max(1, Math.round(n * 2 * scale))) / (2 * scale);
  return { scale, x: snap(x), y: snap(y) };
}

/**
 * Every view is its own complete picture from Google, so up close it is sharp and still carries Google's logo and
 * copyright. Each one is billed, so views are only fetched on request, and the ones passed through stay mounted for
 * the way back. While a view loads, the picture before it is enlarged in its place.
 */
function ZoomableImage({ src, alt, width, height, onFail }: { src: string; alt: string; width: number; height: number; onFail: () => void }) {
  const [views, setViews] = useState([WHOLE]);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const frame = useRef<HTMLDivElement>(null);
  const view = views[views.length - 1];
  const url = (v: View) => (v.scale === 1 ? src : `${src}?zoom=${v.scale}&x=${v.x * 2 * v.scale}&y=${v.y * 2 * v.scale}`);
  const waiting = !loaded[url(view)];

  /** Zooms in on a point of the frame, given as fractions of it. */
  const zoomIn = (fx = 0.5, fy = 0.5) => {
    if (waiting || view.scale >= CLOSEST) return;
    setNote("");
    setViews([...views, closer(view, view.x + (fx - 0.5) / view.scale, view.y + (fy - 0.5) / view.scale)]);
  };
  const zoomOut = () => { setNote(""); if (views.length > 1) setViews(views.slice(0, -1)); };

  // React's own wheel listener can't stop the page from scrolling, so this one is added by hand.
  const act = useRef({ zoomIn, zoomOut, view });
  useEffect(() => { act.current = { zoomIn, zoomOut, view }; });
  useEffect(() => {
    const el = frame.current!;
    let last = 0;
    const onWheel = (e: WheelEvent) => {
      const { zoomIn, zoomOut, view } = act.current;
      const into = e.deltaY < 0;
      // At either end the page scrolls as usual.
      if (!e.ctrlKey && (!e.deltaY || (into ? view.scale >= CLOSEST : view.scale === 1))) return;
      e.preventDefault();
      // One step per gesture: a trackpad sends dozens of events for each.
      const quiet = e.timeStamp - last > 250;
      last = e.timeStamp;
      if (!quiet) return;
      const r = el.getBoundingClientRect();
      if (into) zoomIn((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      else zoomOut();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div className="max-lg:-mx-2">
      <div
        ref={frame}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); zoomIn((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}
        className={`relative overflow-hidden border-[3px] border-ink bg-white ${view.scale < CLOSEST ? "cursor-zoom-in" : ""}`}
      >
        {views.map((v, i) => {
          const rel = view.scale / v.scale;
          // Where the current view sits inside this picture.
          const at = (c: "x" | "y") => 0.5 + (view[c] - v[c]) * v.scale;
          return (
            // A plain <img>: next/image would store and re-encode the picture, which Google's terms don't allow.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={url(v)}
              src={url(v)}
              alt={i === 0 ? alt : ""}
              width={width}
              height={height}
              onLoad={() => setLoaded((l) => ({ ...l, [url(v)]: true }))}
              onError={() => { if (i === 0) return onFail(); setViews(views.slice(0, i)); setNote("The closer view couldn't be loaded. Try again in a moment."); }}
              style={{ transformOrigin: "0 0", transform: `scale(${rel}) translate(${(0.5 / rel - at("x")) * 100}%, ${(0.5 / rel - at("y")) * 100}%)` }}
              className={`w-full transition-[transform,opacity] duration-300 motion-reduce:transition-none ${i ? "absolute inset-0 h-full" : "h-auto"} ${i && !loaded[url(v)] ? "opacity-0" : ""}`}
            />
          );
        })}
        {/* Top right, clear of Google's logo and copyright along the bottom. */}
        <div className="absolute right-2 top-2 flex flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => zoomIn()} disabled={view.scale >= CLOSEST} aria-label="Zoom in" className="zoom-btn">+</button>
          <button onClick={zoomOut} disabled={view.scale === 1} aria-label="Zoom out" className="zoom-btn">−</button>
        </div>
      </div>
      {note && <p role="status" className="mt-2 text-sm font-bold text-stop">{note}</p>}
    </div>
  );
}
