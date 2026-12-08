// Minimal Razorpay REST client (no SDK). Docs: https://razorpay.com/docs/api/
const crypto = require("crypto");

const API = "https://api.razorpay.com/v1";

function keys() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new Error("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set.");
  return { id, secret };
}

async function call(method, path, body) {
  const { id, secret } = keys();
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "content-type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.description || `Razorpay ${method} ${path} failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

const createOrder = ({ amount, receipt, notes }) =>
  call("POST", "/orders", { amount, currency: "INR", receipt, notes });

const createSubscription = ({ planId, totalCount, notes }) =>
  call("POST", "/subscriptions", { plan_id: planId, total_count: totalCount, customer_notify: 1, notes });

const fetchSubscription = id => call("GET", `/subscriptions/${encodeURIComponent(id)}`);
const fetchPayment = id => call("GET", `/payments/${encodeURIComponent(id)}`);

function hmac(data) {
  return crypto.createHmac("sha256", keys().secret).update(data).digest("hex");
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Checkout signatures, per Razorpay docs:
//   orders:        HMAC(order_id + "|" + payment_id)
//   subscriptions: HMAC(payment_id + "|" + subscription_id)
function verifyOrderSignature({ orderId, paymentId, signature }) {
  return safeEqual(hmac(`${orderId}|${paymentId}`), signature);
}

function verifySubscriptionSignature({ subscriptionId, paymentId, signature }) {
  return safeEqual(hmac(`${paymentId}|${subscriptionId}`), signature);
}

// Subscription statuses that still grant access.
const ACTIVE_STATUSES = new Set(["authenticated", "active", "pending"]);

module.exports = {
  createOrder,
  createSubscription,
  fetchSubscription,
  fetchPayment,
  verifyOrderSignature,
  verifySubscriptionSignature,
  ACTIVE_STATUSES
};
