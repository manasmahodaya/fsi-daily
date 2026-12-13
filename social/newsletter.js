#!/usr/bin/env node
// Builds today's FSI Daily newsletter issue for Substack from the free brief.
// Substack has no publishing API, so a scheduled run emails this to the owner,
// who pastes it into Substack and publishes.
//
//   node social/newsletter.js --out /tmp/fsi-newsletter [--brief brief.json]
//
// Writes issue.json ({ subject, title, subtitle, html, text }) to --out and prints it.
// Stories already sent on an earlier day are skipped (see seen.js).
// Exit 2 when the brief is unavailable or has fewer than 2 new, usable stories.

const fs = require("fs");
const path = require("path");
const { loadBrief, istDateLabel, istDateKey } = require("./daily-carousel");
const seen = require("./seen");

const APP = "https://fsidaily.netlify.app/app/";
const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sourceName = s => String(s || "").split("·")[0].trim();

// whatHappened is "According to the original publisher, <title>. <summary>": keep only the summary.
function summaryOf(story) {
  return String(story.whatHappened || "")
    .replace(/^According to the original publisher, /, "")
    .replace(story.title, "")
    .replace(/^[.\s]+/, "")
    .trim();
}

function buildIssue(brief, dateLabel = istDateLabel()) {
  const stories = (brief.stories || []).filter(s => s && s.title && s.link).slice(0, 3);
  if (stories.length < 2) return null;

  // Lead with the top headline so each issue reads differently in the inbox.
  const lead = stories[0].title.length > 80 ? `${stories[0].title.slice(0, 79).trimEnd()}…` : stories[0].title;
  const title = `FSI Daily, ${dateLabel}: ${lead}`;
  const subtitle = `${stories.length} things financial-services leaders should know today`;
  const outro = "Get the free brief every morning: the top stories, flagged India or global, always linked to the source. It installs on your phone like an app.";

  const textParts = [];
  const htmlParts = [];
  stories.forEach((s, i) => {
    const sum = summaryOf(s);
    const where = `${sourceName(s.source)} · ${s.region === "India" ? "India" : "Global"} · ${s.category}`;
    textParts.push(`${i + 1}. ${s.title}`, ...(sum ? [sum] : []), `Source: ${where} — ${s.link}`, "");
    htmlParts.push(
      `<h3>${i + 1}. ${esc(s.title)}</h3>`,
      sum ? `<p>${esc(sum)}</p>` : "",
      `<p><em>Source: <a href="${esc(s.link)}">${esc(where)}</a></em></p>`
    );
  });

  const postText = [...textParts, outro, `Read it here: ${APP}`].join("\n");
  const postHtml = [
    ...htmlParts,
    `<hr>`,
    `<p>${esc(outro)}</p>`,
    `<p><a href="${APP}"><strong>Read today's brief in the app →</strong></a></p>`
  ].join("\n");

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px">
<div style="background:#f5f4ef;border-left:4px solid #b8ef58;padding:12px 16px;margin-bottom:20px;font-size:14px;color:#444">
<b>Ready for Substack.</b> In Substack, start a new post, paste the title and subtitle below into their fields,
then select everything under the line and paste it into the body. Read it once, then publish.
<br><br><b>Title:</b> ${esc(title)}<br><b>Subtitle:</b> ${esc(subtitle)}
</div>
<p style="color:#999;font-size:12px">──────── copy from here ────────</p>
${postHtml}
<p style="color:#999;font-size:12px">──────── copy to here ────────</p>
</div>`;

  const text = [
    "Ready for Substack: paste the title and subtitle into their fields, then the post body.",
    "",
    `Title: ${title}`,
    `Subtitle: ${subtitle}`,
    "",
    "---- copy from here ----",
    postText,
    "---- copy to here ----"
  ].join("\n");

  return { subject: `Substack draft ready: FSI Daily · ${dateLabel}`, title, subtitle, html, text, stories: stories.map(s => s.link) };
}

async function main() {
  const argv = process.argv.slice(2);
  const out = argv[argv.indexOf("--out") + 1];
  const briefFile = argv.includes("--brief") ? argv[argv.indexOf("--brief") + 1] : null;
  if (!argv.includes("--out") || !out) throw new Error("--out <dir> is required");
  fs.mkdirSync(out, { recursive: true });

  let brief;
  try { brief = await loadBrief(briefFile); } catch (err) {
    console.log(JSON.stringify({ status: "no_issue", reason: err.message }));
    process.exit(2);
  }
  const today = istDateKey();
  const usable = (brief.stories || []).filter(s => s && s.title && s.link);
  const fresh = seen.unseen("newsletter", usable, today);
  const issue = buildIssue({ ...brief, stories: fresh });
  if (!issue) {
    const repeats = usable.length - fresh.length;
    console.log(JSON.stringify({ status: "no_issue", reason: `brief has ${fresh.length} new usable stories (need 2+; ${repeats} already sent on an earlier day)` }));
    process.exit(2);
  }
  seen.record("newsletter", issue.stories.map(link => ({ link })), today);
  fs.writeFileSync(path.join(out, "issue.json"), JSON.stringify(issue, null, 2));
  console.log(JSON.stringify({ status: "ready", file: path.join(out, "issue.json"), subject: issue.subject, title: issue.title }, null, 2));
}

if (require.main === module) main();
module.exports = { buildIssue, summaryOf };
