const feed = require("./feed");
const license = require("../../lib/license");
const { FREE_BRIEF_LIMIT, PRO_BRIEF_LIMIT } = require("../../lib/plans");

const BRIEF_TITLE = "5 things financial-services leaders should know today";
const BRIEF_LIMIT = 5;

const EXECUTIVE_WHY = {
  "Banking": "The development could influence bank strategy, risk management, compliance or customer economics.",
  "Payments": "The development could affect payment infrastructure, transaction economics, competition or customer adoption.",
  "Fintech": "The development could reshape competition or financial infrastructure.",
  "Insurance": "The development could influence insurance distribution, pricing, compliance or policyholder experience.",
  "Regulation": "Financial institutions may need to assess compliance, product design and operational implications.",
  "AI + Finance": "The development could influence how financial institutions deploy AI across operations, risk and customer experience."
};

const INDIA_IMPACT = {
  "Banking": "Indian banks and financial institutions should watch for potential strategic, compliance or operating implications.",
  "Payments": "Indian banks, fintechs and payment providers should watch for potential infrastructure, adoption or competitive implications.",
  "Fintech": "Indian fintechs and digital-finance operators should watch for competitive or infrastructure implications.",
  "Insurance": "Indian insurers and distributors should watch for possible pricing, compliance or policyholder implications.",
  "Regulation": "Indian financial institutions should assess possible compliance, product and market implications.",
  "AI + Finance": "Indian financial institutions should watch for possible operational, risk and technology implications."
};

function scoreBriefCandidate(item, used, preference = {}) {
  const publishedAt = item.date ? new Date(item.date).getTime() : 0;
  let score = (item.impactScore || 0) * 1000 + publishedAt / 10000000;

  if (preference.region && item.region === preference.region) score += 350;
  if (preference.categories && preference.categories.includes(item.category)) score += 300;
  if (!used.sources.has(item.source)) score += 140;
  if (!used.categories.has(item.category)) score += 100;
  if (!used.regions.has(item.region)) score += 80;

  return score;
}

function pickStory(items, selectedLinks, used, preference = {}) {
  const candidates = items.filter(item => !selectedLinks.has(item.link));
  if (!candidates.length) return null;

  const ranked = candidates
    .map(item => ({ item, score: scoreBriefCandidate(item, used, preference) }))
    .sort((a, b) => b.score - a.score);

  const chosen = ranked[0]?.item || null;
  if (!chosen) return null;

  selectedLinks.add(chosen.link);
  used.sources.add(chosen.source);
  used.categories.add(chosen.category);
  used.regions.add(chosen.region);
  return chosen;
}

const VALID_REGIONS = new Set(["India", "Global"]);
const VALID_CATEGORIES = new Set(["Banking", "Payments", "Fintech", "Insurance", "Regulation", "AI + Finance"]);

// Pro readers can tilt the brief toward a region and categories they care about.
function readPreferences(query = {}) {
  const region = VALID_REGIONS.has(query.region) ? query.region : null;
  const categories = String(query.categories || "")
    .split(",")
    .map(c => c.trim())
    .filter(c => VALID_CATEGORIES.has(c));
  if (!region && !categories.length) return null;
  const pref = {};
  if (region) pref.region = region;
  if (categories.length) pref.categories = categories;
  return pref;
}

function selectBriefStories(items, options = {}) {
  const limit = options.limit || BRIEF_LIMIT;
  const userPref = options.preferences || null;
  const selectedLinks = new Set();
  const used = {
    sources: new Set(),
    categories: new Set(),
    regions: new Set()
  };
  const selected = [];

  const baseSequence = [
    {},
    { region: "India" },
    { region: "Global" },
    { categories: ["Payments", "Fintech", "AI + Finance"] },
    { categories: ["Regulation", "Banking", "Insurance"] }
  ];

  const sequence = userPref ? [userPref, userPref, userPref, ...baseSequence] : baseSequence;

  for (const preference of sequence) {
    if (selected.length >= limit) break;
    const story = pickStory(items, selectedLinks, used, preference);
    if (story) selected.push(story);
  }

  while (selected.length < limit) {
    const story = pickStory(items, selectedLinks, used);
    if (!story) break;
    selected.push(story);
  }

  return selected;
}

function truncate(text, maxLength) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function whatHappenedFor(item) {
  const title = truncate(item.title, 140);
  const description = truncate(item.description, 180);
  if (description) {
    return `According to the original publisher, ${title}. ${description}`;
  }
  return `According to the original publisher, ${title}.`;
}

