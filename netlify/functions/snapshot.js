// Scheduled daily (see netlify.toml): saves the full Pro brief and the day's
// top stories so Pro readers get a searchable archive.
const feed = require("./feed");
const { buildBrief } = require("./brief");
const { briefStore } = require("../../lib/store");
const { json } = require("../../lib/http");

function istDateKey(date = new Date()) {
  // Dates are keyed in India time so "today" matches the readers' day.
  return new Date(date.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

async function takeSnapshot(event) {
  const response = await feed.handler(event);
  if (response.statusCode !== 200) throw new Error("Feed unavailable");
  const items = JSON.parse(response.body).items || [];
  const brief = buildBrief(items, { pro: true });
  const key = istDateKey();
  const record = {
    date: key,
    brief,
    stories: items.slice(0, 30).map(({ title, link, date, source, category, region, impactScore, description }) =>
      ({ title, link, date, source, category, region, impactScore, description }))
  };
  await briefStore(event).set(key, record);
  return record;
}

exports.handler = async event => {
  try {
    const record = await takeSnapshot(event);
    return json(200, { saved: record.date, stories: record.stories.length });
  } catch (err) {
    return json(502, { error: err.message });
  }
};

module.exports = { handler: exports.handler, takeSnapshot, istDateKey };
