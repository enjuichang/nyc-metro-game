"use client";
import Fuse from "fuse.js";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ComplexSummary } from "@/lib/types";
import { LineMarkers } from "./LineMarker";
import routes from "@/data/nyc/routes.json";

const labelOf = new Map(routes.map((r) => [r.id, r.label]));
const plain = (s: string) => s.toLowerCase().replace(/[-/]/g, " ").replace(/\s+/g, " ").trim();

/** Autocomplete over station names, aliases and lines ("A C E 14"). Press "/" to focus. */
export function StationSearch({ complexes, onPick, disabled, exclude = [], label }: { complexes: ComplexSummary[]; onPick: (c: ComplexSummary) => void; disabled?: boolean; exclude?: string[]; /** For searching outside a round, where nothing is guessed */ label?: string }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const fuse = useMemo(
    () =>
      new Fuse(
        complexes.map((c) => ({ ...c, lineText: c.lines.map((l) => labelOf.get(l) ?? l).join(" "), searchName: plain(c.aliases.join(" ")) })),
        { keys: [{ name: "searchName", weight: 0.75 }, { name: "lineText", weight: 0.25 }], threshold: 0.35, ignoreLocation: true },
      ),
    [complexes],
  );
  const results = useMemo(() => {
    const want = plain(q);
    if (!want) return [];
    // A name typed in full, or its beginning, goes above looser matches, because Enter picks the first one.
    const fit = (c: ComplexSummary) => { const names = [c.name, ...c.aliases].map(plain); return names.includes(want) ? 0 : names.some((n) => n.startsWith(want)) ? 1 : 2; };
    return fuse.search(want).map((r) => r.item).filter((c) => !exclude.includes(c.id)).sort((a, b) => fit(a) - fit(b)).slice(0, 8);
  }, [q, fuse, exclude]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pick = (c: ComplexSummary) => {
    onPick(c);
    setQ("");
    setOpen(false);
  };

  return (
    <div className="relative">
      <input
        ref={input}
        value={q}
        disabled={disabled}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter" && results[active]) { e.preventDefault(); pick(results[active]); }
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={`${label ?? "Guess a station"} (name or lines)`}
        aria-label={label ?? "Guess a station"}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="station-results"
        className="field text-lg disabled:opacity-60"
      />
      {open && q.trim() !== "" && results.length === 0 && (
        <p className="absolute z-20 mt-1 w-full border-[3px] border-ink bg-card px-4 py-2 text-muted" role="status">{label ? "No station like that." : "No station like that on this piece of the map."}</p>
      )}
      {open && results.length > 0 && (
        <ul id="station-results" role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto border-[3px] border-ink bg-card shadow-[0_6px_rgb(27_33_71/0.35)]">
          {results.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(c); }}
              // Not on enter: a list that opens under a resting pointer would change what the Enter key picks.
              onMouseMove={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 ${i === active ? "bg-taxi" : ""}`}
            >
              <span>
                <span className="font-bold">{c.name}</span>
                <span className="ml-2 text-sm">{c.borough}</span>
              </span>
              <LineMarkers ids={c.lines} size={20} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
