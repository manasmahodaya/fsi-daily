// POST { plan: "monthly" | "yearly" | "lifetime", email }
// Creates a Razorpay order (lifetime) or subscription (monthly/yearly) and
// returns what the browser needs to open Razorpay Checkout.
const { PLANS } = require("../../lib/plans");
const razorpay = require("../../lib/razorpay");
const { json, parseBody } = require("../../lib/http");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.handler = async event => {
  if (event.httpMethod !== "POST") return json(405, { error: "Use POST." });
  const { plan: planId, email } = parseBody(event);
  const plan = PLANS[planId];
  if (!plan) return json(400, { error: "Unknown plan." });
  if (!EMAIL.test(String(email || ""))) return json(400, { error: "Enter a valid email address." });

  try {
    const notes = { product: "fsi-daily-pro", plan: plan.id, email };
    if (plan.kind === "one_time") {
      const order = await razorpay.createOrder({
        amount: plan.amount,
        receipt: `fsi-${plan.id}-${Date.now()}`,
        notes
      });
      return json(200, { keyId: process.env.RAZORPAY_KEY_ID, plan: plan.id, orderId: order.id, amount: plan.amount, email });
    }

    const planIdOnRazorpay = process.env[plan.razorpayPlanEnv];
    if (!planIdOnRazorpay) return json(503, { error: `${plan.name} is not configured yet.` });
    const sub = await razorpay.createSubscription({ planId: planIdOnRazorpay, totalCount: plan.totalCount, notes });
    return json(200, { keyId: process.env.RAZORPAY_KEY_ID, plan: plan.id, subscriptionId: sub.id, email });
  } catch (err) {
    return json(502, { error: "Checkout could not be started. Please try again.", detail: err.message });
  }
};
