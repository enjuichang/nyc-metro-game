import { Scene, SUNNY } from "./Scene";

/** A New York block behind a page. Always a sunny day, unless the page passes its own `scene`. */
export function Street({ className = "", scene = <Scene sky={SUNNY} />, children }: { className?: string; scene?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`street-page relative isolate flex flex-1 flex-col items-center overflow-hidden bg-sky px-4 ${className}`}>
      {scene}
      {children}
    </div>
  );
}
