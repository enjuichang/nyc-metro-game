/**
 * Where to send someone after sign-in. Compares the parsed address rather than the text, because browsers
 * read "/\\evil.com" as another site even though it starts with a single slash.
 */
export function safeRedirect(next: string | null, origin: string): URL {
  const home = new URL("/", origin);
  if (!next?.startsWith("/")) return home;
  const url = URL.parse(next, origin);
  return url?.origin === home.origin ? url : home;
}
