import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Daily attempt state. For guests it lives in a signed, httpOnly cookie so the game works with no
 * database; the server is still the referee because the client can't forge or read the answer.
 * When Supabase is configured, finished attempts are also written to `daily_attempt`.
 */
export type AttemptState = {
  v: 1;
  r: string; // region
  d: string; // puzzle date (fixed at start, doc 02 §9)
  k: number; // hints revealed
  g: string[]; // guessed complex ids, in order
  f: boolean; // finished
  s: number; // started at (ms)
  e?: number; // finished at (ms)
};

const SECRET = () => process.env.GAME_SECRET || "dev-secret-change-me";
const b64 = (b: Buffer) => b.toString("base64url");

export function sign(state: AttemptState) {
  const body = b64(Buffer.from(JSON.stringify(state)));
  const mac = b64(createHmac("sha256", SECRET()).update(body).digest());
  return `${body}.${mac}`;
}

export function verify(token: string | undefined): AttemptState | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", SECRET()).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as AttemptState;
    return s.v === 1 ? s : null;
  } catch {
    return null;
  }
}

export const cookieName = (region: string) => `ns_daily_${region}`;
