import Link from "next/link";

export default function Home() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-bold uppercase tracking-widest text-muted">New York City</p>
      <h1 className="mt-2 text-4xl font-bold leading-tight sm:text-5xl">Which station is it?</h1>
      <p className="mt-4 max-w-xl text-lg text-muted">
        One mystery subway station a day. Start from hard clues about how it runs and work your way to the easy ones. The fewer hints you need, the higher your score.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href="/daily/nyc" className="group rounded-[12px] border-t-4 border-accent bg-card p-6 shadow-sm transition hover:shadow-md">
          <div className="text-sm font-bold uppercase tracking-wider text-muted">Daily</div>
          <div className="mt-1 text-2xl font-bold">Play today&apos;s station</div>
          <div className="mt-2 text-sm text-muted">8 hints · 3 guesses · up to 5,000 points</div>
        </Link>
        <Link href="/duel" className="group rounded-[12px] border-t-4 border-stop bg-card p-6 shadow-sm transition hover:shadow-md">
          <div className="text-sm font-bold uppercase tracking-wider text-muted">Duel</div>
          <div className="mt-1 text-2xl font-bold">Challenge a friend</div>
          <div className="mt-2 text-sm text-muted">5 stations · 5,000 points each · 15 s to lock in</div>
        </Link>
      </div>
    </div>
  );
}
