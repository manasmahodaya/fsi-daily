// Remembers which stories each daily job has already sent, so a slow news day
// doesn't repeat yesterday's headlines.
//
// History lives outside the repo (default ~/.fsi-daily/seen.json, or $FSI_SEEN_FILE):
//   { "<channel>": { "<story url without query>": "<first IST date key>" } }
// A story counts as new if it was never sent on this channel, or was first sent
// today (so a rerun on the same day gets the same stories).

const fs = require("fs");
const os = require("os");
const path = require("path");

const KEEP_DAYS = 30;
const file = () => process.env.FSI_SEEN_FILE || path.join(os.homedir(), ".fsi-daily", "seen.json");
const key = url => String(url || "").split(/[?#]/)[0];

function load() {
  try { return JSON.parse(fs.readFileSync(file(), "utf8")); } catch { return {}; }
}

function unseen(channel, stories, today) {
  const seen = load()[channel] || {};
  return stories.filter(s => !seen[key(s.link)] || seen[key(s.link)] === today);
}

function record(channel, stories, today) {
  const all = load();
  const seen = all[channel] || {};
  for (const s of stories) if (!seen[key(s.link)]) seen[key(s.link)] = today;
  const cutoff = new Date(Date.parse(today) - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  for (const k of Object.keys(seen)) if (seen[k] < cutoff) delete seen[k];
  all[channel] = seen;
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(all, null, 2));
}

module.exports = { unseen, record, key };
