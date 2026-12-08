// Pro only. GET ?q=search&category=Payments&region=India&days=30
// Lists matching stories from past daily snapshots, newest first.
const license = require("../../lib/license");
const { ARCHIVE_DAYS_PRO } = require("../../lib/plans");
const { briefStore } = require("../../lib/store");
const { json } = require("../../lib/http");

exports.handler = async event => {
  const access = license.fromEvent(event);
  if (!access.pro) return json(402, { error: "The archive is part of FSI Daily Pro.", reason: access.reason });

  const q = event.queryStringParameters || {};
  const days = Math.min(Number(q.days) || 30, ARCHIVE_DAYS_PRO);
  const term = String(q.q || "").toLowerCase().trim();
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

  const store = briefStore(event);
  const keys = (await store.keys()).filter(k => k >= cutoff).sort().reverse();

  const results = [];
  for (const key of keys) {
    const record = await store.get(key);
    if (!record) continue;
    for (const s of record.stories || []) {
      if (q.category && s.category !== q.category) continue;
      if (q.region && s.region !== q.region) continue;
      if (term && !`${s.title} ${s.description || ""} ${s.source}`.toLowerCase().includes(term)) continue;
      results.push({ day: key, ...s });
      if (results.length >= 200) break;
    }
    if (results.length >= 200) break;
  }

  return json(200, { days, count: results.length, daysAvailable: keys.length, results }, "private, no-store");
};
