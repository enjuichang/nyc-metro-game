"use client";
import Fuse from "fuse.js";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ComplexSummary } from "@/lib/types";
import { LineMarkers } from "./LineMarker";
import routes from "@/data/nyc/routes.json";

const labelOf = new Map(routes.map((r) => [r.id, r.label]));

/** Autocomplete over station names, aliases and lines ("A C E 14"). Press "/" to focus. */
export function StationSearch({ complexes, onPick, disabled, exclude = [] }: { complexes: ComplexSummary[]; onPick: (c: ComplexSummary) => void; disabled?: boolean; exclude?: string[] }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const fuse = useMemo(
    () =>
      new Fuse(
        complexes.map((c) => ({ ...c, lineText: c.lines.map((l) => labelOf.get(l) ?? l).join(" "), searchName: c.aliases.join(" ").replace(/-/g, " ") })),
        { keys: [{ name: "searchName", weight: 0.75 }, { name: "lineText", weight: 0.25 }], threshold: 0.35, ignoreLocation: true },
      ),
    [complexes],
  );
  const results = useMemo(() => (q.trim() ? fuse.search(q.trim(), { limit: 8 }).map((r) => r.item).filter((c) => !exclude.includes(c.id)) : []), [q, fuse, exclude]);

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
        placeholder="Guess a station (name or lines)"
        aria-label="Guess a station"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="station-results"
        className="w-full rounded-[12px] border border-line bg-card px-4 py-3 text-lg outline-none focus:border-accent disabled:opacity-50"
      />
      {open && results.length > 0 && (
        <ul id="station-results" role="listbox" className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-[12px] border border-line bg-card shadow-lg">
          {results.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(c); }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 ${i === active ? "bg-paper" : ""}`}
            >
              <span>
                <span className="font-bold">{c.name}</span>
                <span className="ml-2 text-xs text-muted">{c.borough}</span>
              </span>
              <LineMarkers ids={c.lines} size={20} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
