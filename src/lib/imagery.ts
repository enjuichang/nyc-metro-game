import "server-only";
import { createCipheriv, createDecipheriv, createHmac } from "node:crypto";
import sharp from "sharp";
import { complexById } from "./region";
import { gameSecret } from "./secret";

/**
 * The view from above, out of New York City's own 2024 aerial photos (NYC Office of Technology and Innovation, CC BY 4.0:
 * https://github.com/CityOfNewYork/nyc-geo-metadata/blob/main/Metadata/Metadata_AerialImagery.md).
 *
 * The City serves them as map tiles, whose addresses contain the location. So the browser only ever sees
 * /api/v1/imagery/<token>, and the server puts the picture together.
 */
export type AerialRef = { region: string; complexId: string };

const TILES: Record<string, string> = { nyc: "https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2024/MapServer/tile" };
const TILE = 256;
export const IMAGE_SIZE = { width: 1280, height: 800 };

/** A closer look at part of a picture: how many times closer, and its center as a fraction of the whole picture. */
export type Zoom = { scale: number; x: number; y: number };
export const WHOLE: Zoom = { scale: 1, x: 0.5, y: 0.5 };

/** Reads ?zoom=2&x=1&y=3, with x and y counted in half-widths of the closer view. Only views inside the picture count. */
export function readZoom(q: URLSearchParams): Zoom | null {
  if (!q.has("zoom")) return WHOLE;
  const [scale, x, y] = ["zoom", "x", "y"].map((k) => Number(q.get(k)));
  const inside = (n: number) => Number.isInteger(n) && n >= 1 && n < 2 * scale;
  return (scale === 2 || scale === 4) && inside(x) && inside(y) ? { scale, x: x / (2 * scale), y: y / (2 * scale) } : null;
}

const subkey = (use: string) => createHmac("sha256", gameSecret()).update(`imagery:${use}`).digest();

/**
 * Encrypted, so the token says nothing about the station. The IV comes from the content, so a hint keeps
 * the same URL while a duel polls and the picture can be cached.
 */
export function aerialToken(ref: AerialRef) {
  // Padded, so the token's length doesn't tell stations apart.
  const plain = JSON.stringify([ref.region, ref.complexId]).padEnd(64);
  const iv = createHmac("sha256", subkey("iv")).update(plain).digest().subarray(0, 12);
  const c = createCipheriv("aes-256-gcm", subkey("key"), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

export function readAerialToken(token: string): AerialRef | null {
  try {
    const b = Buffer.from(token, "base64url");
    const d = createDecipheriv("aes-256-gcm", subkey("key"), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    const [region, complexId] = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
    return { region, complexId };
  } catch {
    return null;
  }
}

/** The whole picture is drawn at this tile level. Each step closer is one level deeper, down to the City's deepest, 20. */
const LEVEL = 18;

/** The tiles that make up a view, and where each one goes in the picture. */
export function tilesFor(lat: number, lon: number, zoom: Zoom) {
  const z = LEVEL + Math.log2(zoom.scale);
  const world = TILE * 2 ** z;
  // Web Mercator, like the tiles.
  const x = ((lon + 180) / 360) * world + (zoom.x - 0.5) * IMAGE_SIZE.width * zoom.scale;
  const y = (0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)) * world + (zoom.y - 0.5) * IMAGE_SIZE.height * zoom.scale;
  const left = Math.round(x - IMAGE_SIZE.width / 2), top = Math.round(y - IMAGE_SIZE.height / 2);
  const tiles: { z: number; x: number; y: number; left: number; top: number }[] = [];
  for (let ty = Math.floor(top / TILE); ty * TILE < top + IMAGE_SIZE.height; ty++)
    for (let tx = Math.floor(left / TILE); tx * TILE < left + IMAGE_SIZE.width; tx++) tiles.push({ z, x: tx, y: ty, left: tx * TILE - left, top: ty * TILE - top });
  return tiles;
}

/** Null when there is no such station. Throws when the City's server doesn't send every tile. */
export async function aerialPhoto(ref: AerialRef, zoom: Zoom = WHOLE): Promise<Buffer | null> {
  const c = complexById(ref.region, ref.complexId);
  const base = TILES[ref.region];
  if (!c || !base) return null;
  const tiles = tilesFor(c.lat, c.lon, zoom);
  const parts = await Promise.all(
    tiles.map(async (t) => {
      const res = await fetch(`${base}/${t.z}/${t.y}/${t.x}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`aerial tile: HTTP ${res.status}`);
      return { input: Buffer.from(await res.arrayBuffer()), left: t.left, top: t.top };
    }),
  );
  // sharp can't place a picture partly outside the frame, so lay the tiles out in full first and cut the frame from that.
  const minLeft = Math.min(...parts.map((p) => p.left)), minTop = Math.min(...parts.map((p) => p.top));
  const width = Math.max(...parts.map((p) => p.left)) + TILE - minLeft, height = Math.max(...parts.map((p) => p.top)) + TILE - minTop;
  const sheet = await sharp({ create: { width, height, channels: 3, background: "#fff" } })
    .composite(parts.map((p) => ({ input: p.input, left: p.left - minLeft, top: p.top - minTop })))
    .removeAlpha().raw().toBuffer();
  return sharp(sheet, { raw: { width, height, channels: 3 } }).extract({ left: -minLeft, top: -minTop, ...IMAGE_SIZE }).webp({ quality: 80 }).toBuffer();
}
