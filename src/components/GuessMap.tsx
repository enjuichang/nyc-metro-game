"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { mapStyle } from "@/lib/mapStyle";
import type { ComplexSummary } from "@/lib/types";

export type MapPin = { id: string; kind: "wrong" | "right" | "answer" | "selected" };

const INK = "#1b2147";
/** The map is drawn at half size and scaled up, so one map pixel matches one art pixel. */
const PIXELS = 0.5;

const NAMES: [string, "borough" | "water", number, number, number?][] = [
  ["MANHATTAN", "borough", -74.001, 40.7925, -60], ["BROOKLYN", "borough", -73.95, 40.6185], ["QUEENS", "borough", -73.772, 40.735], ["THE BRONX", "borough", -73.838, 40.838], ["STATEN ISLAND", "borough", -74.148, 40.585],
  ["Hudson River", "water", -73.95, 40.868, -62], ["Upper Bay", "water", -74.05, 40.668], ["Jamaica Bay", "water", -73.862, 40.606], ["Atlantic Ocean", "water", -73.9, 40.535],
];

/** Space the floating panels cover on wide screens, so the city sits between them. */
function padding(el: HTMLElement) {
  return el.clientWidth >= 1024 ? { top: 50, bottom: 50, left: 470, right: 410 } : { top: 60, bottom: 60, left: 40, right: 40 };
}

/** An <img>-like sprite element at a whole-number scale. */
function spriteElement(name: string, w: number, h: number, scale: number, frames = 1, animate = "") {
  const el = document.createElement("div");
  const art = document.createElement("div");
  art.className = `sprite ${frames === 2 ? "sprite-idle" : ""} ${animate}`;
  Object.assign(art.style, { display: "block", width: `${w * scale}px`, height: `${h * scale}px`, backgroundImage: `url(/art/${name}.png)`, backgroundSize: `${frames * 100}% 100%` });
  el.append(art);
  el.style.pointerEvents = "none";
  return el;
}

function pinElement(kind: MapPin["kind"]) {
  const big = kind === "answer" || kind === "right";
  const el = kind === "selected" ? spriteElement("pigeon", 26, 26, 2, 2) : spriteElement(big ? "pin-right" : "pin-wrong", 17, 23, big ? 3 : 2, 1, "pin-drop");
  el.style.zIndex = kind === "selected" ? "3" : big ? "2" : "1";
  return el;
}

