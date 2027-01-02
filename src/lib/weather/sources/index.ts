import type { Reading } from "../sky";
import { metar } from "./metar";
import { nws } from "./nws";

/** Station id at the source, and the name players see. Best first. */
export type Station = readonly [id: string, place: string];
/** Asks one weather service about some stations and returns what it knows in our own terms, best station first. Throws if the answer isn't what we expect. */
export type Source = (stations: readonly Station[], signal: AbortSignal) => Promise<Reading[]>;

/** Every weather service we can read. To add one, write a `Source` that returns `Reading`s and list it here. */
export const SOURCES = { metar, nws } satisfies Record<string, Source>;

/** How a region finds out its weather. Sources are tried in order until one has a fresh reading. */
export type WeatherConfig = { units: "F" | "C"; sources: { type: keyof typeof SOURCES; stations: readonly Station[] }[] };

