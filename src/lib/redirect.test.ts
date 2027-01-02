import { expect, test } from "vitest";
import { getRegion } from "./region";
import { safeRedirect } from "./redirect";

const go = (next: string | null) => safeRedirect(next, "https://game.test").href;

test("sign-in returns to pages on this site", () => {
  expect(go("/daily/nyc?a=1")).toBe("https://game.test/daily/nyc?a=1");
  expect(go(null)).toBe("https://game.test/");
});

test("sign-in never sends people to another site", () => {
  for (const next of ["//evil.com", "/\\evil.com", "/\t/evil.com", "https://evil.com", "@evil.com", "//"]) expect(go(next)).toBe("https://game.test/");
});

test("only configured regions exist", () => {
  expect(getRegion("nyc")?.id).toBe("nyc");
  expect(getRegion("constructor")).toBeNull();
});
