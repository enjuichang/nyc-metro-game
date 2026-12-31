import type { StyleSpecification } from "maplibre-gl";

const INK = "#16294d", WATER = "#8fd3f4", LAND = "#fff3d6", PARK = "#a9dc9a";
const layer = (name: string): ["==", ["get", "layer"], string] => ["==", ["get", "layer"], name];

/** Our own drawn base map (doc 13 §8). Land, parks and lines come from /public/maps; streets load only when zoomed in. */
export function mapStyle(region: string): StyleSpecification {
  const street = { source: "streets", "source-layer": "transportation", minzoom: 12 } as const;
  const major: ["match", ["get", "class"], string[], boolean, boolean] = ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false];
  return {
    version: 8,
    sources: {
      base: { type: "geojson", data: `/maps/${region}.json`, attribution: 'Neighborhood shapes: NYC Open Data' },
      streets: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    },
    layers: [
      { id: "water", type: "background", paint: { "background-color": WATER } },
      { id: "shore", type: "line", source: "base", filter: layer("borough"), layout: { "line-join": "round" }, paint: { "line-color": "#c4ebfb", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 9, 13, 26] } },
      { id: "nearby", type: "fill", source: "base", filter: layer("nearby"), paint: { "fill-color": "#dfeccf" } },
      { id: "borough", type: "fill", source: "base", filter: layer("borough"), paint: { "fill-color": LAND } },
      { id: "park", type: "fill", source: "base", filter: layer("park"), paint: { "fill-color": PARK } },
      { id: "street-minor", type: "line", ...street, minzoom: 13, filter: ["match", ["get", "class"], ["minor", "tertiary", "service"], true, false], paint: { "line-color": "#eadbb4", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 13, 0.8, 17, 8] } },
      { id: "street-major", type: "line", ...street, filter: major, paint: { "line-color": "#f2c97a", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 12, 1, 17, 14] } },
      { id: "border", type: "line", source: "base", filter: layer("border"), paint: { "line-color": "#b9a676", "line-width": 1.5, "line-dasharray": [3, 3] } },
      { id: "coast", type: "line", source: "base", filter: layer("coast"), layout: { "line-join": "round" }, paint: { "line-color": INK, "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.6, 13, 3] } },
      {
        id: "lines", type: "line", source: "base", filter: layer("line"), layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 2, 12, 4, 15, 7],
          "line-offset": ["interpolate", ["linear"], ["zoom"], 9, ["*", 2, ["get", "slot"]], 12, ["*", 4, ["get", "slot"]], 15, ["*", 7, ["get", "slot"]]],
        },
      },
    ],
  };
}
