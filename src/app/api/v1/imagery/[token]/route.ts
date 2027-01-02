import { aerialPhoto, readAerialToken, readZoom } from "@/lib/imagery";

const NO_STORE = { "cache-control": "no-store" };

/** The view from above for a hint. Players only get a token once the server has opened that hint for them. */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/imagery/[token]">) {
  const { token } = await ctx.params;
  const ref = readAerialToken(token);
  const zoom = readZoom(new URL(req.url).searchParams);
  if (!ref || !zoom) return Response.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  try {
    const img = await aerialPhoto(ref, zoom);
    if (!img) return Response.json({ error: "no_image" }, { status: 404, headers: NO_STORE });
    // The photos are from 2024 and don't change, so the host can keep each picture instead of putting it together again.
    return new Response(new Uint8Array(img), { headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400, s-maxage=31536000, immutable" } });
  } catch (e) {
    // The message names only the status, never the tile, which would say where the station is.
    console.error("imagery:", (e as Error).message);
    return Response.json({ error: "unavailable" }, { status: 502, headers: NO_STORE });
  }
}
