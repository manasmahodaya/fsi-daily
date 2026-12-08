// POST the Razorpay Checkout success response plus { plan, email }.
// Verifies the payment signature, then issues a signed license key.
const { PLANS } = require("../../lib/plans");
const razorpay = require("../../lib/razorpay");
const license = require("../../lib/license");
const { json, parseBody } = require("../../lib/http");

exports.handler = async event => {
  if (event.httpMethod !== "POST") return json(405, { error: "Use POST." });
  const body = parseBody(event);
  const plan = PLANS[body.plan];
  if (!plan) return json(400, { error: "Unknown plan." });

  const paymentId = body.razorpay_payment_id;
  const signature = body.razorpay_signature;

  try {
    if (plan.kind === "one_time") {
      const orderId = body.razorpay_order_id;
      if (!razorpay.verifyOrderSignature({ orderId, paymentId, signature })) {
        return json(400, { error: "Payment could not be verified." });
      }
      const payment = await razorpay.fetchPayment(paymentId);
      if (payment.order_id !== orderId || payment.amount !== plan.amount || !["captured", "authorized"].includes(payment.status)) {
        return json(400, { error: "Payment does not match this plan." });
      }
      const token = license.issue({ plan: plan.id, email: payment.email || body.email, ref: paymentId, exp: null });
      return json(200, { token, plan: plan.id, expires: null });
    }

    const subscriptionId = body.razorpay_subscription_id;
    if (!razorpay.verifySubscriptionSignature({ subscriptionId, paymentId, signature })) {
      return json(400, { error: "Payment could not be verified." });
    }
    const sub = await razorpay.fetchSubscription(subscriptionId);
    if (!razorpay.ACTIVE_STATUSES.has(sub.status)) {
      return json(402, { error: `Subscription is ${sub.status}.` });
    }
    const exp = sub.current_end || Math.floor(Date.now() / 1000) + 31 * 24 * 3600;
    const token = license.issue({ plan: plan.id, email: body.email, ref: subscriptionId, exp });
    return json(200, { token, plan: plan.id, expires: exp });
  } catch (err) {
    return json(502, { error: "Payment verification failed. Contact support with your payment ID.", detail: err.message });
  }
};
