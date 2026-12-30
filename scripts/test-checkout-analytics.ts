import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { CREDIT_PACKS } from "@/lib/payments/catalog";
import { GATEWAY_IDS } from "@/lib/payments/types";
import { startCheckout } from "@/lib/payments/client";

test("checkout analytics preserve catalog offers and strip private input", async t => {
  const location = Object.assign(new URL("https://fixture.invalid/billing/credits?email=private"), { assign() {} });
  const window = Object.assign(new EventTarget(), { location });
  const opened: Record<string, string>[] = [];
  const dataset = {
    projectToken: "phc_fixture", surface: "app", product: "vidlash",
    creditPacks: CREDIT_PACKS.map(pack => pack.id).join(","), gateways: GATEWAY_IDS.join(","),
  };
  runInNewContext(readFileSync("public/helion-analytics.js", "utf8"), {
    window, history: {}, crypto, queueMicrotask, location, URL, URLSearchParams, navigator: {},
    document: { currentScript: { dataset }, cookie: "", addEventListener() {} },
    fetch: async (_url: string, init: RequestInit) => {
      const { event, properties } = JSON.parse(String(init.body));
      if (event === "checkout opened") opened.push(properties);
    },
  });
  Object.assign(globalThis, { window });
  t.after(() => Reflect.deleteProperty(globalThis, "window"));
  let host = "";
  t.mock.method(globalThis, "fetch", async () => Response.json({ url: "https://" + host + "/session/private" }));
  for (const [gateway, hostname] of Object.entries({ dodo: "checkout.dodopayments.com", whop: "whop.com", kelviq: "checkout.kelviq.com" })) {
    host = hostname;
    for (const id of ["starter", ...CREDIT_PACKS.map(pack => pack.id)]) {
      assert.equal(await startCheckout(id), null);
      const event = opened.pop()!;
      assert.equal(event.offer, id);
      assert.equal(event.purchase_type, id === "starter" ? "subscription" : "credits");
      assert.equal(event.gateway, gateway);
      assert.equal(event.$pathname, "/billing/credits");
      assert.doesNotMatch(JSON.stringify(event), /private/);
    }
  }
  window.dispatchEvent(new CustomEvent("helion:analytics", {
    detail: { event: "checkout opened", offer: "credit-123456789", gateway: "private", reason: "private" },
  }));
  const unknown = opened.pop()!;
  assert.equal(unknown.offer, undefined);
  assert.equal(unknown.purchase_type, undefined);
  assert.equal(unknown.gateway, undefined);
  assert.equal(unknown.reason, undefined);
});
