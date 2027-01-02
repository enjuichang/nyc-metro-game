import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import sharp from "sharp";
import { aerialPhoto, aerialToken, IMAGE_SIZE, readAerialToken, readZoom, tilesFor, WHOLE } from "./imagery";
import { getComplexes } from "./region";

const c = getComplexes("nyc")[0];
const ref = { region: "nyc", complexId: c.id };
afterEach(() => vi.unstubAllGlobals());

describe("aerial photo tokens", () => {
  it("round-trips, stays the same between polls and hides the station", () => {
    const t = aerialToken(ref);
    expect(readAerialToken(t)).toEqual(ref);
    expect(aerialToken(ref)).toBe(t);
    expect(Buffer.from(t, "base64url").toString("latin1")).not.toContain(c.id);
  });

  it("rejects forged tokens", () => {
    const t = aerialToken(ref);
    expect(readAerialToken((t[0] === "A" ? "B" : "A") + t.slice(1))).toBeNull();
    expect(readAerialToken("nope")).toBeNull();
    expect(readAerialToken("")).toBeNull();
  });
});

describe("zoom", () => {
  const read = (q: string) => readZoom(new URLSearchParams(q));

  it("accepts only views inside the picture", () => {
    expect(read("")).toEqual(WHOLE);
    expect(read("zoom=2&x=1&y=3")).toEqual({ scale: 2, x: 0.25, y: 0.75 });
    for (const q of ["zoom=1&x=1&y=1", "zoom=8&x=3&y=3", "zoom=2&x=0&y=1", "zoom=2&x=4&y=1", "zoom=2&x=1.5&y=1", "zoom=0.5&x=1&y=1", "zoom=2"]) expect(read(q)).toBeNull();
  });

  it("covers the whole picture with tiles, one level deeper for each step closer", () => {
    for (const [zoom, level] of [[WHOLE, 18], [{ scale: 2, x: 0.25, y: 0.75 }, 19], [{ scale: 4, x: 0.125, y: 0.125 }, 20]] as const) {
      const tiles = tilesFor(c.lat, c.lon, zoom);
      expect(new Set(tiles.map((t) => t.z))).toEqual(new Set([level]));
      expect(Math.min(...tiles.map((t) => t.left))).toBeLessThanOrEqual(0);
      expect(Math.min(...tiles.map((t) => t.top))).toBeLessThanOrEqual(0);
      expect(Math.max(...tiles.map((t) => t.left)) + 256).toBeGreaterThanOrEqual(IMAGE_SIZE.width);
      expect(Math.max(...tiles.map((t) => t.top)) + 256).toBeGreaterThanOrEqual(IMAGE_SIZE.height);
      expect(tiles.length).toBeLessThanOrEqual(30);
    }
  });
});

describe("aerialPhoto", () => {
  it("puts the tiles together at full size", async () => {
    const tile = await sharp({ create: { width: 256, height: 256, channels: 3, background: "#336699" } }).jpeg().toBuffer();
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array(tile)));
    const photo = (await aerialPhoto(ref))!;
    const meta = await sharp(photo).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", IMAGE_SIZE.width, IMAGE_SIZE.height]);
    // The same color all over, so no tile is missing, shifted or scrambled.
    const { channels } = await sharp(photo).stats();
    [0x33, 0x66, 0x99].forEach((v, i) => { expect(Math.abs(channels[i].mean - v)).toBeLessThan(4); expect(channels[i].stdev).toBeLessThan(2); });
  });

  it("fails as a whole when a tile is missing", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    await expect(aerialPhoto(ref)).rejects.toThrow("aerial tile: HTTP 404");
    expect(await aerialPhoto({ region: "nyc", complexId: "nope" })).toBeNull();
  });
});
