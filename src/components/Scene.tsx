import type { Sky } from "@/lib/weather/sky";
import { Sprite } from "./art";
import "./scene.css";

export const SUNNY: Sky = { phase: "day", clouds: "some", fall: "none", heavy: false, thunder: false, windy: false, fog: false, label: null };

/** Who is out on the street. x is the left edge in scene pixels (0 to 640), y is how far up from the bottom. The vendor has his cart and the builder her hard hat; the rest carry umbrellas. */
const PEOPLE = [["vendor", 78, 31, ""], ["neighbor", 180, 33, "red"], ["conductor", 297, 32, "yellow"], ["tourist", 444, 31, "blue"], ["builder", 528, 32, ""]] as const;
const CLOUDS = [[1, 60, 205], [2, 250, 262], [1, 490, 226], [2, 150, 236], [1, 340, 218], [2, 585, 258], [1, -20, 250]] as const;
const LEAVES = [[40, 0, 7], [95, -3, 9], [62, -5, 6.5], [130, -2, 8], [20, -6, 10], [165, -4, 7.5]] as const;
const at = (x: number, y: number, w: number, h: number) => ({ "--x": x, "--y": y, "--w": w, "--h": h }) as React.CSSProperties;
const Full = ({ name, frames }: { name: string; frames?: number }) => <Sprite name={name} frames={frames} className="h-full w-full" />;

/** The New York block. The art is 640 x 250 and scales by whole numbers only. Art: pipeline/build_art.py and build_weather_art.py. */
export function Scene({ sky }: { sky: Sky }) {
  const { phase, clouds, fall, heavy, thunder, windy, fog, label } = sky;
  const night = phase === "night";
  const snowing = fall === "snow" || fall === "mix";
  const raining = fall === "rain" || fall === "drizzle" || fall === "mix";
  const suffix = night ? "-night" : "";
  const cloud = night ? "-night" : clouds === "overcast" ? "-gray" : "";
  const shown = clouds === "clear" ? [] : clouds === "some" ? CLOUDS.slice(0, 3) : CLOUDS;
  return (
    <>
      <div aria-hidden className="scene" data-phase={phase} data-sky={thunder ? "storm" : fall !== "none" ? "wet" : clouds === "overcast" ? "gray" : "fair"} data-windy={windy || undefined}>
        {night && clouds !== "overcast" && <span className="stars" />}
        {clouds !== "overcast" && (night ? <span className="orb moon" /> : sky !== SUNNY && <span className="orb sun" />)}
        <div className="street">
          {shown.map(([n, x, y], i) => <span key={i} className="cloud" style={at(x, y, n === 1 ? 74 : 46, 27)}><Full name={`cloud-${n}${cloud}`} /></span>)}
          {thunder && <><span className="bolt" style={at(360, 185, 20, 46)}><Full name="bolt" /></span><span className="bolt bolt-2" style={at(110, 190, 20, 46)}><Full name="bolt" /></span></>}
          <span className="street-art" style={{ backgroundImage: `url(/art/street${phase === "day" ? "" : `-${phase}`}.png)` }} />
          {snowing && <span className="street-art" style={{ backgroundImage: `url(/art/snow${suffix}.png)` }} />}
          {raining && !snowing && <span className="street-art" style={{ backgroundImage: `url(/art/puddles${suffix}.png)` }} />}
          {fog && <><span className="fog" style={at(-128, 62, 896, 24)} /><span className="fog fog-2" style={at(-128, 26, 896, 24)} /></>}
          {PEOPLE.map(([name, x, y, umbrella]) => (
            <span key={name} className="isolate" style={at(x, y, 18, 26)}>
              {umbrella && fall !== "none" && !(fall === "snow" && !heavy) && <i className="umbrella" style={{ backgroundImage: `url(/art/umbrella-${umbrella}.png)` }} />}
              <Full name={`walk-${name}`} frames={2} />
            </span>
          ))}
          {snowing && <span style={at(272, 31, 22, 30)}><Full name="snowman" /></span>}
          <span style={at(414, 30, 26, 26)}><Sprite name="pigeon" frames={2} className="h-full w-full" /></span>
          <span style={at(202, 28, 26, 26)}><Sprite name="pigeon" frames={2} className="h-full w-full -scale-x-100" /></span>
          <span className="cab" style={at(0, 3, 56, 29)}><Full name="cab" frames={2} />{night && <i className="beam" />}</span>
          {windy && <>
            {LEAVES.map(([y, delay, dur], i) => <span key={i} className="leaf" style={{ ...at(0, y, 9, 8), animationDelay: `${delay}s`, animationDuration: `${dur}s` }}><Full name="leaf" frames={2} /></span>)}
            {[[178, 0], [120, -2.2], [60, -3.6]].map(([y, delay]) => <span key={y} className="gust" style={{ ...at(0, y, 44, 10), animationDelay: `${delay}s` }}><Full name="gust" /></span>)}
          </>}
        </div>
        {raining && <i className="falling rain" style={{ backgroundImage: `url(/art/rain${fall === "rain" ? "" : "-light"}${suffix}.png)` }} />}
        {raining && heavy && <i className="falling rain rain-2" style={{ backgroundImage: `url(/art/rain${suffix}.png)` }} />}
        {snowing && <><i className="falling snow-far" /><i className="falling snow-near" /></>}
        {snowing && heavy && <i className="falling snow-near snow-2" />}
      </div>
      {label && <p className="sky-sign">{label}</p>}
    </>
  );
}
