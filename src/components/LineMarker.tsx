import routes from "@/data/nyc/routes.json";
import type { RouteMeta } from "@/lib/types";

const byId = new Map((routes as RouteMeta[]).map((r) => [r.id, r]));

// A 13-pixel disc, stretched to size.
const DISC = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 13 13' shape-rendering='crispEdges'%3E%3Cpath d='M4 0h5v1h2v1h1v2h1v5h-1v2h-1v1H9v1H4v-1H2v-1H1V9H0V4h1V2h1V1h2z'/%3E%3C/svg%3E") 0 0 / 100% 100%`;

/** Route bullet: colored circle with the route letter/number. Never relies on color alone (doc 10 §6). */
export function LineMarker({ id, size = 24 }: { id: string; size?: number }) {
  const r = byId.get(id);
  const label = r?.label ?? id;
  return (
    <span
      role="img"
      aria-label={`${label} line`}
      title={r?.name}
      className="inline-flex shrink-0 items-center justify-center font-bold leading-none"
      style={{ width: size, height: size, background: r?.color ?? "#808183", color: r?.text ?? "#fff", fontSize: size * 0.7, mask: DISC }}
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
