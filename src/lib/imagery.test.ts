import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { fetchImagery, findPano, imageryToken, readImageryToken } from "./imagery";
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
