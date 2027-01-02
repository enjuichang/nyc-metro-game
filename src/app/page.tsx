import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Globe } from "@/components/art";
import { LiveScene } from "@/components/LiveScene";
import { Scene, SUNNY } from "@/components/Scene";
import { Street } from "@/components/Street";
import { REGIONS } from "@/lib/region";
import { currentSky } from "@/lib/weather/current.server";
import { previewSky } from "@/lib/weather/sky";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Street scene={<Suspense fallback={<Scene sky={SUNNY} />}><Outside searchParams={searchParams} /></Suspense>} className="min-h-[max(50rem,calc(100dvh-8.5rem))] pb-64 pt-8 sm:pt-10">
      <h1 className="outlined text-center text-[clamp(2.6rem,8vw,5.5rem)] leading-[0.95] text-balance">Which station is it?</h1>
      <p className="mt-4 max-w-xl text-center text-xl font-semibold leading-snug">
        One mystery subway station a day. Clues go from hard to easy, and the fewer you need, the more you score.
      </p>
      <div className="mt-6 grid w-full max-w-2xl gap-5 sm:grid-cols-2">
        <Entrance href="/daily/nyc" globe="green" awning="#0b7a4b" title="Daily station" body="8 hints, 3 guesses, up to 5,000 points" cta="Play today" />
        <Entrance href="/duel" globe="red" awning="#d93a22" title="Duel" body="Pigeon vs. rat. 5 stations, same clock" cta="Find a match" stop />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-4">
        <Link href="/archive/nyc" className="btn btn-plain">Archive: play a past day</Link>
        <Link href="/explore/nyc" className="btn btn-plain">Explore: study the city</Link>
      </div>
    </Street>
  );
}

/** The weather and daylight in New York right now. `/?weather=snow&time=night` shows any other combination. */
async function Outside({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  await connection();
  const preview = previewSky(await searchParams);
  return <LiveScene key={preview?.label} region={REGIONS.nyc.id} initial={preview ?? (await currentSky(REGIONS.nyc))} live={!preview} />;
}

function Entrance({ href, globe, awning, title, body, cta, stop }: { href: string; globe: "green" | "red"; awning: string; title: string; body: string; cta: string; stop?: boolean }) {
  return (
    <Link href={href} className="panel group block overflow-hidden">
      <div aria-hidden className="awning" style={{ "--a": awning } as React.CSSProperties} />
      <div className="flex items-end gap-3 px-4 pb-4 pt-2">
        <div className="flex-1">
          <h2 className="text-2xl">{title}</h2>
          <p className="leading-snug text-muted">{body}</p>
          <span className={`btn mt-3 ${stop ? "btn-stop" : "btn-go"}`}>{cta}</span>
        </div>
        <Globe color={globe} className="-mb-4 h-[108px] w-[66px] shrink-0" />
      </div>
    </Link>
  );
}
