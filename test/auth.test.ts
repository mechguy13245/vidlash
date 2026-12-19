import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { confirmEmail } from "../lib/supabase/confirmation";
import { callbackDestination } from "../lib/supabase/redirect";

function provider(error: Error | null = null) {
  const calls: unknown[][] = [];
  const auth = {
    async exchangeCodeForSession(code: string) { calls.push(["code", code]); return { error }; },
    async verifyOtp(input: unknown) { calls.push(["otp", input]); return { error }; },
  } as unknown as Pick<SupabaseClient["auth"], "verifyOtp" | "exchangeCodeForSession">;
  return { auth, calls };
}

test("standard email links exchange the PKCE code", async () => {
  const p = provider();
  assert.equal(await confirmEmail(new URLSearchParams("code=issued-code"), p.auth), true);
  assert.deepEqual(p.calls, [["code", "issued-code"]]);
});

test("existing confirmation emails still verify token hashes", async () => {
  const p = provider();
  assert.equal(await confirmEmail(new URLSearchParams("token_hash=issued-token&type=signup"), p.auth), true);
  assert.deepEqual(p.calls, [["otp", { type: "signup", token_hash: "issued-token" }]]);
});

test("legacy type=email links remain compatible", async () => {
  const p = provider();
  assert.equal(await confirmEmail(new URLSearchParams("token_hash=issued-token&type=email"), p.auth), true);
  assert.deepEqual(p.calls, [["otp", { type: "email", token_hash: "issued-token" }]]);
});

for (const query of ["", "code=", "token_hash=issued-token&type=invalid", "code=a&token_hash=b&type=signup", "code=a&code=b", "token_hash=a&token_hash=b&type=signup", "token_hash=a&type=signup&type=email", "code=a&error=access_denied", "code=a&error_code=expired"]) {
  test(`ambiguous or failed confirmation is rejected: ${query || "empty"}`, async () => {
    const p = provider();
    assert.equal(await confirmEmail(new URLSearchParams(query), p.auth), false);
    assert.deepEqual(p.calls, []);
  });
}

test("an expired provider code cannot establish an app session", async () => {
  const p = provider(new Error("expired"));
  assert.equal(await confirmEmail(new URLSearchParams("code=expired"), p.auth), false);
});

test("callback destinations stay on the canonical app origin after URL normalization", () => {
  const home = new URL("https://app.vidlash.si/");
  for (const next of [null, "https://example.net/", "//example.net", "/\\example.net/", "/\t/example.net", "//user:pass@app.vidlash.si/"]) {
    assert.equal(callbackDestination(next, home).href, home.href);
  }
  assert.equal(callbackDestination("/account?tab=profile", home).href, "https://app.vidlash.si/account?tab=profile");
});
