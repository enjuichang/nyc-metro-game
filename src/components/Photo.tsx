"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { HintRender } from "@/lib/types";

type PhotoRender = Extract<HintRender, { kind: "photo" }>;

/** `children` stands in for the picture when it can't be loaded. */
export function Photo({ photo, children }: { photo: PhotoRender; children?: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return children || <p className="border-[3px] border-ink bg-white px-4 py-6 text-muted">This photo couldn&apos;t be loaded.</p>;
  const { by, source, year, license, licenseUrl, page } = photo.credit;
  const where = `${source}${year ? `, ${year}` : ""}`;
  return (
    <>
      <ZoomableImage {...photo} onFail={() => setFailed(true)} />
      <p className="mt-3 text-sm text-muted">
        Photo: {by && `${by}, `}{page ? <a href={page} target="_blank" rel="noreferrer">{where}</a> : where}{photo.cropped && ", cropped"}. License: <a href={licenseUrl} target="_blank" rel="noreferrer">{license}</a>
      </p>
    </>
  );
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
 * Zooming in enlarges the picture. With `closeUps`, the server also has a sharper picture of each closer view, which
 * replaces the enlarged one once it has loaded.
 */
function ZoomableImage({ src, alt, width, height, closeUps, onFail }: PhotoRender & { onFail: () => void }) {
  const [views, setViews] = useState([WHOLE]);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const frame = useRef<HTMLDivElement>(null);
  const view = views[views.length - 1];
  const url = (v: View) => (v.scale === 1 ? src : `${src}?zoom=${v.scale}&x=${v.x * 2 * v.scale}&y=${v.y * 2 * v.scale}`);
  const waiting = !loaded[closeUps ? url(view) : src];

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
        {(closeUps ? views : views.slice(0, 1)).map((v, i) => {
          const rel = view.scale / v.scale;
          // Where the current view sits inside this picture.
          const at = (c: "x" | "y") => 0.5 + (view[c] - v[c]) * v.scale;
          return (
            // A plain <img>: the pictures are already the right size and format.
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
        <div className="absolute right-2 top-2 flex flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => zoomIn()} disabled={view.scale >= CLOSEST} aria-label="Zoom in" className="zoom-btn">+</button>
          <button onClick={zoomOut} disabled={view.scale === 1} aria-label="Zoom out" className="zoom-btn">−</button>
        </div>
      </div>
      {note && <p role="status" className="mt-2 text-sm font-bold text-stop">{note}</p>}
    </div>
  );
}
