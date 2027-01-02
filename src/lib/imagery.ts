import "server-only";
import { createCipheriv, createDecipheriv, createHmac } from "node:crypto";
import { bearingDeg, distanceKm } from "./geo";
import { complexById } from "./region";
import { gameSecret } from "./secret";

/**
 * Google Street View and satellite images for hints.
 *
 * Google's image URLs contain the coordinates, which would give the answer away, so the browser only ever
 * sees /api/v1/imagery/<token>, and the server fetches the image. The image is passed straight through:
 * Google's terms don't allow storing, altering or cropping it (the logo and copyright are part of the picture).
 */
export type ImageryKind = "satellite" | "street" | "street_side";
export type ImageryRef = { region: string; complexId: string; kind: ImageryKind };

const BASE = "https://maps.googleapis.com/maps/api";
export const IMAGE_SIZE = { width: 640, height: 400 };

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

const RAD = Math.PI / 180;
const PITCH = 5;
/** Where to point the camera so the closer view shows that part of the 90-degree picture. */
export function streetView(heading: number, z: Zoom) {
  const right = 2 * z.x - 1;
  const up = ((1 - 2 * z.y) * IMAGE_SIZE.height) / IMAGE_SIZE.width;
  const ahead = Math.cos(PITCH * RAD) - up * Math.sin(PITCH * RAD);
  const rise = Math.sin(PITCH * RAD) + up * Math.cos(PITCH * RAD);
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    heading: (round(heading + Math.atan2(right, ahead) / RAD) + 360) % 360,
    pitch: round(Math.atan2(rise, Math.hypot(right, ahead)) / RAD),
    fov: round((2 * Math.atan(1 / z.scale)) / RAD),
  };
}

const SATELLITE_ZOOM = 17;
/** Center of the closer satellite view, in Web Mercator like Google's own tiles. */
export function satelliteView(lat: number, lon: number, z: Zoom) {
  const world = 256 * 2 ** SATELLITE_ZOOM;
  const y = Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) - ((z.y - 0.5) * IMAGE_SIZE.height * 2 * Math.PI) / world;
  return {
    center: `${((2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD).toFixed(6)},${(lon + ((z.x - 0.5) * IMAGE_SIZE.width * 360) / world).toFixed(6)}`,
    zoom: SATELLITE_ZOOM + Math.log2(z.scale),
  };
}

const apiKey = () => process.env.GOOGLE_MAPS_API_KEY;
/** Without a key the image hints don't exist and the ladder uses the other hints. */
export const imageryEnabled = () => !!apiKey();

const subkey = (use: string) => createHmac("sha256", gameSecret()).update(`imagery:${use}`).digest();

/**
 * Encrypted, so the token says nothing about the station. The IV comes from the content, so a hint keeps
 * the same URL while a duel polls and the browser doesn't reload (and re-bill) the image every second.
 */
export function imageryToken(ref: ImageryRef) {
  // Padded, so the token's length doesn't tell stations or kinds apart.
  const plain = JSON.stringify([ref.region, ref.complexId, ref.kind]).padEnd(64);
  const iv = createHmac("sha256", subkey("iv")).update(plain).digest().subarray(0, 12);
  const c = createCipheriv("aes-256-gcm", subkey("key"), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

export function readImageryToken(token: string): ImageryRef | null {
  try {
    const b = Buffer.from(token, "base64url");
    const d = createDecipheriv("aes-256-gcm", subkey("key"), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    const [region, complexId, kind] = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
    return { region, complexId, kind };
  } catch {
    return null;
  }
}

const url = (path: string, params: Record<string, string | number>) =>
  `${BASE}/${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), key: apiKey()! })}`;
const get = (u: string) => fetch(u, { cache: "no-store", signal: AbortSignal.timeout(8000) });

type Pano = { id: string; lat: number; lon: number };

/** The panorama Google returns for a point, if Google itself took it. */
async function googlePano(lat: number, lon: number, radius: number): Promise<Pano | null> {
  const res = await get(url("streetview/metadata", { location: `${lat.toFixed(6)},${lon.toFixed(6)}`, radius, source: "outdoor" }));
  const m = (await res.json()) as { status: string; copyright?: string; pano_id?: string; location?: { lat: number; lng: number } };
  if (m.status === "ZERO_RESULTS" || m.status === "NOT_FOUND") return null;
  if (m.status !== "OK") throw new Error(`Street View metadata: ${m.status}`);
  // source=outdoor still returns visitors' own uploads: platforms with the station name in huge letters, office hallways.
  if (!/^©\s*(\d{4}\s+)?Google$/.test(m.copyright?.trim() ?? "") || !m.pano_id || !m.location) return null;
  return { id: m.pano_id, lat: m.location.lat, lon: m.location.lng };
}

/**
 * Nearest street panorama taken by Google. Google returns only one panorama per point, so when an upload
 * hides the street, look from points around the station. Metadata requests are free.
 */
export async function findPano(lat: number, lon: number): Promise<Pano | null> {
  const here = await googlePano(lat, lon, 60);
  if (here) return here;
  for (const meters of [70, 140, 220]) {
    const found = (
      await Promise.all(
        Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          const dLat = (meters * Math.cos(a)) / 111_320;
          const dLon = (meters * Math.sin(a)) / (111_320 * Math.cos((lat * Math.PI) / 180));
          return googlePano(lat + dLat, lon + dLon, 40);
        }),
      )
    ).filter((p) => p != null);
    if (found.length) return found.sort((p, q) => distanceKm(lat, lon, p.lat, p.lon) - distanceKm(lat, lon, q.lat, q.lon))[0];
  }
  return null;
}

/** Fetch the image from Google. Null when Google has no picture for the place; throws when Google refuses. */
export async function fetchImagery(ref: ImageryRef, zoom: Zoom = WHOLE): Promise<Response | null> {
  const c = complexById(ref.region, ref.complexId);
  if (!c || !imageryEnabled()) return null;
  const size = `${IMAGE_SIZE.width}x${IMAGE_SIZE.height}`;
  let res: Response;
  if (ref.kind === "satellite") {
    res = await get(url("staticmap", { ...satelliteView(c.lat, c.lon, zoom), size, scale: 2, maptype: "satellite", format: "jpg" }));
  } else {
    const pano = await findPano(c.lat, c.lon);
    if (!pano) return null;
    // Look away from the station: entrance signs have its name on them, and Google's images can't be blurred.
    const away = Math.round(bearingDeg(c.lat, c.lon, pano.lat, pano.lon));
    const heading = ref.kind === "street_side" ? (away + 90) % 360 : away;
    res = await get(url("streetview", { pano: pano.id, size, ...streetView(heading, zoom), return_error_code: "true" }));
    if (res.status === 404) return null;
  }
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) throw new Error(`Google ${ref.kind} image: HTTP ${res.status}`);
  return res;
}
