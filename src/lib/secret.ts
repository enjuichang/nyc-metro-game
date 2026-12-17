import "server-only";

const DEV_SECRET = "dev-secret-change-me";

/**
 * GAME_SECRET signs guest attempt cookies and seeds the daily station order. With the dev fallback in
 * production, anyone could forge a finished attempt or work out every future answer, so refuse to run.
 */
export function gameSecret() {
  const s = process.env.GAME_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") throw new Error("GAME_SECRET must be set (16+ characters) in production");
  return s || DEV_SECRET;
}
