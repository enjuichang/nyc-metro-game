import Link from "next/link";
import { Globe } from "@/components/art";

export default function Home() {
  return (
    <div className="street-scene flex min-h-[max(44rem,calc(100dvh-8.5rem))] flex-1 flex-col items-center px-4 pb-56 pt-8 sm:pt-10">
      <h1 className="outlined text-center text-[clamp(2.6rem,8vw,5.5rem)] leading-[0.95] text-balance">Which station is it?</h1>
      <p className="mt-4 max-w-xl text-center text-lg font-bold leading-snug">
        One mystery subway station a day. Clues go from hard to easy, and the fewer you need, the more you score.
      </p>
      <div className="mt-6 grid w-full max-w-2xl gap-5 sm:grid-cols-2">
        <Entrance href="/daily/nyc" globe="#39C46D" awning="#0b7a4b" title="Daily station" body="8 hints, 3 guesses, up to 5,000 points" cta="Play today" />
        <Entrance href="/duel" globe="#F0503A" awning="#d93a22" title="Duel" body="Pigeon vs. rat. 5 stations, same clock" cta="Find a match" stop />
      </div>
    </div>
  );
}

function Entrance({ href, globe, awning, title, body, cta, stop }: { href: string; globe: string; awning: string; title: string; body: string; cta: string; stop?: boolean }) {
  return (
    <Link href={href} className="panel group block overflow-hidden">
      <div aria-hidden className="awning" style={{ "--a": awning } as React.CSSProperties} />
      <div className="flex items-end gap-3 px-4 pb-4 pt-2">
        <div className="flex-1">
          <h2 className="text-2xl">{title}</h2>
          <p className="leading-snug text-muted">{body}</p>
          <span className={`btn mt-3 ${stop ? "btn-stop" : "btn-go"}`}>{cta}</span>
        </div>
        <Globe color={globe} className="-mb-4 h-24 w-16 shrink-0" />
      </div>
    </Link>
  );
}