function whyItMattersForBrief(item) {
  return EXECUTIVE_WHY[item.category] || EXECUTIVE_WHY.Banking;
}

function audienceFor(item) {
  const text = `${item.title || ""} ${item.description || ""}`.toLowerCase();

  if (item.category === "Regulation") {
    return /\b(risk|fraud|penalty|cyber|outage)\b/.test(text)
      ? "Risk leaders"
      : "Compliance leaders";
  }

  if (item.category === "Payments") return "Payments leaders";
  if (item.category === "AI + Finance") return "CIO / CTO";
  if (item.category === "Insurance") return "Insurance executives";

  if (item.category === "Fintech") {
    return /\b(funding|acquisition|merger|capital|invest)\b/.test(text)
      ? "Financial-services investors"
      : "Fintech founders";
  }

  return "Bank executives";
}

function indiaImpactFor(item) {
  if (item.region === "India") {
    return INDIA_IMPACT[item.category] || INDIA_IMPACT.Banking;
  }

  const text = `${item.title || ""} ${item.description || ""}`.toLowerCase();

  if (/\bindia|indian|upi|rupay|rbi|nbfc\b/.test(text)) {
    return "Indian financial institutions should assess whether the development has local competitive, regulatory or operating implications.";
  }

  if (item.category === "Payments") {
    return "Indian payments and fintech leaders should monitor the development for potential implications for payment infrastructure, competition and customer adoption.";
  }

  if (item.category === "Fintech") {
    return "Indian fintech leaders should monitor the development for broader implications for competition, technology adoption and financial-services innovation.";
  }

  if (item.category === "Banking") {
    return "Indian banks and financial-services leaders should monitor the development for broader implications for strategy, competition, risk and customer economics.";
  }

  if (item.category === "Insurance") {
    return "Indian insurance leaders should monitor the development for broader implications for distribution, technology, regulation and customer experience.";
  }

  if (item.category === "Regulation") {
    return "Indian financial-services leaders should monitor the development as part of broader global regulatory, compliance and governance trends.";
  }

  if (item.category === "AI + Finance") {
    return "Indian financial institutions should monitor the development for potential implications for AI adoption, operational efficiency, risk management and customer experience.";
  }

  return "No immediate India-specific impact identified; the development remains relevant as a broader global financial-services trend.";
}
function buildBrief(items, { pro = false, preferences = null } = {}) {
  const limit = pro ? PRO_BRIEF_LIMIT : FREE_BRIEF_LIMIT;
  const selected = selectBriefStories(items, { limit, preferences: pro ? preferences : null });

  const stories = selected.map(item => {
    const base = {
      title: item.title,
      source: item.source,
      category: item.category,
      region: item.region,
      date: item.date || null,
      impactScore: item.impactScore,
      whatHappened: whatHappenedFor(item),
      link: item.link
    };
    if (!pro) return { ...base, locked: true };
    return {
      ...base,
      whyItMatters: whyItMattersForBrief(item),
      audience: audienceFor(item),
      indiaImpact: indiaImpactFor(item)
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    title: BRIEF_TITLE,
    tier: pro ? "pro" : "free",
    personalised: Boolean(pro && preferences),
    lockedStories: pro ? 0 : Math.max(0, PRO_BRIEF_LIMIT - stories.length),
    stories
  };
}

exports.handler = async (event = {}) => {
  try {
    const response = await feed.handler(event);
    if (response.statusCode !== 200) {
      return {
        statusCode: response.statusCode || 502,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store"
        },
        body: JSON.stringify({ error: "Executive brief could not be generated from the current feed." })
      };
    }

    const payload = JSON.parse(response.body || "{}");
    const items = Array.isArray(payload.items) ? payload.items : [];
    const access = license.fromEvent(event);
    const preferences = readPreferences(event.queryStringParameters || {});
    const brief = buildBrief(items, { pro: access.pro, preferences });

    return {
      statusCode: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        // Free briefs are shared and can be cached; Pro briefs are per-reader.
        "cache-control": access.pro ? "private, no-store" : "public,max-age=900",
        vary: "authorization"
      },
      body: JSON.stringify(brief)
    };
  } catch {
    return {
      statusCode: 502,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      },
      body: JSON.stringify({ error: "Executive brief could not be generated." })
    };
  }
};

module.exports = {
  handler: exports.handler,
  buildBrief,
  readPreferences,
  selectBriefStories,
  whatHappenedFor,
  whyItMattersForBrief,
  audienceFor,
  indiaImpactFor
};
