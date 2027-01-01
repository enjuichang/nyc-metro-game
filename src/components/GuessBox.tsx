"use client";
import type { ComplexSummary } from "@/lib/types";
import { LineMarkers } from "./LineMarker";
import { StationSearch } from "./StationSearch";

/** Search field plus the picked station, waiting to be confirmed. */
export function GuessBox({ complexes, selected, onPick, onConfirm, confirmLabel, busy, exclude, stop, children }: {
  complexes: ComplexSummary[];
  selected: ComplexSummary | null;
  onPick: (c: ComplexSummary) => void;
  onConfirm: () => void;
  confirmLabel: string;
  busy?: boolean;
  exclude: string[];
  stop?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="panel space-y-3 p-3">
      <StationSearch complexes={complexes} onPick={onPick} disabled={busy} exclude={exclude} />
      {selected && (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-bold leading-tight">{selected.name}</div>
            <div className="mt-1 flex items-center gap-2 text-sm text-muted"><LineMarkers ids={selected.lines} size={20} />{selected.borough}</div>
          </div>
          <button onClick={onConfirm} disabled={busy} className={`btn shrink-0 ${stop ? "btn-stop" : "btn-go"}`}>{confirmLabel}</button>
        </div>
      )}
      {children}
    </div>
  );
}
