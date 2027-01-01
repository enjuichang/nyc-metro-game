import { Sprite } from "./art";

/** Who is out on the street. x is the left edge in scene pixels (0 to 640), y is how far up from the bottom. */
const PEOPLE = [["vendor", 78, 31], ["neighbor", 180, 33], ["conductor", 297, 32], ["tourist", 444, 31], ["builder", 528, 32]] as const;
const at = (x: number, y: number, w: number, h: number) => ({ "--x": x, "--y": y, "--w": w, "--h": h }) as React.CSSProperties;

/** A sunny New York block behind a page. The art is 640 x 250 and scales by whole numbers only. */
export function Street({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`relative isolate flex flex-1 flex-col items-center overflow-hidden bg-sky px-4 ${className}`}>
      <div aria-hidden className="street">
        <span className="cloud" style={at(60, 205, 74, 27)}><Sprite name="cloud-1" className="h-full w-full" /></span>
        <span className="cloud" style={at(250, 262, 46, 27)}><Sprite name="cloud-2" className="h-full w-full" /></span>
        <span className="cloud" style={at(490, 226, 74, 27)}><Sprite name="cloud-1" className="h-full w-full" /></span>
        <span className="street-art" />
        {PEOPLE.map(([name, x, y]) => <span key={name} style={at(x, y, 18, 26)}><Sprite name={`walk-${name}`} frames={2} className="h-full w-full" /></span>)}
        <span style={at(414, 30, 26, 26)}><Sprite name="pigeon" frames={2} className="h-full w-full" /></span>
        <span style={at(202, 28, 26, 26)}><Sprite name="pigeon" frames={2} className="h-full w-full -scale-x-100" /></span>
        <span className="cab" style={at(0, 3, 56, 29)}><Sprite name="cab" frames={2} className="h-full w-full" /></span>
      </div>
      {children}
    </div>
  );
}
