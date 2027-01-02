import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { fetchImagery, findPano, imageryToken, readImageryToken, readZoom, satelliteView, streetView, WHOLE } from "./imagery";
import { getComplexes } from "./region";

const c = getComplexes("nyc")[0];
const ref = (kind: "satellite" | "street") => ({ region: "nyc", complexId: c.id, kind });
const image = () => new Response("jpg", { headers: { "content-type": "image/jpeg" } });

beforeEach(() => vi.stubEnv("GOOGLE_MAPS_API_KEY", "k"));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("imagery tokens", () => {
  it("round-trips, stays the same between polls and hides the station", () => {
    const t = imageryToken(ref("street"));
    expect(readImageryToken(t)).toEqual(ref("street"));
    expect(imageryToken(ref("street"))).toBe(t);
    expect(Buffer.from(t, "base64url").toString("latin1")).not.toContain(c.id);
    expect(imageryToken(ref("satellite"))).toHaveLength(t.length);
  });

  it("rejects forged tokens", () => {
    const t = imageryToken(ref("street"));
    expect(readImageryToken((t[0] === "A" ? "B" : "A") + t.slice(1))).toBeNull();
    expect(readImageryToken("nope")).toBeNull();
    expect(readImageryToken("")).toBeNull();
  });
});

describe("zoom", () => {
  const read = (q: string) => readZoom(new URLSearchParams(q));

  it("accepts only views inside the picture", () => {
    expect(read("")).toEqual(WHOLE);
    expect(read("zoom=2&x=1&y=3")).toEqual({ scale: 2, x: 0.25, y: 0.75 });
    for (const q of ["zoom=1&x=1&y=1", "zoom=8&x=3&y=3", "zoom=2&x=0&y=1", "zoom=2&x=4&y=1", "zoom=2&x=1.5&y=1", "zoom=0.5&x=1&y=1", "zoom=2"]) expect(read(q)).toBeNull();
  });

  it("starts from the original view and turns toward the part picked", () => {
    expect(streetView(350, WHOLE)).toEqual({ heading: 350, pitch: 5, fov: 90 });
    const right = streetView(350, { scale: 2, x: 0.75, y: 0.5 });
    expect(right.heading).toBeGreaterThan(10); // 350 + about 27 degrees
    expect(right.heading).toBeLessThan(20);
    expect(right.fov).toBeCloseTo(53.1);
    expect(streetView(0, { scale: 4, x: 0.5, y: 0.25 }).pitch).toBeGreaterThan(15);
  });

  it("moves the satellite view north for the top half and east for the right half", () => {
    expect(satelliteView(40.75, -73.98, WHOLE)).toEqual({ center: "40.750000,-73.980000", zoom: 17 });
    const v = satelliteView(40.75, -73.98, { scale: 2, x: 0.75, y: 0.25 });
    const [lat, lon] = v.center.split(",").map(Number);
    expect(v.zoom).toBe(18);
    expect(lon + 73.98).toBeCloseTo((160 * 360) / (256 * 2 ** 17), 5);
    expect(lat - 40.75).toBeCloseTo(((100 * 360) / (256 * 2 ** 17)) * Math.cos((40.75 * Math.PI) / 180), 5);
  });
});

describe("fetchImagery", () => {
  it("looks away from the station from the nearest panorama", async () => {
    const calls: URL[] = [];
    vi.stubGlobal("fetch", async (u: string) => {
      calls.push(new URL(u));
      return u.includes("/metadata") ? Response.json({ status: "OK", copyright: "© Google", pano_id: "p1", location: { lat: c.lat + 0.0003, lng: c.lon } }) : image();
    });
    expect((await fetchImagery(ref("street")))!.ok).toBe(true);
    expect(calls[1].searchParams.get("pano")).toBe("p1");
    expect(calls[1].searchParams.get("heading")).toBe("0"); // the panorama is due north, so face north
  });

  it("skips photos uploaded by visitors and looks around the station for one Google took", async () => {
    let n = 0;
    vi.stubGlobal("fetch", async (u: string) => {
      const [lat, lng] = new URL(u).searchParams.get("location")!.split(",").map(Number);
      return Response.json({ status: "OK", copyright: n++ ? "© 2024 Google" : "© Googleplex Fan", pano_id: `p${n}`, location: { lat, lng } });
    });
    const p = await findPano(c.lat, c.lon);
    expect(p!.id).not.toBe("p1");
    expect(n).toBe(9);
    vi.stubGlobal("fetch", async () => Response.json({ status: "OK", copyright: "© Someone", pano_id: "x", location: { lat: c.lat, lng: c.lon } }));
    expect(await findPano(c.lat, c.lon)).toBeNull();
  });

  it("returns null without coverage and throws, without the key, when Google refuses", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ status: "ZERO_RESULTS" }));
    expect(await fetchImagery(ref("street"))).toBeNull();
    vi.stubGlobal("fetch", async () => new Response("no", { status: 403 }));
    await expect(fetchImagery(ref("satellite"))).rejects.toThrow("Google satellite image: HTTP 403");
  });
});
