// Remembers which stories each daily job has already sent, so a slow news day
// doesn't repeat yesterday's headlines.
//
// History lives outside the repo (default ~/.fsi-daily/seen.json, or $FSI_SEEN_FILE):
//   { "<channel>": { "<story url without tracking params>": "<first IST date key>" } }
// A story counts as new if no channel has sent it on an earlier day, and this
// channel has not already sent it today (so a rerun on the same day gets the same
// stories). Stories sent on any channel count, so the Reel and Substack don't repeat
// each other.

const fs = require("fs");
const os = require("os");
const path = require("path");

const KEEP_DAYS = 30;
const file = () => process.env.FSI_SEEN_FILE || path.join(os.homedir(), ".fsi-daily", "seen.json");
// Drop the fragment and utm_* tracking params, but keep real ones like RBI's ?prid=.
function key(url) {
  const [base, query = ""] = String(url || "").split("#")[0].split("?");
  const kept = query.split("&").filter(p => p && !/^utm_/i.test(p));
  return kept.length ? `${base}?${kept.join("&")}` : base;
}

function load() {
  try { return JSON.parse(fs.readFileSync(file(), "utf8")); } catch { return {}; }
}

function unseen(channel, stories, today) {
  const all = load();
  return stories.filter(s => {
    const k = key(s.link);
    return !Object.entries(all).some(([ch, seen]) => {
      const date = seen[k];
      if (!date) return false;
      return !(ch === channel && date === today);
    });
  });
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
