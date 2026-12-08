const test = require("node:test");
const assert = require("node:assert/strict");
const { stubFeed, mockFetch, sig, auth } = require("./helpers");

stubFeed();
const license = require("../lib/license");
const brief = require("../netlify/functions/brief");
const checkout = require("../netlify/functions/checkout");
const verify = require("../netlify/functions/verify");
const licenseFn = require("../netlify/functions/license");
const archive = require("../netlify/functions/archive");
const snapshot = require("../netlify/functions/snapshot");
const plansFn = require("../netlify/functions/plans");

const post = (body, extra = {}) => ({ httpMethod: "POST", body: JSON.stringify(body), ...extra });
const future = () => Math.floor(Date.now() / 1000) + 30 * 86400;

test("license keys: issue, verify, tamper, expiry, lifetime, revoke", () => {
  const t = license.issue({ plan: "yearly", email: "a@b.co", ref: "sub_1", exp: future() });
  assert.equal(license.verify(t).pro, true);

  const [body, s] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url")), exp: null })).toString("base64url");
  assert.equal(license.verify(`${forged}.${s}`).reason, "bad_signature");

  const old = license.issue({ plan: "monthly", ref: "sub_2", exp: Math.floor(Date.now() / 1000) - 10 * 86400 });
  const r = license.verify(old);
  assert.equal(r.valid, true);
  assert.equal(r.pro, false);
  assert.equal(r.reason, "expired");

  const life = license.issue({ plan: "lifetime", ref: "pay_9", exp: null });
  assert.equal(license.verify(life).pro, true);
  process.env.REVOKED_REFS = "pay_9";
  assert.equal(license.verify(life).reason, "revoked");
  delete process.env.REVOKED_REFS;

  assert.equal(license.verify("garbage").pro, false);
});

test("brief: free gets 3 locked stories, pro gets 5 full stories", async () => {
  const free = JSON.parse((await brief.handler({})).body);
  assert.equal(free.tier, "free");
  assert.equal(free.stories.length, 3);
  assert.equal(free.lockedStories, 2);
  for (const s of free.stories) {
    assert.equal(s.locked, true);
    assert.equal(s.whyItMatters, undefined);
    assert.equal(s.indiaImpact, undefined);
  }

  const token = license.issue({ plan: "monthly", ref: "sub_x", exp: future() });
  const res = await brief.handler(auth(token));
  assert.match(res.headers["cache-control"], /no-store/);
  const pro = JSON.parse(res.body);
  assert.equal(pro.tier, "pro");
  assert.equal(pro.stories.length, 5);
  assert.ok(pro.stories.every(s => s.whyItMatters && s.audience && s.indiaImpact));
});

test("brief: pro preferences lead the brief; free preferences are ignored", async () => {
  const token = license.issue({ plan: "monthly", ref: "sub_x", exp: future() });
  const q = { queryStringParameters: { region: "Global", categories: "Insurance" } };
  const pro = JSON.parse((await brief.handler({ ...auth(token), ...q })).body);
  assert.equal(pro.personalised, true);
  assert.equal(pro.stories[0].category, "Insurance");

  const free = JSON.parse((await brief.handler(q)).body);
  assert.equal(free.personalised, false);
  assert.equal(brief.readPreferences({ region: "Mars", categories: "Nope" }), null);
});

test("checkout: validates input and creates order or subscription", async () => {
  assert.equal((await checkout.handler(post({ plan: "gold", email: "a@b.co" }))).statusCode, 400);
  assert.equal((await checkout.handler(post({ plan: "monthly", email: "nope" }))).statusCode, 400);
  assert.equal((await checkout.handler({ httpMethod: "GET" })).statusCode, 405);

  let calls = mockFetch([["POST", "/orders", { id: "order_1" }]]);
  let res = JSON.parse((await checkout.handler(post({ plan: "lifetime", email: "a@b.co" }))).body);
  assert.equal(res.orderId, "order_1");
  assert.equal(calls[0].body.amount, 499900);
  assert.equal(calls[0].body.currency, "INR");

  calls = mockFetch([["POST", "/subscriptions", { id: "sub_1" }]]);
  res = JSON.parse((await checkout.handler(post({ plan: "yearly", email: "a@b.co" }))).body);
  assert.equal(res.subscriptionId, "sub_1");
  assert.equal(calls[0].body.plan_id, "plan_yearly");
});

