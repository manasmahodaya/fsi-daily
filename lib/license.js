// Stateless license keys: base64url(JSON payload) + "." + HMAC-SHA256 signature.
// No user database is needed: the key itself proves what the buyer paid for.
//   payload = { v, plan, email, ref, iat, exp }
//   ref  = Razorpay subscription id (subscriptions) or payment id (lifetime)
//   exp  = unix seconds when Pro access ends; null for lifetime
// Subscriptions get a short-lived key that the app refreshes against Razorpay,
// so a cancelled or failed subscription stops working at the end of its period.

const crypto = require("crypto");

const GRACE_SECONDS = 3 * 24 * 60 * 60; // 3 days to cover late renewals.

function secret() {
  const s = process.env.LICENSE_SECRET;
  if (!s || s.length < 32) throw new Error("LICENSE_SECRET must be set (32+ characters).");
  return s;
}

const b64 = buf => Buffer.from(buf).toString("base64url");

function sign(body) {
  return crypto.createHmac("sha256", secret()).update(body).digest("base64url");
}

function issue({ plan, email, ref, exp = null }) {
  const payload = {
    v: 1,
    plan,
    email: email || null,
    ref,
    iat: Math.floor(Date.now() / 1000),
    exp: exp === null ? null : exp + GRACE_SECONDS
  };
  const body = b64(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

function revokedRefs() {
  return new Set(String(process.env.REVOKED_REFS || "").split(",").map(s => s.trim()).filter(Boolean));
}

// Returns { valid, pro, payload, reason }.
function verify(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { valid: false, pro: false, reason: "missing" };
  }
  const [body, sig] = token.split(".");
  const expected = sign(body);
  const a = Buffer.from(sig || "");
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, pro: false, reason: "bad_signature" };
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { valid: false, pro: false, reason: "malformed" };
  }
  if (revokedRefs().has(payload.ref)) {
    return { valid: false, pro: false, payload, reason: "revoked" };
  }
  if (payload.exp !== null && payload.exp < Math.floor(Date.now() / 1000)) {
    return { valid: true, pro: false, payload, reason: "expired" };
  }
  return { valid: true, pro: true, payload, reason: "ok" };
}

function fromEvent(event) {
  const header = event.headers?.authorization || event.headers?.Authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return verify(token);
}

module.exports = { issue, verify, fromEvent, GRACE_SECONDS };
