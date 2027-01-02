import { connection } from "next/server";
import { getRegion } from "@/lib/region";
import { currentSky } from "@/lib/weather/current.server";

/** What it looks like outside in the region's city right now. The home page asks again every ten minutes. */
export async function GET(_req: Request, { params }: RouteContext<"/api/v1/weather/[region]">) {
  await connection();
  const region = getRegion((await params).region);
  if (!region) return Response.json({ error: "unknown_region" }, { status: 404 });
  return Response.json(await currentSky(region));
}
