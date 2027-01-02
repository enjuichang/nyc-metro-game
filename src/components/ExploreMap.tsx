"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, MapMouseEvent } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { NO_DATA, SHADES } from "@/lib/explore";
import { mapStyle } from "@/lib/mapStyle";
import type { ComplexSummary } from "@/lib/types";
import { NAMES, PIXELS, nameElement, sharpness } from "./GuessMap";

const INK = "#1b2147";

export type Dot = { c: ComplexSummary; /** 0 to 4, or null without a figure */ bin: number | null; on: boolean; text: string };

const size = (k: number): ExpressionSpecification => ["interpolate", ["linear"], ["zoom"], 9.5, 4 * k, 11, 6.5 * k, 12, 9 * k, 15, 14 * k];

function fitPadding(el: HTMLElement) {
  return el.clientWidth >= 1024 ? { top: 40, bottom: 40, left: 440, right: 400 } : 20;
}

/** The city with every station colored by one measure. Stations that miss the filters shrink to a small dot. */
export function ExploreMap({ region, center, dots, selected, onPick }: {
  region: string;
  center: [number, number];
  dots: Dot[];
  selected: ComplexSummary | null;
  onPick: (c: ComplexSummary | null) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const loaded = useRef(false);
  const latest = useRef({ dots, selected, onPick });
  useEffect(() => { latest.current = { dots, selected, onPick }; });

  function draw() {
    if (!loaded.current) return;
    (map.current!.getSource("stations") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: latest.current.dots.map(({ c, bin, on }) => ({ type: "Feature", properties: { id: c.id, color: bin == null ? NO_DATA : SHADES[bin], on, order: on ? 1 + (bin ?? -1) : -1 }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } })),
    });
  }
  function select() {
    const m = map.current, s = latest.current.selected;
    if (!m || !loaded.current) return;
    (m.getSource("selected") as GeoJSONSource).setData({ type: "FeatureCollection", features: s ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [s.lon, s.lat] } }] : [] });
    if (!s) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = m.getContainer().clientWidth >= 1024;
    m.easeTo({ center: [s.lon, s.lat], zoom: Math.max(m.getZoom(), 12.9), offset: wide ? [20, 0] : [0, 0], duration: still ? 0 : 900 });
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (cancelled || !el.current) return;
      const all = latest.current.dots.map((d) => d.c);
      const xs = all.map((c) => c.lon), ys = all.map((c) => c.lat);
      const m = new ml.Map({ container: el.current, style: mapStyle(region), bounds: [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], fitBoundsOptions: { padding: fitPadding(el.current) }, minZoom: 8.5, maxZoom: 18, maxBounds: [[center[0] - 0.9, center[1] - 0.5], [center[0] + 0.75, center[1] + 0.5]], attributionControl: false, dragRotate: false, pitchWithRotate: false, pixelRatio: PIXELS });
      m.touchZoomRotate.disableRotation();
      map.current = m;
      const corner = window.matchMedia("(min-width: 1024px)").matches ? "bottom-right" : "top-right";
      m.addControl(new ml.AttributionControl({ compact: true }), corner);
      m.addControl(new ml.NavigationControl({ showCompass: false }), corner);
      m.on("load", () => {
        // The lines step back so the only strong colors are the figures.
        m.setPaintProperty("lines", "line-color", "#c9ab74");
        m.addSource("stations", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addSource("selected", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "stations", type: "circle", source: "stations", layout: { "circle-sort-key": ["get", "order"] }, paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 9.5, ["case", ["get", "on"], 4, 1.5], 11, ["case", ["get", "on"], 6.5, 2.5], 12, ["case", ["get", "on"], 9, 3.5], 15, ["case", ["get", "on"], 14, 6]],
          "circle-color": ["case", ["get", "on"], ["get", "color"], "#8d7c5c"],
          "circle-stroke-color": INK,
          "circle-stroke-width": ["case", ["get", "on"], 1.6, 0],
        } });
        m.addLayer({ id: "selected", type: "circle", source: "selected", paint: { "circle-radius": size(1.5), "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ffcb2e", "circle-stroke-width": 5 } });
        m.addLayer({ id: "selected-edge", type: "circle", source: "selected", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 9.5, 11, 11, 15, 12, 18.5, 15, 26], "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": INK, "circle-stroke-width": 2 } });
        for (const [tile, layers] of [["water", ["water", "near-water"]], ["grass", ["park", "near-park"]]] as const) {
          m.loadImage(`/art/tile-${tile}.png`).then(({ data }) => {
            if (cancelled) return;
            m.addImage(tile, data, { pixelRatio: PIXELS });
            for (const layer of layers) m.setPaintProperty(layer, layer === "water" ? "background-pattern" : "fill-pattern", tile);
          }).catch(() => { /* flat color is fine */ });
        }
        const names = NAMES.map(([text, kind, lon, lat, rotate]) => new ml.Marker({ element: nameElement(text, kind, rotate) }).setLngLat([lon, lat]).addTo(m));
        const settle = () => {
          const want = sharpness(m.getZoom());
          if (m.getPixelRatio() !== want) m.setPixelRatio(want);
          for (const n of names) n.getElement().style.display = m.getZoom() < 12.3 ? "" : "none";
        };
        m.on("moveend", settle);
        settle();
        loaded.current = true;
        draw();
        if (latest.current.selected) select();
      });

      /** The nearest station within a finger's width. Ones that meet the filters win over ones that don't. */
      const under = (e: MapMouseEvent, reach: number) => {
        let best: Dot | null = null, bd = Infinity;
        for (const d of latest.current.dots) {
          const p = m.project([d.c.lon, d.c.lat]);
          const px = Math.hypot(p.x - e.point.x, p.y - e.point.y);
          if (px <= reach && px + (d.on ? 0 : reach) < bd) { bd = px + (d.on ? 0 : reach); best = d; }
        }
        return best;
      };
      const hide = () => { if (tip.current) tip.current.style.display = "none"; };
      m.on("click", (e) => { hide(); latest.current.onPick(under(e, 22)?.c ?? null); });
      m.on("mousemove", (e) => {
        const d = under(e, 14), t = tip.current;
        m.getCanvas().style.cursor = d ? "pointer" : "";
        if (!t) return;
        if (!d) { hide(); return; }
        const p = m.project([d.c.lon, d.c.lat]);
        t.children[0].textContent = d.c.name;
        t.children[1].textContent = d.text;
        Object.assign(t.style, { display: "block", left: `${p.x}px`, top: `${p.y - 14}px` });
      });
      m.on("mouseout", hide);
      m.on("movestart", hide);
    })();
    return () => {
      cancelled = true;
      loaded.current = false;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(draw, [dots]);
  useEffect(select, [selected]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={el} className="map-pixels h-full w-full" role="application" aria-label="Map of subway stations, colored by the chosen statistic. The same stations are in the list." />
      <div ref={tip} aria-hidden style={{ display: "none" }} className="pointer-events-none absolute z-10 w-max max-w-64 -translate-x-1/2 -translate-y-full border-[3px] border-ink bg-white px-2.5 py-1 text-center leading-tight">
        <div className="font-bold" />
        <div className="text-sm" />
      </div>
    </div>
  );
}
