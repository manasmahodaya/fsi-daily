// Single source of truth for FSI Daily pricing. Amounts are in paise (INR x 100).
// Change prices here; the app and checkout both read from this file.

const PLANS = {
  monthly: {
    id: "monthly",
    name: "Pro Monthly",
    kind: "subscription",
    amount: 19900,
    period: "month",
    razorpayPlanEnv: "RAZORPAY_PLAN_MONTHLY",
    totalCount: 120 // Razorpay needs a cap on billing cycles; 120 months = 10 years.
  },
  yearly: {
    id: "yearly",
    name: "Pro Yearly",
    kind: "subscription",
    amount: 199900,
    period: "year",
    razorpayPlanEnv: "RAZORPAY_PLAN_YEARLY",
    totalCount: 10
  },
  lifetime: {
    id: "lifetime",
    name: "Lifetime (Founding Member)",
    kind: "one_time",
    amount: 499900,
    seatCap: 100 // Shown on the pricing page; enforce manually until a seat counter exists.
  }
};

const FREE_BRIEF_LIMIT = 3;
const PRO_BRIEF_LIMIT = 5;
const ARCHIVE_DAYS_PRO = 365;

function publicPlans() {
  return Object.values(PLANS).map(p => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
    amount: p.amount,
    price: `₹${(p.amount / 100).toLocaleString("en-IN")}`,
    period: p.period || null,
    seatCap: p.seatCap || null
  }));
}

module.exports = { PLANS, FREE_BRIEF_LIMIT, PRO_BRIEF_LIMIT, ARCHIVE_DAYS_PRO, publicPlans };
