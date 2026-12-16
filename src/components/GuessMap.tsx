"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { useEffect, useRef } from "react";
import type { ComplexSummary } from "@/lib/types";

export type MapPin = { id: string; kind: "wrong" | "right" | "answer" | "selected" };

const COLORS = { wrong: "#D64541", right: "#1F9D55", answer: "#1F9D55", selected: "#2F6FEB" };
const STYLE = "https://tiles.openfreemap.org/styles/positron";

/** Clean basemap with every station as a dot. Tapping picks the nearest station (doc 02 §5). */
export function GuessMap({ complexes, center, pins, onPick, interactive = true, fitPins = false }: {
  complexes: ComplexSummary[];
  center: [number, number];
  pins: MapPin[];
  onPick?: (c: ComplexSummary) => void;
  interactive?: boolean;
  fitPins?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const loaded = useRef(false);
  const onPickRef = useRef(onPick);
  const pinsRef = useRef(pins);
  const interactiveRef = useRef(interactive);
  onPickRef.current = onPick;
  pinsRef.current = pins;
  interactiveRef.current = interactive;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (cancelled || !el.current) return;
      const m = new ml.Map({ container: el.current, style: STYLE, center, zoom: 10.3, attributionControl: { compact: true } });
      map.current = m;
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        loaded.current = true;
        m.addSource("stations", {
          type: "geojson",
          data: { type: "FeatureCollection", features: complexes.map((c) => ({ type: "Feature", id: c.id, properties: { id: c.id, name: c.name }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } })) },
        });
        m.addLayer({ id: "stations", type: "circle", source: "stations", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 2.5, 14, 6], "circle-color": "#111418", "circle-stroke-color": "#fff", "circle-stroke-width": 1 } });
        m.addLayer({ id: "stations-label", type: "symbol", source: "stations", minzoom: 13.5, layout: { "text-field": ["get", "name"], "text-size": 11, "text-offset": [0, 1.1], "text-anchor": "top" }, paint: { "text-color": "#111418", "text-halo-color": "#fff", "text-halo-width": 1.5 } });
        m.addSource("pins", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "pins", type: "circle", source: "pins", paint: { "circle-radius": 9, "circle-color": ["get", "color"], "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });
        drawPins();
        m.on("click", (e) => {
          if (!interactiveRef.current || !onPickRef.current) return;
          const p = e.lngLat;
          let best: ComplexSummary | null = null;
          let bd = Infinity;
          for (const c of complexes) {
            const d = (c.lon - p.lng) ** 2 * 0.57 + (c.lat - p.lat) ** 2; // cos(40.7°)² ≈ 0.57
            if (d < bd) { bd = d; best = c; }
          }
          if (best) onPickRef.current(best);
        });
        m.on("mouseenter", "stations", () => (m.getCanvas().style.cursor = "pointer"));
        m.on("mouseleave", "stations", () => (m.getCanvas().style.cursor = ""));
      });
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      loaded.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawPins() {
    const m = map.current;
    if (!m || !loaded.current) return;
    const byId = new Map(complexes.map((c) => [c.id, c]));
    const feats = pinsRef.current
      .map((p) => ({ p, c: byId.get(p.id) }))
      .filter((x) => x.c)
      .map(({ p, c }) => ({ type: "Feature" as const, properties: { color: COLORS[p.kind] }, geometry: { type: "Point" as const, coordinates: [c!.lon, c!.lat] } }));
    (m.getSource("pins") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: feats });
    if (fitPins && feats.length > 1) {
      const xs = feats.map((f) => f.geometry.coordinates[0]), ys = feats.map((f) => f.geometry.coordinates[1]);
      m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 60, maxZoom: 14, duration: 600 });
    } else if (fitPins && feats.length === 1) {
      m.easeTo({ center: feats[0].geometry.coordinates as [number, number], zoom: 13, duration: 600 });
    }
  }

  useEffect(drawPins, [pins, fitPins]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className="h-full min-h-72 w-full overflow-hidden rounded-[12px] border border-line" />;
}
