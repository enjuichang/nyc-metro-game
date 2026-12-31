"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { mapStyle } from "@/lib/mapStyle";
import type { ComplexSummary } from "@/lib/types";

export type MapPin = { id: string; kind: "wrong" | "right" | "answer" | "selected" };

const COLORS = { wrong: "#d93a22", right: "#0b7a4b", answer: "#0b7a4b", selected: "#ffc629" };
const INK = "#16294d";

/** Space the floating panels cover on wide screens, so the city sits between them. */
function padding(el: HTMLElement) {
  return el.clientWidth >= 1024 ? { top: 50, bottom: 50, left: 470, right: 410 } : { top: 60, bottom: 60, left: 40, right: 40 };
}

function pinElement(kind: MapPin["kind"]) {
  const el = document.createElement("div");
  const big = kind === "answer" || kind === "right";
  const mark = big
    ? '<path d="M13 19l5 5 9-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'
    : kind === "wrong" ? '<path d="M14 13l12 12M26 13l-12 12" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>' : `<circle cx="20" cy="19" r="6" fill="${INK}"/>`;
  el.innerHTML = `<svg class="pin-drop" width="${big ? 50 : 38}" height="${big ? 64 : 48}" viewBox="0 0 40 51" aria-hidden="true"><path d="M20 49C14 38 3 31 3 19a17 17 0 0 1 34 0c0 12-11 19-17 30z" fill="${COLORS[kind]}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>${mark}</svg>`;
  el.style.pointerEvents = "none";
  el.style.zIndex = big ? "2" : "1";
  return el;
}

/** The game board: a drawn subway map with every station as a stop. Tapping picks the nearest station (doc 02 §5). */
export function GuessMap({ region = "nyc", complexes, center, pins, onPick, interactive = true, fitPins = false }: {
  region?: string;
  complexes: ComplexSummary[];
  center: [number, number];
  pins: MapPin[];
  onPick?: (c: ComplexSummary) => void;
  interactive?: boolean;
  fitPins?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const ready = useRef<{ Marker: typeof Marker } | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const latest = useRef({ pins, onPick, interactive, fitPins });
  useEffect(() => { latest.current = { pins, onPick, interactive, fitPins }; });

  useEffect(() => {
    let cancelled = false;
    const live = markers.current;
    (async () => {
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (cancelled || !el.current) return;
      const xs = complexes.map((c) => c.lon), ys = complexes.map((c) => c.lat);
      const all: [[number, number], [number, number]] = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
      const m = new ml.Map({ container: el.current, style: mapStyle(region), center, zoom: 10, minZoom: 8.5, maxZoom: 17, maxBounds: [[center[0] - 0.9, center[1] - 0.5], [center[0] + 0.75, center[1] + 0.5]], attributionControl: false, dragRotate: false, pitchWithRotate: false });
      m.touchZoomRotate.disableRotation();
      map.current = m;
      // Pick the corner the floating panels leave free. Attribution has to stay visible.
      const corner = window.matchMedia("(min-width: 1024px)").matches ? "bottom-right" : "top-right";
      m.addControl(new ml.AttributionControl({ compact: true }), corner);
      m.addControl(new ml.NavigationControl({ showCompass: false }), corner);
      // The map can start hidden (phones open it on demand), so frame the city once it has a size.
      let framed = false;
      const frame = () => {
        if (framed || !el.current?.clientWidth) return;
        framed = true;
        if (!latest.current.fitPins) m.fitBounds(all, { padding: padding(el.current), animate: false });
      };
      frame();
      m.on("resize", frame);
      m.on("load", () => {
        m.addSource("links", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "links", type: "line", source: "links", layout: { "line-cap": "round" }, paint: { "line-color": INK, "line-width": 4, "line-dasharray": [0.2, 2] } });
        m.addSource("stations", {
          type: "geojson",
          data: { type: "FeatureCollection", features: complexes.map((c) => ({ type: "Feature", id: c.id, properties: { id: c.id, name: c.name }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } })) },
        });
        m.addLayer({ id: "stations", type: "circle", source: "stations", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 1.8, 12, 5, 15, 9], "circle-color": "#fff", "circle-stroke-color": INK, "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 9, 1, 12, 2.2, 15, 3.5] } });
        // No glyphs URL in the style, so MapLibre draws labels with a local font and needs no font server.
        m.addLayer({ id: "stations-label", type: "symbol", source: "stations", minzoom: 12.8, layout: { "text-field": ["get", "name"], "text-font": ["Overpass", "Arial", "sans-serif"], "text-size": 13, "text-offset": [0, 0.9], "text-anchor": "top" }, paint: { "text-color": INK, "text-halo-color": "#fff", "text-halo-width": 2 } });
        ready.current = ml;
        drawPins();
        m.on("click", (e) => {
          const { interactive: on, onPick: pick } = latest.current;
          if (!on || !pick) return;
          const p = e.lngLat;
          let best: ComplexSummary | null = null;
          let bd = Infinity;
          for (const c of complexes) {
            const d = (c.lon - p.lng) ** 2 * 0.57 + (c.lat - p.lat) ** 2; // cos(40.7°)² ≈ 0.57
            if (d < bd) { bd = d; best = c; }
          }
          if (best) pick(best);
        });
        if (latest.current.interactive) m.getCanvas().style.cursor = "crosshair";
      });
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      ready.current = null;
      live.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawPins() {
    const m = map.current, ml = ready.current;
    if (!m || !ml || !el.current) return;
    const byId = new Map(complexes.map((c) => [c.id, c]));
    // One pin per station: a later, more important kind (the answer) replaces an earlier one.
    const want = new Map<string, { kind: MapPin["kind"]; at: [number, number] }>();
    for (const p of latest.current.pins) {
      const c = byId.get(p.id);
      if (c) want.set(p.id, { kind: p.kind, at: [c.lon, c.lat] });
    }
    const key = (id: string, kind: string) => `${id}:${kind}`;
    const keep = new Set([...want].map(([id, w]) => key(id, w.kind)));
    for (const [k, mk] of markers.current) if (!keep.has(k)) { mk.remove(); markers.current.delete(k); }
    for (const [id, w] of want) {
      const k = key(id, w.kind);
      if (!markers.current.has(k)) markers.current.set(k, new ml.Marker({ element: pinElement(w.kind), anchor: "bottom" }).setLngLat(w.at).addTo(m));
    }
    const all = [...want.values()];
    const answer = all.find((w) => w.kind === "answer");
    const links = answer ? all.filter((w) => w.kind === "wrong") : [];
    (m.getSource("links") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: links.map((w) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [w.at, answer!.at] } })) });
    if (latest.current.fitPins && all.length) {
      const xs = all.map((w) => w.at[0]), ys = all.map((w) => w.at[1]);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const pad = padding(el.current);
      m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { ...pad, top: pad.top + 60 }, maxZoom: 13.5, duration: reduce ? 0 : 1200 });
    }
  }

  // Compare by content: callers build a new pins array on every render.
  const pinKey = pins.map((p) => `${p.id}:${p.kind}`).join();
  useEffect(drawPins, [pinKey, fitPins]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className="h-full w-full" role="application" aria-label="Subway map" />;
}
