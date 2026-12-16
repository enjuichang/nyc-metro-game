// MapLibre finds its worker relative to its own module URL, which breaks once bundled.
// Copy the worker into /public so GuessMap can point setWorkerUrl at a stable path.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/maplibre", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");
