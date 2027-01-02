"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { METRIC_GROUPS, NO_DATA, SHADES, binLabels, binOf, gridBins, meets, metricById, show, type ExploreData, type Filter, type Metric, type StatGrid } from "@/lib/explore";
import type { ComplexSummary } from "@/lib/types";
import { KnownFor } from "./art";
import { LineMarkers } from "./LineMarker";
import { StationSearch } from "./StationSearch";

const ExploreMap = dynamic(() => import("./ExploreMap").then((m) => m.ExploreMap), { ssr: false, loading: () => <div className="h-full w-full bg-sky" /> });

type Row = Filter & { key: number };

/** A map for studying the city: color it by one statistic, and filter by any of them. */
export function Explore({ region, center, complexes, data }: { region: string; center: [number, number]; complexes: ComplexSummary[]; data: ExploreData }) {
  const [metricId, setMetricId] = useState("income");
  const [filters, setFilters] = useState<Row[]>([]);
  const [borough, setBorough] = useState("");
  const [lowFirst, setLowFirst] = useState(false);
  const [selected, setSelected] = useState<ComplexSummary | null>(null);
  const [grid, setGrid] = useState<StatGrid | null>(null);
  const nextKey = useRef(1);
  // Until it arrives, or if it can't, the stations still carry the colors.
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/maps/${region}-stats.json`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : null)).then(setGrid).catch(() => {});
    return () => stop.abort();
  }, [region]);
  const metric = metricById(metricId);
  const boroughs = useMemo(() => [...new Set(complexes.flatMap((c) => c.borough ?? []))].sort(), [complexes]);

  const dots = useMemo(() => complexes.map((c) => {
    const s = data.stations[c.id], v = s?.values[metric.id] ?? null;
    return { c, v, bin: v == null ? null : binOf(metric, v), on: (!borough || c.borough === borough) && meets(s, filters), text: v == null ? "No figure" : show(metric.unit, v) };
  }), [complexes, data, metric, filters, borough]);
  const area = useMemo(() => {
    const bins = grid && gridBins(grid, metric, filters, borough);
    return bins && { grid, bins, text: (i: number) => { const v = grid.values[metric.id][i]; return v == null ? "No figure" : show(metric.unit, v); } };
  }, [grid, metric, filters, borough]);
  const unplaced = area ? filters.filter((f) => !Number.isNaN(f.value) && !grid!.values[f.metric]).map((f) => metricById(f.metric).label) : [];
  const matches = useMemo(() => dots.filter((d) => d.on).sort((a, b) => (a.v == null ? 1 : b.v == null ? -1 : lowFirst ? a.v - b.v : b.v - a.v) || a.c.name.localeCompare(b.c.name)), [dots, lowFirst]);

  const filtered = filters.some((f) => !Number.isNaN(f.value)) || borough !== "";
  const change = (key: number, to: Partial<Filter>) => setFilters((all) => all.map((f) => (f.key === key ? { ...f, ...to } : f)));
  const add = () => setFilters((all) => [...all, { key: nextKey.current++, metric: metric.id, op: "min", value: metric.breaks[1] }]);

  return (
    <div className="relative flex flex-1 flex-col gap-4 p-4 lg:block lg:h-[max(38rem,calc(100dvh-4.4rem))] lg:flex-none lg:overflow-hidden lg:p-0">
      <h1 className="sr-only">Explore the city</h1>
      <div className="h-[46dvh] shrink-0 border-[3px] border-ink lg:absolute lg:inset-0 lg:h-auto lg:border-0">
        <ExploreMap region={region} center={center} dots={dots} area={area} selected={selected} onPick={setSelected} />
      </div>

      <section aria-label="Statistic and filters" className="space-y-4 lg:pointer-events-none lg:absolute lg:bottom-0 lg:left-0 lg:top-0 lg:w-[26.5rem] lg:overflow-y-auto lg:p-5 lg:[scrollbar-width:none] lg:*:pointer-events-auto">
        <div className="panel px-4 pb-5 pt-3">
          <label htmlFor="metric" className="text-xl font-bold">Color the city by</label>
          <MetricSelect id="metric" value={metricId} onChange={setMetricId} className="mt-1" />
          <Legend metric={metric} land={!!area} missing={dots.some((d) => d.v == null)} filtered={filtered} />
          <p className="mt-3 text-sm leading-snug text-muted">
            {metric.about}{data.city[metric.id] != null && <> Citywide: <strong className="text-ink">{show(metric.unit, data.city[metric.id])}</strong>.</>}
          </p>
          <p className="mt-2 text-sm leading-snug text-muted">
            {area ? "Each square, and each station, shows the 400 m around it, about a 5-minute walk. Uncolored land has too few residents" + (filtered ? " or doesn't match" : "") + ". " : metric.source === "ridership" ? "Counted at stations only. " : metric.source === "vote" ? "Shown at stations only, for the 400 m around each. " : "Covers the area within 400 m of each station, about a 5-minute walk. "}
            Source: {data.sources[metric.source]}{metric.table && ` (table ${metric.table})`}.
          </p>
        </div>

        <div className="panel px-4 pb-5 pt-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl">Only show places where</h2>
            {(filters.length > 0 || borough) && <button onClick={() => { setFilters([]); setBorough(""); }} className="text-base text-accent underline">Clear</button>}
          </div>
          {unplaced.length > 0 && <p className="text-sm leading-snug text-muted">{unplaced.join(" and ")}: known at stations only, so this doesn&apos;t change the colors on the land.</p>}
          <ul>
            {filters.map((f, i) => <FilterRow key={f.key} f={f} n={i + 1} onChange={(to) => change(f.key, to)} onRemove={() => setFilters((all) => all.filter((x) => x.key !== f.key))} />)}
          </ul>
          <div className="mt-3 flex items-center gap-3">
            <label htmlFor="borough" className="shrink-0">Borough is</label>
            <select id="borough" value={borough} onChange={(e) => setBorough(e.target.value)} className="field !py-1.5 !text-lg">
              <option value="">Any</option>
              {boroughs.map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          <button onClick={add} className="btn btn-plain mt-4 !px-4 !text-xl">+ Add a filter</button>
        </div>
      </section>

      <section aria-label="Stations" className="flex flex-col gap-4 lg:pointer-events-none lg:absolute lg:bottom-28 lg:right-5 lg:top-5 lg:w-[22rem] lg:*:pointer-events-auto">
        <StationSearch complexes={complexes} onPick={setSelected} label="Find a station" />
        {selected && <StationCard key={selected.id} c={selected} data={data} current={metricId} misses={!dots.find((d) => d.c.id === selected.id)?.on} onMetric={setMetricId} onClose={() => setSelected(null)} />}
        <div className={`panel flex min-h-0 flex-col px-4 pb-4 pt-3 ${selected ? "lg:hidden" : ""}`}>
          <h2 role="status" className="text-xl">{matches.length === 0 ? "No station matches" : filtered ? `${matches.length} of ${complexes.length} stations match` : `All ${complexes.length} stations`}</h2>
          {matches.length === 0 ? <p className="text-muted">Try loosening or removing a filter.</p> : (
            <>
              <div className="flex items-baseline justify-between gap-3 text-sm text-muted">
                <span>{metric.label}</span>
                <button onClick={() => setLowFirst(!lowFirst)} className="shrink-0 text-accent underline">{lowFirst ? "Lowest first" : "Highest first"}</button>
              </div>
              <ol tabIndex={0} aria-label="Matching stations" className="mt-2 max-h-96 min-h-0 overflow-y-auto border-[3px] border-ink bg-white lg:max-h-none">
                {matches.map(({ c, bin, text }) => (
                  <li key={c.id} className="border-b-2 border-line last:border-0">
                    <button onClick={() => setSelected(c)} className="flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left hover:bg-taxi focus-visible:bg-taxi focus-visible:outline-offset-[-3px]">
                      <Swatch bin={bin} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block font-bold">{c.name}</span>
                        <span className="block text-sm text-muted">{data.stations[c.id]?.neighborhood ?? c.borough}</span>
                      </span>
                      <span className="shrink-0">{text}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function MetricSelect({ value, onChange, className = "", ...rest }: { value: string; onChange: (id: string) => void; className?: string; id?: string; "aria-label"?: string }) {
  return (
    <select {...rest} value={value} onChange={(e) => onChange(e.target.value)} className={`field !py-1.5 !text-lg ${className}`}>
      {METRIC_GROUPS.map(({ group, metrics }) => (
        <optgroup key={group} label={group}>
          {metrics.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function Swatch({ bin }: { bin: number | null }) {
  return <span aria-hidden className="h-4 w-4 shrink-0 border-2 border-ink" style={{ background: bin == null ? NO_DATA : SHADES[bin] }} />;
}

function Legend({ metric, land, missing, filtered }: { metric: Metric; land: boolean; missing: boolean; filtered: boolean }) {
  return (
    <ul aria-label="Colors on the map" className="mt-3 grid gap-x-3 gap-y-1 text-base leading-tight sm:grid-cols-2">
      {binLabels(metric).map((label, i) => <li key={label} className="flex items-center gap-2"><Swatch bin={i} />{label}</li>)}
      {(land || missing) && <li className="flex items-center gap-2"><Swatch bin={null} />{land ? "Station" : "No figure"}</li>}
      {filtered && <li className="flex items-center gap-2"><span aria-hidden className="mx-1 h-2 w-2 shrink-0 bg-[#8d7c5c]" />{land ? "Station, no match" : "Doesn't match"}</li>}
    </ul>
  );
}

function FilterRow({ f, n, onChange, onRemove }: { f: Filter; n: number; onChange: (to: Partial<Filter>) => void; onRemove: () => void }) {
  const m = metricById(f.metric);
  const empty = Number.isNaN(f.value);
  return (
    <li className="mt-3 border-b-[3px] border-dashed border-line pb-3">
      <div className="flex gap-2">
        <MetricSelect aria-label={`Filter ${n}: statistic`} value={f.metric} onChange={(id) => onChange({ metric: id, value: metricById(id).breaks[1] })} />
        <button onClick={onRemove} aria-label={`Remove filter ${n}: ${m.label}`} className="zoom-btn shrink-0">×</button>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <select aria-label={`Filter ${n}: at least or at most`} value={f.op} onChange={(e) => onChange({ op: e.target.value as Filter["op"] })} className="field !w-auto !py-1.5 !text-lg">
          <option value="min">is at least</option>
          <option value="max">is at most</option>
        </select>
        <span className="flex min-w-0 flex-1 items-center gap-1">
          {m.unit === "money" && "$"}
          <input type="number" inputMode="numeric" min={0} max={m.unit === "percent" ? 100 : undefined} aria-label={`Filter ${n}: amount`} value={empty ? "" : f.value} onChange={(e) => onChange({ value: e.target.valueAsNumber })} className="field !py-1.5 !text-lg" />
          {m.unit === "percent" && "%"}
        </span>
      </div>
      <input type="range" min={0} max={m.max} step={m.step} aria-label={`Filter ${n}: amount slider`} aria-valuetext={empty ? "Any" : show(m.unit, f.value)} value={empty ? 0 : f.value} onChange={(e) => onChange({ value: e.target.valueAsNumber })} className="mt-3 block w-full accent-[#873477]" />
    </li>
  );
}

function StationCard({ c, data, current, misses, onMetric, onClose }: { c: ComplexSummary; data: ExploreData; current: string; misses: boolean; onMetric: (id: string) => void; onClose: () => void }) {
  const s = data.stations[c.id];
  const card = useRef<HTMLDivElement>(null);
  // On phones the card opens below the map or the list that was tapped.
  useEffect(() => {
    if (!window.matchMedia("(min-width: 1024px)").matches) card.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div ref={card} className="panel flex min-h-0 flex-col px-4 pb-5 pt-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl">{c.name}</h2>
          <p className="text-sm text-muted">{[...new Set([s?.neighborhood, c.borough])].filter(Boolean).join(", ")}</p>
        </div>
        <button onClick={onClose} aria-label="Close station" className="zoom-btn shrink-0">×</button>
      </div>
      <div className="mt-1"><LineMarkers ids={c.lines} /></div>
      <KnownFor id={c.id} className="mt-2" />
      {misses && <p className="mt-1 text-sm font-bold text-stop">Doesn&apos;t match your filters</p>}
      <div tabIndex={0} role="group" aria-label={`Statistics for ${c.name}`} className="mt-2 min-h-0 overflow-y-auto border-[3px] border-ink bg-white">
        <table className="w-full text-base leading-tight">
          <thead className="text-left text-sm text-muted">
            <tr><th className="px-2 py-1 font-normal">Statistic</th><th className="px-1 py-1 text-right font-normal">Here</th><th className="px-2 py-1 text-right font-normal">City</th></tr>
          </thead>
          {METRIC_GROUPS.map(({ group, metrics }) => (
            <tbody key={group}>
              {metrics.map((m) => {
                const v = s?.values[m.id], city = data.city[m.id];
                return (
                  <tr key={m.id} className={`border-t-2 border-line ${m.id === current ? "bg-taxi" : ""}`}>
                    <th scope="row" className="px-2 py-1 text-left font-normal"><button onClick={() => onMetric(m.id)} aria-pressed={m.id === current} className="text-left hover:underline">{m.label}</button></th>
                    <td className="px-1 py-1 text-right font-bold">{v == null ? "–" : show(m.unit, v)}</td>
                    <td className="px-2 py-1 text-right">{city == null ? "" : show(m.unit, city)}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}