test("verify: lifetime payment issues a non-expiring key; bad or mismatched payments are rejected", async () => {
  const good = { plan: "lifetime", email: "a@b.co", razorpay_order_id: "order_1", razorpay_payment_id: "pay_1", razorpay_signature: sig("order_1|pay_1") };
  mockFetch([["GET", "/payments/pay_1", { id: "pay_1", order_id: "order_1", amount: 499900, status: "captured", email: "a@b.co" }]]);
  const ok = JSON.parse((await verify.handler(post(good))).body);
  const v = license.verify(ok.token);
  assert.equal(v.pro, true);
  assert.equal(v.payload.exp, null);
  assert.equal(v.payload.plan, "lifetime");

  assert.equal((await verify.handler(post({ ...good, razorpay_signature: "bad" }))).statusCode, 400);

  mockFetch([["GET", "/payments/pay_1", { id: "pay_1", order_id: "order_1", amount: 100, status: "captured" }]]);
  assert.equal((await verify.handler(post(good))).statusCode, 400);
});

test("verify: subscription key expires at period end plus grace", async () => {
  const end = future();
  mockFetch([["GET", "/subscriptions/sub_1", { id: "sub_1", status: "active", current_end: end }]]);
  const body = { plan: "monthly", email: "a@b.co", razorpay_subscription_id: "sub_1", razorpay_payment_id: "pay_2", razorpay_signature: sig("pay_2|sub_1") };
  const res = JSON.parse((await verify.handler(post(body))).body);
  assert.equal(license.verify(res.token).payload.exp, end + license.GRACE_SECONDS);

  mockFetch([["GET", "/subscriptions/sub_1", { id: "sub_1", status: "cancelled" }]]);
  assert.equal((await verify.handler(post(body))).statusCode, 402);
});

test("license refresh: renews active subscriptions, stops cancelled ones", async () => {
  const token = license.issue({ plan: "monthly", email: "a@b.co", ref: "sub_1", exp: Math.floor(Date.now() / 1000) + 86400 });
  const later = future() + 30 * 86400;
  mockFetch([["GET", "/subscriptions/sub_1", { status: "active", current_end: later }]]);
  const r = JSON.parse((await licenseFn.handler({ httpMethod: "POST", ...auth(token) })).body);
  assert.equal(license.verify(r.token).payload.exp, later + license.GRACE_SECONDS);

  mockFetch([["GET", "/subscriptions/sub_1", { status: "cancelled" }]]);
  const c = await licenseFn.handler({ httpMethod: "POST", ...auth(token) });
  assert.equal(c.statusCode, 402);
  assert.equal(JSON.parse(c.body).reason, "subscription_cancelled");

  assert.equal((await licenseFn.handler({ httpMethod: "GET", ...auth("bad.key") })).statusCode, 401);
});

test("archive: Pro only; snapshot feeds it and search filters work", async () => {
  assert.equal((await archive.handler({})).statusCode, 402);

  const snap = JSON.parse((await snapshot.handler({})).body);
  assert.equal(snap.stories, 7);

  const token = license.issue({ plan: "lifetime", ref: "pay_a", exp: null });
  const all = JSON.parse((await archive.handler({ ...auth(token), queryStringParameters: {} })).body);
  assert.equal(all.count, 7);
  const upi = JSON.parse((await archive.handler({ ...auth(token), queryStringParameters: { q: "upi" } })).body);
  assert.equal(upi.count, 1);
  const reg = JSON.parse((await archive.handler({ ...auth(token), queryStringParameters: { category: "Regulation", region: "India" } })).body);
  assert.equal(reg.count, 1);
});

test("plans: exposes prices and whether checkout is configured", async () => {
  const d = JSON.parse((await plansFn.handler()).body);
  assert.equal(d.checkoutEnabled, true);
  assert.deepEqual(d.plans.map(p => p.price), ["₹199", "₹1,999", "₹4,999"]);
});

test("owner-key script makes a non-expiring Pro key", () => {
  const { execFileSync } = require("child_process");
  const out = execFileSync("node", ["scripts/owner-key.js", "owner@fsi.in"], { env: { ...process.env } }).toString();
  const key = out.trim().split("\n").pop();
  const v = license.verify(key);
  assert.equal(v.pro, true);
  assert.equal(v.payload.plan, "owner");
  assert.equal(v.payload.exp, null);
  assert.equal(v.payload.email, "owner@fsi.in");

  let failed = false;
  try {
    execFileSync("node", ["scripts/owner-key.js"], { env: { ...process.env, LICENSE_SECRET: "" }, stdio: "pipe" });
  } catch {
    failed = true;
  }
  assert.equal(failed, true, "script must refuse to run without LICENSE_SECRET");
});
