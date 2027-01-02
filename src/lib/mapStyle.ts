import type { StyleSpecification } from "maplibre-gl";

const WATER = "#6cc5f0", LAND = "#fbe3ae", PARK = "#79cf62";
const layer = (name: string): ["==", ["get", "layer"], string] => ["==", ["get", "layer"], name];

type Expr = ["interpolate", ["linear"], ["zoom"], ...unknown[]];
/** Line width at zooms 9.5, 12 and 15. */
const width = (a: number, b: number, c: number) => ["interpolate", ["linear"], ["zoom"], 9.5, a, 12, b, 15, c] as Expr as never;
const offset = ["interpolate", ["linear"], ["zoom"], 9.5, ["*", 2.6, ["get", "slot"]], 12, ["*", 5, ["get", "slot"]], 15, ["*", 9, ["get", "slot"]]] as Expr as never;

/** Our own drawn base map (doc 13 §8). Land, parks and lines come from /public/maps. That shoreline is simplified for the
 *  whole city, so past zoom 12.5 land, water, parks, buildings and streets all come from detailed OpenStreetMap tiles.
 *  Names are page text, added by GuessMap. */
export function mapStyle(region: string): StyleSpecification {
  const street = { source: "streets", "source-layer": "transportation", minzoom: 12 } as const;
  const near = { source: "streets", minzoom: 12.3 } as const;
  const fadeIn: Expr = ["interpolate", ["linear"], ["zoom"], 12.3, 0, 12.5, 1];
  const fadeOut: Expr = ["interpolate", ["linear"], ["zoom"], 12.3, 1, 12.5, 0];
  const major: ["match", ["get", "class"], string[], boolean, boolean] = ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false];
  return {
    version: 8,
    sources: {
      base: { type: "geojson", data: `/maps/${region}.json`, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, NYC Open Data' },
      streets: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    },
    layers: [
      { id: "water", type: "background", paint: { "background-color": WATER } },
      { id: "nearby", type: "fill", source: "base", filter: layer("nearby"), paint: { "fill-color": "#a9dd7c" } },
      { id: "shore", type: "line", source: "base", filter: layer("coast"), layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#b4e8fb", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 8, 13, 26] } },
      { id: "city", type: "fill", source: "base", filter: layer("city"), paint: { "fill-color": LAND } },
      { id: "park", type: "fill", source: "base", filter: layer("park"), paint: { "fill-color": PARK } },
      { id: "near-land", type: "background", minzoom: 12.3, paint: { "background-color": LAND, "background-opacity": fadeIn as never } },
      { id: "near-park", type: "fill", ...near, "source-layer": "landcover", filter: ["match", ["get", "class"], ["grass", "wood", "wetland"], true, false], paint: { "fill-color": PARK, "fill-opacity": fadeIn as never } },
      { id: "near-ground", type: "fill", ...near, "source-layer": "landuse", filter: ["match", ["get", "class"], ["cemetery", "pitch", "playground", "stadium", "track"], true, false], paint: { "fill-color": ["match", ["get", "class"], "cemetery", "#9ed089", "#e9a86b"], "fill-opacity": fadeIn as never } },
      // Under the water, which hides its inner half and the seams where tiles meet.
      { id: "near-shore", type: "line", ...near, "source-layer": "water", filter: ["!=", ["get", "class"], "swimming_pool"], layout: { "line-join": "round" }, paint: { "line-color": "#a8713a", "line-width": 5, "line-opacity": fadeIn as never } },
      { id: "near-water", type: "fill", ...near, "source-layer": "water", filter: ["!=", ["get", "class"], "swimming_pool"], paint: { "fill-color": WATER, "fill-opacity": fadeIn as never } },
      { id: "street-path", type: "line", ...street, minzoom: 14.5, filter: ["match", ["get", "class"], ["path", "track"], true, false], paint: { "line-color": "#fff1c9", "line-width": 2, "line-dasharray": [2, 1.5] } },
      { id: "street-case", type: "line", ...street, minzoom: 14, filter: ["match", ["get", "class"], ["minor", "tertiary", "motorway", "trunk", "primary", "secondary"], true, false], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#c9974f", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 14, 2.6, 18, 22] } },
      { id: "street-minor", type: "line", ...street, minzoom: 13, filter: ["match", ["get", "class"], ["minor", "tertiary", "service"], true, false], paint: { "line-color": "#f3d48f", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 13, 0.8, 17, 8] } },
      { id: "street-major", type: "line", ...street, filter: major, paint: { "line-color": "#eebb5e", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 12, 0.8, 17, 12], "line-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0, 12.7, 1] } },
      // A dark south wall under each roof gives the blocks the overworld's drawn depth.
      { id: "building-wall", type: "fill", source: "streets", "source-layer": "building", minzoom: 13.6, paint: { "fill-color": "#8f5f3a", "fill-translate": [0, 3], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13.6, 0, 14.2, 1] } },
      { id: "building", type: "fill", source: "streets", "source-layer": "building", minzoom: 13.6, paint: { "fill-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 8], 6, "#f2b98a", 25, "#e0906a", 80, "#b9a5c9", 200, "#8f9fd0"], "fill-outline-color": "#8f5f3a", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13.6, 0, 14.2, 1] } },
      { id: "border", type: "line", source: "base", filter: layer("border"), paint: { "line-color": "#b98a4a", "line-width": 1.5, "line-dasharray": [3, 3] } },
      { id: "coast", type: "line", source: "base", filter: layer("coast"), layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#a8713a", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 2, 11, 2.5, 14, 4], "line-opacity": fadeOut as never } },
      { id: "line-case", type: "line", source: "base", filter: layer("line"), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": LAND, "line-width": width(5, 9, 14), "line-offset": offset } },
      { id: "lines", type: "line", source: "base", filter: layer("line"), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": width(3.4, 5.5, 9), "line-offset": offset } },
    ],
  };
}
