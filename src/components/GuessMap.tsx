"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { inArea, type Area } from "@/lib/cut";
import { LANDMARKS, type Landmark } from "@/lib/landmarks";
import { mapStyle } from "@/lib/mapStyle";
import type { ComplexSummary } from "@/lib/types";

export type MapPin = { id: string; kind: "wrong" | "right" | "answer" | "selected" };

const INK = "#1b2147";
/**
 * Zoomed out, the map is drawn at half size and scaled up, so one map pixel matches one art pixel. Up close it
 * is drawn at the screen's full resolution, where streets and buildings need the detail.
 */
export const PIXELS = 0.5;
const CLOSE_UP = 11.7;
export const sharpness = (zoom: number) => (zoom < CLOSE_UP ? PIXELS : Math.min(Math.max(window.devicePixelRatio, 1), 2));

export const NAMES: [string, "borough" | "water", number, number, number?][] = [
  ["MANHATTAN", "borough", -74.001, 40.7925, -60], ["BROOKLYN", "borough", -73.95, 40.6185], ["QUEENS", "borough", -73.772, 40.735], ["THE BRONX", "borough", -73.838, 40.838], ["STATEN ISLAND", "borough", -74.148, 40.585],
  ["Hudson River", "water", -73.95, 40.868, -62], ["Upper Bay", "water", -74.05, 40.668], ["Jamaica Bay", "water", -73.862, 40.606], ["Atlantic Ocean", "water", -73.9, 40.535],
];

/**
 * The space around the part of the map that nothing covers, so the city sits inside it. On wide screens that is either
 * between the two floating columns or under the right one, whichever leaves the map bigger.
 */
