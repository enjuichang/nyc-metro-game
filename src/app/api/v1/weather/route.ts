import { connection } from "next/server";
import { currentSky } from "@/lib/weather.server";

/** What it looks like outside in New York right now. The home page asks again every ten minutes. */
export async function GET() {
  await connection();
  return Response.json(await currentSky());
}
