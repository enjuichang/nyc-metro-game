import routes from "@/data/nyc/routes.json";
import type { RouteMeta } from "@/lib/types";

const byId = new Map((routes as RouteMeta[]).map((r) => [r.id, r]));

/** Route bullet: colored circle with the route letter/number. Never relies on color alone (doc 10 §6). */
export function LineMarker({ id, size = 24 }: { id: string; size?: number }) {
  const r = byId.get(id);
  const label = r?.label ?? id;
  return (
    <span
      role="img"
      aria-label={`${label} line`}
      title={r?.name}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold leading-none"
      style={{ width: size, height: size, background: r?.color ?? "#808183", color: r?.text ?? "#fff", fontSize: size * 0.58 }}
    >
      {label}
    </span>
  );
}

export function LineMarkers({ ids, size }: { ids: string[]; size?: number }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {ids.map((id) => (
        <LineMarker key={id} id={id} size={size} />
      ))}
    </span>
  );
}