function padding(el: HTMLElement, interactive = false) {
  const { clientWidth: w, clientHeight: h } = el;
  if (h < 400) return { top: 20, bottom: 20, left: 20, right: 44 };
  if (w < 1024) return { top: 70, bottom: interactive ? 250 : 60, left: 24, right: 24 };
  const at = el.getBoundingClientRect();
  const stage = el.closest("[data-stage]");
  const box = (side: string) => stage?.querySelector(`[data-over-map=${side}]`)?.getBoundingClientRect();
  const l = box("left"), r = box("right");
  const left = (l ? l.right - at.left : 0) + 24;
  const beside = { top: 50, bottom: 50, left, right: (r ? at.right - r.left : 0) + 40 };
  const under = { top: (r ? r.bottom - at.top : 0) + 30, bottom: 40, left, right: 60 };
  const room = (p: typeof beside) => Math.min(w - p.left - p.right, h - p.top - p.bottom);
  return room(under) > room(beside) ? under : beside;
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

type Box = [left: number, top: number, right: number, bottom: number];
const overlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Where a landmark can stand without covering a station or anything else already on the map: on its spot, or else
 * just beside, above or below it. Null when there's no room. Zoomed out, a step aside could mean another borough and
 * the stops are too dense to avoid them all, so there it only takes its own spot.
 */
function standing(p: { x: number; y: number }, w: number, h: number, stops: Box[], taken: Box[], far: boolean, allowed: number): { box: Box; offset: [number, number] } | null {
  for (const [dx, dy] of far ? [[0, 0], [0, h / 2]] : [[0, 0], [w / 2 + 8, h / 2], [-w / 2 - 8, h / 2], [0, -12], [0, h + 12], [w / 2 + 8, 0], [-w / 2 - 8, 0]]) {
    const box: Box = [p.x + dx - w / 2, p.y + dy - h, p.x + dx + w / 2, p.y + dy];
    if (!taken.some((t) => overlap(t, box)) && stops.filter((s) => overlap(s, box)).length <= allowed) return { box, offset: [dx, dy] };
  }
  return null;
}

function landmarkElement(l: Landmark, small: boolean, named: boolean) {
  const el = spriteElement(`places/${l.art}${small ? "-s" : ""}`, l.size[small ? 2 : 0], l.size[small ? 3 : 1], 1);
  el.classList.add("map-place");
  if (named) {
    const label = document.createElement("div");
    label.className = "map-name map-place-name";
    label.textContent = l.note ? `${l.name}: ${l.note}` : l.name;
    el.append(label);
  }
  return el;
}

export function nameElement(text: string, kind: "borough" | "water" | "station", rotate = 0) {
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
export function GuessMap({ region = "nyc", complexes, center, pins, onPick, interactive = true, fitPins = false, area = null }: {
  region?: string;
  complexes: ComplexSummary[];
  center: [number, number];
  pins: MapPin[];
  onPick?: (c: ComplexSummary) => void;
  interactive?: boolean;
  fitPins?: boolean;
  /** The piece of map still in play. The rest is covered up, and its stations can't be picked. */
  area?: Area | null;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const ready = useRef<{ Marker: typeof Marker } | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const latest = useRef({ pins, onPick, interactive, fitPins, area });
  useEffect(() => { latest.current = { pins, onPick, interactive, fitPins, area }; });
  const relabel = useRef<() => void>(() => {});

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

  /** Cover everything outside the piece in play, and move in on it. */
  const shownArea = useRef("");
  function drawArea() {
    const m = map.current;
    const { area: a, fitPins: result, interactive: on } = latest.current;
    if (!m || !ready.current || !el.current?.clientWidth) return;
    // A photo hint takes more of the screen, so the same piece has to be framed again.
    const key = JSON.stringify([a, result ? 0 : padding(el.current, on).left, el.current.clientHeight < 400]);
    if (shownArea.current === key) return;
    const first = shownArea.current === "";
    shownArea.current = key;
    const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    const box = a && [[a.west, a.south], [a.west, a.north], [a.east, a.north], [a.east, a.south], [a.west, a.south]];
    const whole = !a || a.stations === complexes.length;
    (m.getSource("cut") as GeoJSONSource).setData({ type: "FeatureCollection", features: whole ? [] : [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [world, box!] } }] });
    m.setFilter("stations", a ? ["in", ["get", "id"], ["literal", complexes.filter((c) => inArea(a, c)).map((c) => c.id)]] : null);
    if (a && !result) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      m.fitBounds([[a.west, a.south], [a.east, a.north]], { padding: padding(el.current, on), maxZoom: 15.5, duration: first || reduce ? 0 : 1300 });
    }
    relabel.current();
  }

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
    let columns: ResizeObserver | undefined;
    (async () => {
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (cancelled || !el.current) return;
      const xs = complexes.map((c) => c.lon), ys = complexes.map((c) => c.lat);
      const all: [[number, number], [number, number]] = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
      const m = new ml.Map({ container: el.current, style: mapStyle(region), center, zoom: 10, minZoom: 8, maxZoom: 18, maxBounds: [[center[0] - 0.9, center[1] - 0.5], [center[0] + 0.75, center[1] + 0.5]], attributionControl: false, dragRotate: false, pitchWithRotate: false, pixelRatio: PIXELS });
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
        if (!latest.current.fitPins) m.fitBounds(all, { padding: padding(el.current, latest.current.interactive), animate: false });
      };
      frame();
      // A small map on a phone is part of the page: one finger scrolls past it, two move the map.
      const gestures = () => { if (el.current!.clientHeight < 400) m.cooperativeGestures.enable(); else m.cooperativeGestures.disable(); };
      // There, the map credits fold into their (i) button, so they don't cover the map.
      m.once("load", () => { if (el.current && el.current.clientHeight < 400) el.current.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"); });
      gestures();
      m.on("resize", () => { frame(); gestures(); drawArea(); });
      // The left column is wider while it holds a photo.
      const column = el.current.closest("[data-stage]")?.querySelector("[data-over-map=left]");
      if (column) { columns = new ResizeObserver(() => drawArea()); columns.observe(column); }
      m.on("moveend", () => { const want = sharpness(m.getZoom()); if (m.getPixelRatio() !== want) m.setPixelRatio(want); });
      m.on("load", () => {
        m.addSource("cut", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "cut", type: "fill", source: "cut", paint: { "fill-color": INK, "fill-opacity": 0.72 } });
        m.addLayer({ id: "cut-edge", type: "line", source: "cut", paint: { "line-color": "#ffcb2e", "line-width": 5 } });
        m.addSource("links", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "links", type: "line", source: "links", layout: { "line-cap": "round" }, paint: { "line-color": INK, "line-width": 4, "line-dasharray": [0.2, 2] } });
        m.addSource("stations", {
          type: "geojson",
          data: { type: "FeatureCollection", features: complexes.map((c) => ({ type: "Feature", id: c.id, properties: { id: c.id, name: c.name }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } })) },
        });
        m.addLayer({ id: "stations", type: "circle", source: "stations", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 9.5, 2, 11, 3.4, 12, 5, 15, 9], "circle-color": "#fff", "circle-stroke-color": INK, "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 9.5, 0.9, 11, 1.6, 12, 2.2, 15, 3.5] } });
        for (const [tile, layers] of [["water", ["water", "near-water"]], ["grass", ["park", "near-park"]]] as const) {
          m.loadImage(`/art/tile-${tile}.png`).then(({ data }) => {
            if (cancelled) return;
            m.addImage(tile, data, { pixelRatio: PIXELS });
            for (const layer of layers) m.setPaintProperty(layer, layer === "water" ? "background-pattern" : "fill-pattern", tile);
          }).catch(() => { /* flat color is fine */ });
        }
        const far = NAMES.map(([text, kind, lon, lat, rotate]) => new ml.Marker({ element: nameElement(text, kind, rotate) }).setLngLat([lon, lat]).addTo(m));
        // Station names: only what's on screen when zoomed in, skipping any that would overlap.
        const names = new Map<string, Marker>();
        const places = new Map<string, { key: string; marker: Marker }>();
        const label = () => {
          const zoom = m.getZoom();
          for (const f of far) f.getElement().style.display = zoom < 12.3 ? "" : "none";
          const keep = new Set<string>();
          const boxes: [number, number, number, number][] = [];
          const a = latest.current.area;
          // Names help once the piece is small, even on a screen too narrow to zoom in far.
          if (zoom >= 12.8 || (a && a.stations <= 30)) {
            const { clientWidth: w, clientHeight: h } = m.getContainer();
            for (const c of complexes) {
              if (!inArea(a, c)) continue;
              const p = m.project([c.lon, c.lat]);
              const half = Math.min(c.name.length * 4, 80), tall = 18 * Math.ceil(c.name.length / 20);
              if (p.x < 0 || p.y < 0 || p.x > w || p.y > h || boxes.some(([x, y, b, t]) => Math.abs(x - p.x) < half + b && p.y < y + t && y < p.y + tall)) continue;
              boxes.push([p.x, p.y, half, tall]);
              keep.add(c.id);
              if (!names.has(c.id)) names.set(c.id, new ml.Marker({ element: nameElement(c.name, "station"), anchor: "top", offset: [0, 10] }).setLngLat([c.lon, c.lat]).addTo(m));
            }
          }
          for (const [id, mk] of names) if (!keep.has(id)) { mk.remove(); names.delete(id); }

          // Landmarks go in after the stations and their names, and only on the piece in play.
          const { clientWidth: w, clientHeight: h } = m.getContainer();
          const small = zoom < 11;
          const named = zoom >= 12.8;
          const cut = a && a.stations < complexes.length;
          const dot = zoom < 11 ? 3 : zoom < 13 ? 7 : 11;
          const stops = complexes.filter((c) => inArea(a, c)).map((c) => m.project([c.lon, c.lat])).filter((p) => p.x > -20 && p.y > -20 && p.x < w + 20 && p.y < h + 20).map((p): Box => [p.x - dot, p.y - dot, p.x + dot, p.y + dot]);
          const taken: Box[] = boxes.map(([x, y, half, tall]) => [x - half, y + 8, x + half, y + 10 + tall]);
          if (zoom < 12.3) {
            const at = m.getContainer().getBoundingClientRect();
            far.forEach((f, i) => {
              const label = f.getElement().firstElementChild as HTMLElement;
              const r = label.getBoundingClientRect();
              const [x, y, long, thick] = [(r.left + r.right) / 2 - at.left, (r.top + r.bottom) / 2 - at.top, label.offsetWidth, label.offsetHeight];
              if (!thick) return; // the map is hidden, as on phones until it's opened
              // A slanted name's own box is mostly empty corners, so follow the letters in short steps instead.
              const turn = ((NAMES[i][4] ?? 0) * Math.PI) / 180;
              for (let d = -long / 2; d <= long / 2; d += thick / 2) {
                const [cx, cy] = [x + d * Math.cos(turn), y + d * Math.sin(turn)];
                taken.push([cx - thick / 2, cy - thick / 2, cx + thick / 2, cy + thick / 2]);
              }
            });
          }
          const stand = new Map<string, [number, number]>();
          for (const l of LANDMARKS[region] ?? []) {
            if (l.tier > (zoom < 11 ? 1 : zoom < 12.3 ? 2 : 3) || (cut && !inArea(a, { lon: l.at[0], lat: l.at[1] }))) continue;
            const p = m.project(l.at);
            if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue;
            const spot = standing(p, l.size[small ? 2 : 0], l.size[small ? 3 : 1], stops, taken, small, small ? 9 : zoom < 12 ? 1 : 0);
            if (!spot) continue;
            taken.push([spot.box[0] - 3, spot.box[1] - 3, spot.box[2] + 3, spot.box[3] + (named ? 34 : 3)]);
            stand.set(l.art, spot.offset);
            const key = `${small}:${named}`;
            const there = places.get(l.art);
            if (there?.key === key) { there.marker.setOffset(spot.offset); continue; }
            there?.marker.remove();
            places.set(l.art, { key, marker: new ml.Marker({ element: landmarkElement(l, small, named), anchor: "bottom", offset: spot.offset }).setLngLat(l.at).addTo(m) });
          }
          for (const [id, { marker }] of places) if (!stand.has(id)) { marker.remove(); places.delete(id); }
        };
        relabel.current = label;
        label();
        m.on("moveend", label);
        ready.current = ml;
        drawArea();
        drawPins();
        m.on("click", (e) => {
          const { interactive: on, onPick: pick } = latest.current;
          if (!on || !pick) return;
          const p = e.lngLat;
          let best: ComplexSummary | null = null;
          let bd = Infinity;
          for (const c of complexes) {
            if (!inArea(latest.current.area, c)) continue;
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
      columns?.disconnect();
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

  const areaKey = JSON.stringify(area);
  useEffect(drawArea, [areaKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className="map-pixels h-full w-full" role="application" aria-label="Subway map" />;
}
