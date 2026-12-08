const path = require("path");
const os = require("os");
const fs = require("fs");

process.env.LICENSE_SECRET = "test-license-secret-0123456789abcdef";
process.env.RAZORPAY_KEY_ID = "rzp_test_key";
process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret";
process.env.RAZORPAY_PLAN_MONTHLY = "plan_monthly";
process.env.RAZORPAY_PLAN_YEARLY = "plan_yearly";
process.env.FSI_STORE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "fsi-store-"));

const now = Date.now();
const iso = h => new Date(now - h * 3600000).toISOString();

const FIXTURE = [
  { title: "RBI issues revised KYC directions for regulated entities", link: "https://rbi.example/1", date: iso(2), description: "The Reserve Bank of India updated KYC rules.", source: "RBI", category: "Regulation", region: "India" },
  { title: "UPI crosses new monthly transaction record", link: "https://fx.example/2", date: iso(3), description: "UPI payments volume grew.", source: "Finextra · Payments", category: "Payments", region: "India" },
  { title: "Bank launches agentic AI assistant for operations", link: "https://fx.example/3", date: iso(4), description: "Artificial intelligence in banking ops.", source: "Finextra · AI", category: "AI + Finance", region: "Global" },
  { title: "Neobank raises funding to expand digital bank", link: "https://fx.example/4", date: iso(5), description: "Fintech startup funding round.", source: "Finextra", category: "Fintech", region: "Global" },
  { title: "Insurer partners on claims automation", link: "https://fx.example/5", date: iso(6), description: "Insurance claims and policyholder experience.", source: "Finextra · Retail Banking", category: "Insurance", region: "Global" },
  { title: "Global bank fined for compliance failures", link: "https://fx.example/6", date: iso(7), description: "A regulatory penalty was imposed.", source: "Finextra · Regulation", category: "Regulation", region: "Global" },
  { title: "Retail bank expands branch network", link: "https://fx.example/7", date: iso(8), description: "Banking expansion.", source: "Finextra · Retail Banking", category: "Banking", region: "Global" }
].map(x => ({ ...x, impactScore: 5, whyItMatters: "x" }));

function stubFeed() {
  const feed = require("../netlify/functions/feed");
  feed.handler = async () => ({ statusCode: 200, body: JSON.stringify({ items: FIXTURE }) });
  return feed;
}

// Minimal fetch mock: routes is an array of [method, pathSuffix, responseBody, status].
function mockFetch(routes) {
  const calls = [];
  global.fetch = async (url, opts = {}) => {
    const method = opts.method || "GET";
    calls.push({ url, method, body: opts.body ? JSON.parse(opts.body) : null });
    const r = routes.find(([m, p]) => m === method && url.endsWith(p));
    if (!r) return { ok: false, status: 404, json: async () => ({ error: { description: `no mock for ${method} ${url}` } }) };
    return { ok: (r[3] || 200) < 400, status: r[3] || 200, json: async () => r[2] };
  };
  return calls;
}

const crypto = require("crypto");
const sig = data => crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(data).digest("hex");
const auth = token => ({ headers: { authorization: `Bearer ${token}` } });

module.exports = { FIXTURE, stubFeed, mockFetch, sig, auth };
