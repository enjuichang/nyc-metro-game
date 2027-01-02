import type { Area } from "./cut";

export type ComplexSummary = {
  id: string;
  name: string;
  aliases: string[];
  lines: string[];
  lat: number;
  lon: number;
  borough: string | null;
};

export type RouteMeta = { id: string; label: string; color: string; text: string; name: string };

export type HintCategory =
  | "demographic"
  | "civic"
  | "socioeconomic"
  | "transit_stats"
  | "transit_structure"
  | "built_env"
  | "visual"
  | "giveaway";

export type HintRender =
  | { kind: "stat_list"; items: { label: string; value: string }[] }
  | { kind: "line_chart"; series: { label: string; values: number[] }[]; xLabels: string[]; yLabel?: string }
  | { kind: "bars"; items: { label: string; value: number; display: string }[]; unit?: string }
  | { kind: "markers"; lines: string[]; caption?: string }
  | {
      kind: "photo"; src: string; alt: string; width: number; height: number; cropped: boolean;
      /** The server has sharper pictures for zooming in. */
      closeUps: boolean;
      /** `page` leads to the original, which shows where it was taken, so it's only there once the round is over. */
      credit: { by: string | null; source: string; year: string | null; license: string; licenseUrl: string; page?: string };
    }
  | { kind: "text"; body: string };

export type HintPayload = {
  typeId: string;
  category: HintCategory;
  title: string;
  render: HintRender;
  source: string;
  /** Shown after the round ends ("Why this hint?") */
  explain: string;
  /** Photos only: a different clue to show when the picture can't be loaded. */
  backup?: HintPayload;
};

/** What a guess has in common with the answer. `name` is always the guess's own place. */
export type GuessMatch = {
  line: boolean;
  borough: { name: string | null; right: boolean };
  neighborhood: { name: string | null; right: boolean };
};

export type GuessFeedback = {
  complexId: string;
  name: string;
  correct: boolean;
  /** Gives too much away, so the browser only gets it once the round is over. */
  distanceKm?: number;
  bearingDeg: number;
  compass: string;
  stopsAway: number | null;
  match: GuessMatch;
};

export type DailyView = {
  /** The piece of map the station is in. Null once the round is over. */
  area: Area | null;
  region: string;
  date: string;
  puzzleNo: number;
  totalSteps: number;
  maxAttempts: number;
  hints: HintPayload[];
  guesses: GuessFeedback[];
  multiplier: number;
  finished: boolean;
  result?: DailyResult;
};

export type DailyResult = {
  score: number;
  solved: boolean;
  hintsUsed: number;
  wrongGuesses: number;
  answer: ComplexSummary;
  neighborhood: string | null;
  ladder: HintPayload[];
  shareText: string;
};