function nameElement(text: string, kind: "borough" | "water" | "station", rotate = 0) {
  const el = document.createElement("div");
  const label = document.createElement("div");
  label.textContent = text;
  label.className = `map-name map-${kind}`;
  if (rotate) label.style.transform = `rotate(${rotate}deg)`;
  el.append(label);
  el.style.pointerEvents = "none";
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

  const flight = useRef(0);
  function flyTo(mk: Marker, [lon, lat]: [number, number]) {
    const from = mk.getLngLat();
    cancelAnimationFrame(flight.current);
    if (from.lng === lon && from.lat === lat) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { mk.setLngLat([lon, lat]); return; }
    const art = mk.getElement().firstElementChild as HTMLElement;
    art.style.backgroundImage = "url(/art/pigeon-fly.png)";
    art.style.animationDuration = "0.2s";
    art.style.transform = lon < from.lng ? "scaleX(-1)" : "";
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min((t - t0) / 550, 1), e = 1 - (1 - p) ** 2;
      mk.setLngLat([from.lng + (lon - from.lng) * e, from.lat + (lat - from.lat) * e]).setOffset([0, -26 * Math.sin(Math.PI * p)]);
      if (p < 1) { flight.current = requestAnimationFrame(step); return; }
      art.style.backgroundImage = "url(/art/pigeon.png)";
      art.style.animationDuration = "";
    };
    flight.current = requestAnimationFrame(step);
  }
  useEffect(() => () => cancelAnimationFrame(flight.current), []);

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
    // The pigeon is one piece that flies between picks. Every other pin belongs to its station.
    const key = (id: string, kind: string) => (kind === "selected" ? "pigeon" : `${id}:${kind}`);
    const keep = new Set([...want].map(([id, w]) => key(id, w.kind)));
    for (const [k, mk] of markers.current) if (!keep.has(k)) { mk.remove(); markers.current.delete(k); }
    for (const [id, w] of want) {
      const k = key(id, w.kind);
      const there = markers.current.get(k);
      if (there && k === "pigeon") flyTo(there, w.at);
      if (!there) markers.current.set(k, new ml.Marker({ element: pinElement(w.kind), anchor: "bottom" }).setLngLat(w.at).addTo(m));
    }
    const all = [...want.values()];
    const answer = all.find((w) => w.kind === "answer");
    const links = answer ? all.filter((w) => w.kind === "wrong") : [];
    (m.getSource("links") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: links.map((w) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [w.at, answer!.at] } })) });
    if (latest.current.fitPins && all.length) {
      const xs = all.map((w) => w.at[0]), ys = all.map((w) => w.at[1]);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // On phones the map may have only just become visible.
      m.resize();
      const pad = padding(el.current);
      m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { ...pad, top: pad.top + 60 }, maxZoom: 13.5, duration: reduce ? 0 : 1200 });
    }
  }

  useEffect(() => {
    let cancelled = false;
    const live = markers.current;
    (async () => {
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (cancelled || !el.current) return;
      const xs = complexes.map((c) => c.lon), ys = complexes.map((c) => c.lat);
      const all: [[number, number], [number, number]] = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
      const m = new ml.Map({ container: el.current, style: mapStyle(region), center, zoom: 10, minZoom: 8.5, maxZoom: 17, maxBounds: [[center[0] - 0.9, center[1] - 0.5], [center[0] + 0.75, center[1] + 0.5]], attributionControl: false, dragRotate: false, pitchWithRotate: false, pixelRatio: PIXELS });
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
        m.addLayer({ id: "stations", type: "circle", source: "stations", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 9.5, 2, 11, 3.4, 12, 5, 15, 9], "circle-color": "#fff", "circle-stroke-color": INK, "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 9.5, 0.9, 11, 1.6, 12, 2.2, 15, 3.5] } });
        for (const [layer, tile] of [["water", "water"], ["park", "grass"]]) {
          m.loadImage(`/art/tile-${tile}.png`).then(({ data }) => {
            if (cancelled) return;
            m.addImage(tile, data, { pixelRatio: PIXELS });
            m.setPaintProperty(layer, layer === "water" ? "background-pattern" : "fill-pattern", tile);
          }).catch(() => { /* flat color is fine */ });
        }
        const far = [
          ...NAMES.map(([text, kind, lon, lat, rotate]) => new ml.Marker({ element: nameElement(text, kind, rotate) }).setLngLat([lon, lat]).addTo(m)),
          new ml.Marker({ element: spriteElement("map-ferry", 32, 17, 2) }).setLngLat([-74.063, 40.648]).addTo(m),
        ];
        new ml.Marker({ element: spriteElement("map-liberty", 22, 42, 2), anchor: "bottom" }).setLngLat([-74.0445, 40.6892]).addTo(m);
        // Station names: only what's on screen when zoomed in, skipping any that would overlap.
        const names = new Map<string, Marker>();
        const label = () => {
          const zoom = m.getZoom();
          for (const f of far) f.getElement().style.display = zoom < 12.3 ? "" : "none";
          const keep = new Set<string>();
          if (zoom >= 12.8) {
            const { clientWidth: w, clientHeight: h } = m.getContainer();
            const boxes: [number, number, number][] = [];
            for (const c of complexes) {
              const p = m.project([c.lon, c.lat]);
              const half = c.name.length * 4;
              if (p.x < 0 || p.y < 0 || p.x > w || p.y > h || boxes.some(([x, y, b]) => Math.abs(x - p.x) < half + b && Math.abs(y - p.y) < 18)) continue;
              boxes.push([p.x, p.y, half]);
              keep.add(c.id);
              if (!names.has(c.id)) names.set(c.id, new ml.Marker({ element: nameElement(c.name, "station"), anchor: "top", offset: [0, 10] }).setLngLat([c.lon, c.lat]).addTo(m));
            }
          }
          for (const [id, mk] of names) if (!keep.has(id)) { mk.remove(); names.delete(id); }
        };
        label();
        m.on("moveend", label);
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

  // Compare by content: callers build a new pins array on every render.
  const pinKey = pins.map((p) => `${p.id}:${p.kind}`).join();
  useEffect(drawPins, [pinKey, fitPins]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className="map-pixels h-full w-full" role="application" aria-label="Subway map" />;
}
