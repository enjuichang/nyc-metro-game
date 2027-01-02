import "server-only";
import nyc from "@/data/nyc/photos.json";
import type { HintPayload } from "./types";

/**
 * Street photos near each station, by people who share them under open licenses. pipeline/build_photos.py picks them and
 * saves our own copies in public/photos, under names that say nothing about the station.
 */
type StreetPhoto = { file: string; by: string | null; source: string; year: string | null; license: string; licenseUrl: string; page: string };
const PHOTOS: Record<string, Record<string, StreetPhoto[]>> = { nyc };

export const streetPhotos = (region: string, complexId: string): StreetPhoto[] => PHOTOS[region]?.[complexId] ?? [];

/** Once a round is over, every photo links to its original. Before that, the link would show where it was taken. */
export const withOriginals = (ladder: HintPayload[], region: string, complexId: string): HintPayload[] =>
  ladder.map((h) => {
    if (h.render.kind !== "photo") return h;
    const { src, credit } = h.render;
    const page = streetPhotos(region, complexId).find((p) => src === `/photos/${p.file}.webp`)?.page;
    return page ? { ...h, render: { ...h.render, credit: { ...credit, page } } } : h;
  });
