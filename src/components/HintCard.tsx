import type { HintCategory, HintPayload } from "@/lib/types";
import { LineMarkers } from "./LineMarker";

const CATEGORY: Record<HintCategory, { label: string; color: string }> = {
  demographic: { label: "Who lives here", color: "#c63a86" },
  civic: { label: "Civic life", color: "#1c62c4" },
  socioeconomic: { label: "Work and money", color: "#0b7a4b" },
  transit_stats: { label: "By the numbers", color: "#d93a22" },
  transit_structure: { label: "On the line", color: "#6d45c4" },
  built_env: { label: "On the street", color: "#c2660a" },
  visual: { label: "Take a look", color: "#0b7f95" },
  giveaway: { label: "Giveaway", color: "#16294d" },
};

/** A clue, hung under a shop awning striped in its category's color. */
export function HintCard({ hint, step, showExplain = false, compact = false }: { hint: HintPayload; step: number; showExplain?: boolean; compact?: boolean }) {
  const cat = CATEGORY[hint.category];
  return (
    <article className="panel drop-in overflow-hidden" style={{ "--a": cat.color } as React.CSSProperties}>
      <div aria-hidden className={compact ? "h-3 border-b-[3px] border-ink bg-(--a)" : "awning"} />
      <div className="px-4 pb-4 pt-2.5">
        <header>
          <p className="text-sm font-bold" style={{ color: cat.color }}>Hint {step}: {cat.label}</p>
          <h3 className={`leading-tight ${compact ? "text-lg" : "text-2xl"}`}>{hint.title}</h3>
        </header>
        <div className="mt-3">
          <HintBody hint={hint} />
        </div>
        <footer className="mt-3 text-xs text-muted">Source: {hint.source}</footer>
        {showExplain && <p className="mt-2 rounded-md bg-paper p-2.5 text-sm"><span className="font-bold">Why this hint? </span>{hint.explain}</p>}
      </div>
    </article>
  );
}

function HintBody({ hint }: { hint: HintPayload }) {
  const r = hint.render;
  switch (r.kind) {
    case "stat_list":
      return (
        <dl className="grid gap-2 sm:grid-cols-2">
          {r.items.map((i) => (
            <div key={i.label} className="rounded-md border-2 border-ink bg-paper px-3 py-2 sm:odd:last:col-span-2">
              <dt className="text-sm leading-tight text-muted">{i.label}</dt>
              <dd className="mt-1 font-display text-2xl leading-tight">{i.value}</dd>
            </div>
          ))}
        </dl>
      );
    case "bars": {
      const max = Math.max(...r.items.map((i) => i.value), 1);
      return (
        <ul className="space-y-2">
          {r.items.map((i) => (
            <li key={i.label} className="grid grid-cols-[6rem_1fr_auto] items-center gap-x-3 text-sm sm:grid-cols-[7.5rem_1fr_auto]">
              <span className="font-bold">{i.label}</span>
              <span className="h-5 rounded-[4px] border-2 border-ink bg-white">
                <span className="block h-full bg-(--a)" style={{ width: `${(i.value / max) * 100}%` }} />
              </span>
              <span className="min-w-16 text-right">{i.display}</span>
            </li>
          ))}
        </ul>
      );
    }
    case "line_chart":
      return <LineChart series={r.series} xLabels={r.xLabels} />;
    case "markers":
      return (
        <div className="space-y-3">
          <LineMarkers ids={r.lines} size={32} />
          {r.caption && <p className="text-sm">{r.caption}</p>}
        </div>
      );
    case "text":
      return <p>{r.body}</p>;
  }
}

function LineChart({ series, xLabels }: { series: { label: string; values: number[] }[]; xLabels: string[] }) {
  const W = 480, H = 160, P = { l: 28, r: 8, t: 8, b: 22 };
  const max = Math.max(...series.flatMap((s) => s.values), 1);
  const n = xLabels.length;
  const x = (i: number) => P.l + (i / (n - 1)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - (v / max) * (H - P.t - P.b);
  const COLORS = ["var(--a)", "#16294d"];
  const paths = series.map((s) => s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(""));
  const area = `${paths[0]}L${x(n - 1)},${H - P.b}L${x(0)},${H - P.b}Z`;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={series.map((s) => s.label).join(" and ")}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={P.l} x2={W - P.r} y1={y(max * f)} y2={y(max * f)} stroke="var(--line)" />
            <text x={P.l - 4} y={y(max * f) + 4} fontSize="12" textAnchor="end" fill="var(--muted)">{max * f >= 10000 ? `${Math.round((max * f) / 1000)}k` : fmt(max * f)}</text>
          </g>
        ))}
        {series.length === 1 && <path d={area} fill={COLORS[0]} opacity="0.22" />}
        {paths.map((d, k) => (
          <path key={k} d={d} fill="none" stroke={COLORS[k % COLORS.length]} strokeWidth="3.5" strokeLinejoin="round" strokeDasharray={k ? "6 4" : undefined} />
        ))}
        {xLabels.map((l, i) => (i % 3 === 0 ? <text key={i} x={x(i)} y={H - 6} fontSize="12" textAnchor="middle" fill="var(--muted)">{l}</text> : null))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 text-xs text-muted">
        {series.map((s, k) => (
          <span key={s.label} className="inline-flex items-center gap-1">
            {series.length > 1 && <span className="inline-block h-0.5 w-4" style={{ background: COLORS[k % COLORS.length] }} />}
            {s.label}
          </span>
        ))}
      </figcaption>
      <details className="mt-1 text-xs">
        <summary className="cursor-pointer text-muted">Show as a table</summary>
        <table className="mt-1 w-full">
          {series.length > 1 && (
            <thead>
              <tr><th />{series.map((s) => <th key={s.label} className="text-right font-normal text-muted">{s.label}</th>)}</tr>
            </thead>
          )}
          <tbody>
            {xLabels.map((l, i) => (
              <tr key={i}><td>{l}</td>{series.map((s) => <td key={s.label} className="text-right">{fmt(s.values[i])}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
