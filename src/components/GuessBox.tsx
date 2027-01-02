"use client";
import type { ComplexSummary } from "@/lib/types";
import { StationIcon } from "./art";
import { LineMarkers } from "./LineMarker";
import { StationSearch } from "./StationSearch";

/** Search field plus the picked station, waiting to be confirmed. */
export function GuessBox({ complexes, selected, onPick, onConfirm, confirmLabel, busy, exclude, total, stop, children }: {
  complexes: ComplexSummary[];
  selected: ComplexSummary | null;
  onPick: (c: ComplexSummary) => void;
  onConfirm: () => void;
  confirmLabel: string;
  busy?: boolean;
  exclude: string[];
  /** Stations in the whole city. `complexes` holds the ones still on the map. */
  total: number;
  stop?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="panel space-y-3 p-3">
      <StationSearch complexes={complexes} onPick={onPick} disabled={busy} exclude={exclude} />
      <p className="text-sm font-bold" role="status">
        {complexes.length === total ? `Any of ${total} stations. The next hint cuts the map in half.` : `${complexes.length} of ${total} stations are still on the map`}
      </p>
      {selected && (
        <div className="flex items-center justify-between gap-3">
          <StationIcon key={selected.id} id={selected.id} scale={2} className="known-in" />
          <div className="min-w-0 flex-1">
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
