import type { StyleSpecification } from "maplibre-gl";

const INK = "#16294d", WATER = "#8fd3f4", LAND = "#fff3d6", PARK = "#a9dc9a";
const layer = (name: string): ["==", ["get", "layer"], string] => ["==", ["get", "layer"], name];

type Expr = ["interpolate", ["linear"], ["zoom"], ...unknown[]];
/** Line width at zooms 9.5, 12 and 15. */
const width = (a: number, b: number, c: number) => ["interpolate", ["linear"], ["zoom"], 9.5, a, 12, b, 15, c] as Expr as never;
const offset = ["interpolate", ["linear"], ["zoom"], 9.5, ["*", 1.7, ["get", "slot"]], 12, ["*", 4, ["get", "slot"]], 15, ["*", 8, ["get", "slot"]]] as Expr as never;

/** Our own drawn base map (doc 13 §8). Land, parks and lines come from /public/maps; streets load only when zoomed in. */
export function mapStyle(region: string): StyleSpecification {
  const street = { source: "streets", "source-layer": "transportation", minzoom: 12 } as const;
  const major: ["match", ["get", "class"], string[], boolean, boolean] = ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false];
  return {
    version: 8,
    sources: {
      base: { type: "geojson", data: `/maps/${region}.json`, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, NYC Open Data' },
      streets: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    },
    layers: [
      { id: "water", type: "background", paint: { "background-color": WATER } },
      { id: "nearby", type: "fill", source: "base", filter: layer("nearby"), paint: { "fill-color": "#d9efc4" } },
      { id: "shore", type: "line", source: "base", filter: layer("coast"), layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#c4ebfb", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 8, 13, 26] } },
      { id: "city", type: "fill", source: "base", filter: layer("city"), paint: { "fill-color": LAND } },
      { id: "park", type: "fill", source: "base", filter: layer("park"), paint: { "fill-color": PARK } },
      { id: "street-minor", type: "line", ...street, minzoom: 13, filter: ["match", ["get", "class"], ["minor", "tertiary", "service"], true, false], paint: { "line-color": "#f0e2bd", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 13, 0.8, 17, 8] } },
      { id: "street-major", type: "line", ...street, filter: major, paint: { "line-color": "#f6d48e", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 12, 0.8, 17, 12], "line-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0, 12.7, 1] } },
      { id: "border", type: "line", source: "base", filter: layer("border"), paint: { "line-color": "#c9b684", "line-width": 1.5, "line-dasharray": [3, 3] } },
      { id: "coast", type: "line", source: "base", filter: layer("coast"), layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": INK, "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.2, 11, 2, 14, 3.2] } },
      // No glyphs URL, so MapLibre draws labels with the page's own fonts and needs no font server.
      { id: "water-name", type: "symbol", source: "base", filter: layer("water-name"), layout: { "text-field": ["get", "name"], "text-font": ["Overpass Italic"], "text-size": ["interpolate", ["linear"], ["zoom"], 9.5, 11, 13, 18], "text-rotate": ["get", "rotate"], "text-rotation-alignment": "map", "text-max-width": 12 }, paint: { "text-color": "#2b7fae" } },
      { id: "line-case", type: "line", source: "base", filter: layer("line"), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": LAND, "line-width": width(2.4, 6.5, 12), "line-offset": offset } },
      { id: "lines", type: "line", source: "base", filter: layer("line"), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": width(1.7, 4, 8), "line-offset": offset } },
      { id: "borough-name", type: "symbol", source: "base", filter: layer("borough-name"), maxzoom: 13, layout: { "text-field": ["get", "name"], "text-font": ["Lilita One"], "text-size": ["interpolate", ["linear"], ["zoom"], 9.5, 13, 12.5, 34], "text-letter-spacing": 0.12, "text-rotate": ["get", "rotate"], "text-rotation-alignment": "map", "text-allow-overlap": true }, paint: { "text-color": "#8a6a24", "text-halo-color": LAND, "text-halo-width": 2.5 } },
    ],
  };
}
