import { fetchImagery, readImageryToken, readZoom } from "@/lib/imagery";

const NO_STORE = { "cache-control": "no-store" };

/** A hint image. Players only get a token once the server has opened that hint for them. */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/imagery/[token]">) {
  const { token } = await ctx.params;
  const ref = readImageryToken(token);
  const zoom = readZoom(new URL(req.url).searchParams);
  if (!ref || !zoom) return Response.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  try {
    const img = await fetchImagery(ref, zoom);
    if (!img) return Response.json({ error: "no_image" }, { status: 404, headers: NO_STORE });
    // Nothing is stored here. The player's own browser may keep the image only as long as Google's header says.
    const maxAge = /max-age=(\d+)/.exec(img.headers.get("cache-control") ?? "")?.[1];
    return new Response(img.body, {
      headers: { "content-type": img.headers.get("content-type")!, "cache-control": maxAge ? `private, max-age=${maxAge}` : "no-store" },
    });
  } catch (e) {
    // The message names only the kind of image and the status, never the URL, which holds the key.
    console.error("imagery:", (e as Error).message);
    return Response.json({ error: "unavailable" }, { status: 502, headers: NO_STORE });
  }
}
