import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import photos from "@/data/nyc/photos.json";
import { buildLadder } from "./ladder";
import { withOriginals } from "./photos";
import { getComplexes } from "./region";
import { getFeatures } from "./region.server";

const all = getComplexes("nyc");
const ladderOf = (id: string) => buildLadder({ region: "nyc", complex: all.find((c) => c.id === id)!, features: getFeatures("nyc", id)!, totalComplexes: all.length });

describe("street photos", () => {
  it("has a saved copy and a full credit for every photo of a real station", () => {
    for (const [id, list] of Object.entries(photos)) {
      expect(all.some((c) => c.id === id)).toBe(true);
      for (const p of list) {
        expect(existsSync(`public/photos/${p.file}.webp`)).toBe(true);
        expect(p.source && p.license && p.licenseUrl.startsWith("https://") && p.page.startsWith("https://")).toBe(true);
      }
    }
  });

  it("links to the originals only once the round is over", () => {
    const id = Object.keys(photos)[0];
    const pages = (l: ReturnType<typeof ladderOf>) => l.flatMap((h) => (h.render.kind === "photo" && h.render.credit.page ? [h.typeId] : []));
    expect(pages(ladderOf(id))).toEqual([]);
    expect(pages(withOriginals(ladderOf(id), "nyc", id))).toContain("photo.street");
  });

  it("gives every station 8 hints, and ends on the view from above", () => {
    for (const c of all) {
      const l = ladderOf(c.id);
      expect(l).toHaveLength(8);
      expect(l[7].typeId).toBe("photo.above");
    }
  });
});
