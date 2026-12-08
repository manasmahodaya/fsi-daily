// GET  with Authorization: Bearer <key>  -> current access status.
// POST with Authorization: Bearer <key>  -> refresh a subscription key from Razorpay.
const license = require("../../lib/license");
const { PLANS } = require("../../lib/plans");
const razorpay = require("../../lib/razorpay");
const { json } = require("../../lib/http");

function status(check) {
  return {
    valid: check.valid,
    pro: check.pro,
    reason: check.reason,
    plan: check.payload?.plan || null,
    email: check.payload?.email || null,
    expires: check.payload?.exp ?? null
  };
}

exports.handler = async event => {
  const check = license.fromEvent(event);
  if (!check.valid) return json(401, status(check));
  if (event.httpMethod !== "POST") return json(200, status(check));

  const plan = PLANS[check.payload.plan];
  if (!plan || plan.kind !== "subscription") return json(200, status(check));

  try {
    const sub = await razorpay.fetchSubscription(check.payload.ref);
    if (!razorpay.ACTIVE_STATUSES.has(sub.status)) {
      return json(402, { ...status(check), pro: false, reason: `subscription_${sub.status}` });
    }
    const token = license.issue({ plan: plan.id, email: check.payload.email, ref: check.payload.ref, exp: sub.current_end });
    return json(200, { ...status(license.verify(token)), token });
  } catch (err) {
    // Razorpay unreachable: keep the current key working until it expires.
    return json(200, { ...status(check), refreshError: err.message });
  }
};
