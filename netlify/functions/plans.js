const { publicPlans } = require("../../lib/plans");
const { json } = require("../../lib/http");

exports.handler = async () =>
  json(200, {
    keyId: process.env.RAZORPAY_KEY_ID || null,
    checkoutEnabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.LICENSE_SECRET),
    plans: publicPlans()
  }, "public,max-age=300");
