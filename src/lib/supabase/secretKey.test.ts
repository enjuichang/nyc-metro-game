import { expect, test } from "vitest";
import { secretKeyProblem } from "./secretKey";

const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.sig`;

test("accepts secret and legacy service role keys", () => {
  expect(secretKeyProblem("sb_secret_abc", "sb_publishable_abc")).toBeNull();
  expect(secretKeyProblem(jwt("service_role"), jwt("anon"))).toBeNull();
});

test("rejects public keys pasted into the secret setting", () => {
  expect(secretKeyProblem("sb_publishable_abc", "sb_publishable_abc")).toMatch(/publishable/);
  expect(secretKeyProblem("sb_publishable_other", "sb_publishable_abc")).toMatch(/publishable/);
  expect(secretKeyProblem(jwt("anon"))).toMatch(/anon/);
  expect(secretKeyProblem("eyJbroken")).toMatch(/valid/);
});
