#!/usr/bin/env node
// Builds today's FSI Daily Instagram carousel from the live free brief and,
// with --post, publishes it through the Composio CLI.
//
//   node social/daily-carousel.js --out /tmp/fsi-post            # render only
//   node social/daily-carousel.js --out /tmp/fsi-post --post     # render + post
//   node social/daily-carousel.js --out dir --brief brief.json   # use a saved brief
//
// Exit codes: 0 = posted, rendered, or already posted today; 2 = nothing to post
// (brief unavailable or too few stories); 1 = error while posting.
// The carousel only repeats each story's headline and source, as the original
// publisher wrote them, and points readers to the app for the source links.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const BRIEF_URL = process.env.FSI_BRIEF_URL || "https://fsidaily.netlify.app/.netlify/functions/brief";
const APP_URL = "fsidaily.netlify.app/app";
// Several Instagram accounts can be linked in Composio; always use FSI Daily's.
const IG_ACCOUNT = process.env.FSI_IG_ACCOUNT || "instagram_pon-batara";
const IG_USERNAME = process.env.FSI_IG_USERNAME || "manasmahoday";
const HASHTAGS = "#fintech #banking #BFSI #RBI #payments #India #financialservices #FSIDaily";

function args(argv) {
  const out = { post: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--post") out.post = true;
    else if (a === "--out") out.out = argv[++i];
    else if (a === "--brief") out.brief = argv[++i];
    else if (a === "--date") out.date = argv[++i]; // YYYY-MM-DD, to preview a scheduled day
  }
  if (!out.out) throw new Error("--out <dir> is required");
  return out;
}

function istDateKey(d = new Date()) {
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD
}

// A draft post scheduled for today in social/schedule.json, or null.
function scheduledDraft(dateKey) {
  const schedulePath = path.join(__dirname, "schedule.json");
  if (!fs.existsSync(schedulePath)) return null;
  const id = JSON.parse(fs.readFileSync(schedulePath, "utf8"))[dateKey];
  if (!id) return null;
  const post = JSON.parse(fs.readFileSync(path.join(__dirname, "posts", `${id}.json`), "utf8"));
  if (!post.caption || !Array.isArray(post.slides) || post.slides.length < 2 || post.slides.length > 10) {
    throw new Error(`draft ${id} needs a caption and 2-10 slides`);
  }
  return { id, caption: post.caption, slides: post.slides.map(s => ({ kind: "draft", ...s })) };
}

function istDateLabel(d = new Date()) {
  return d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
}

const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sourceName = s => String(s || "").split("·")[0].trim();

async function loadBrief(file) {
  if (file) return JSON.parse(fs.readFileSync(file, "utf8"));
  // curl follows the HTTPS_PROXY setting; Node's built-in fetch does not.
  // The upstream feeds fail now and then (HTTP 502), so retry for a few minutes.
  let last = "";
  for (let attempt = 1; attempt <= 6; attempt++) {
    const r = spawnSync("curl", ["-fsS", "--max-time", "60", "-H", "accept: application/json", BRIEF_URL], { encoding: "utf8" });
    if (r.status === 0) return JSON.parse(r.stdout);
    last = (r.stderr || "").trim();
    if (attempt < 6) spawnSync("sleep", ["30"]);
  }
  throw new Error(`brief request failed after 6 tries: ${last}`);
}

function buildSlides(stories, dateLabel) {
  const slides = [{
    kind: "cover", accent: true, kicker: `FSI DAILY · ${dateLabel.toUpperCase()}`,
    title: `${stories.length} things BFSI leaders should know today`,
    list: stories.map(s => (s.title.length > 42 ? `${s.title.slice(0, 41).trimEnd()}…` : s.title))
  }];
  stories.forEach((s, i) => slides.push({
    kind: "story", kicker: `${String(i + 1).padStart(2, "0")} · ${s.category.toUpperCase()}`,
    title: s.title, meta: `${sourceName(s.source)} · ${s.region === "India" ? "🇮🇳 India" : "🌍 Global"}`
  }));
  slides.push({
    kind: "cta", accent: true, kicker: "READ THE FULL BRIEF",
    title: "Sources, why it matters & India impact",
    body: `Free. No sign-up. Installs like an app.<br><br>${APP_URL}<br>🔗 Link in bio`
  });
  return slides;
}

function slideHtml(s, i, total) {
  const len = (s.title || "").length;
  const size = s.kind === "story" ? (len > 110 ? 62 : len > 70 ? 72 : 84) : 86;
  return `<html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  body{width:1080px;height:1350px;background:${s.accent ? "#111" : "#f5f4ef"};color:${s.accent ? "#fff" : "#171717"};font-family:Inter,Arial,sans-serif;padding:110px 96px;display:flex;flex-direction:column;justify-content:space-between}
  .top{display:flex;justify-content:space-between;align-items:center;font-weight:900;font-size:40px;letter-spacing:-2px}
  .top span{font-size:18px;letter-spacing:5px;color:#b8ef58;margin-left:10px}
  .n{font-size:24px;font-weight:700;letter-spacing:2px;color:${s.accent ? "#888" : "#999"}}
  .kicker{font-size:26px;font-weight:800;letter-spacing:5px;color:${s.accent ? "#b8ef58" : "#6a8f1f"};margin-bottom:34px}
  h1{font-size:${size}px;line-height:1.08;letter-spacing:-2px;font-weight:900;margin-bottom:40px}
  p{font-size:42px;line-height:1.4;color:${s.accent ? "#ccc" : "#444"}}
  .meta{font-size:36px;font-weight:700;color:#666}
  ul{list-style:none;padding:0}
  li{font-size:38px;font-weight:700;line-height:1.25;padding:20px 0;border-bottom:2px solid ${s.accent ? "#333" : "#e0ddd2"};display:flex;gap:28px}
  li b{color:${s.accent ? "#b8ef58" : "#6a8f1f"}}
  .foot{display:flex;justify-content:space-between;align-items:center;font-size:24px;color:${s.accent ? "#888" : "#999"}}
  .bar{width:180px;height:14px;border-radius:7px;background:#b8ef58}
</style></head><body>
  <div class="top"><div>FSI<span>DAILY</span></div><div class="n">${i + 1} / ${total}</div></div>
  <div>
    <div class="kicker">${esc(s.kicker)}</div>
    ${s.title ? `<h1>${esc(s.title)}</h1>` : ""}
    ${s.meta ? `<div class="meta">Source: ${esc(s.meta)}</div>` : ""}
    ${s.body ? `<p>${s.body}</p>` : ""}
    ${s.list ? `<ul>${s.list.map((x, k) => `<li><b>0${k + 1}</b>${esc(x)}</li>`).join("")}</ul>` : ""}
  </div>
  <div class="foot"><div class="bar"></div><div>${s.kind === "story" ? "Headline as published by the source" : i < total - 1 ? "Swipe →" : ""}</div></div>
</body></html>`;
}

function buildCaption(stories, dateLabel) {
  const lines = stories.map((s, i) => `${i + 1}. ${s.title} (${sourceName(s.source)})`);
  return [
    `FSI Daily · ${dateLabel}`,
    "",
    `Today's ${stories.length} updates for banking, payments & fintech leaders:`,
    "",
    ...lines,
    "",
    "Headlines as published by the original sources. Full brief with source links, why it matters and India impact: 🔗 link in bio",
    "",
    "Which of these matters most for your work? 👇",
    "",
    HASHTAGS
  ].join("\n");
}

async function render(slides, outDir) {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  const files = [];
  for (let i = 0; i < slides.length; i++) {
    await page.setContent(slideHtml(slides[i], i, slides.length));
    const file = path.resolve(outDir, `slide-${i + 1}.jpg`);
    await page.screenshot({ path: file, type: "jpeg", quality: 92 });
    files.push(file);
  }
  await browser.close();
  return files;
}

function composio(slug, data) {
  const env = { ...process.env, PATH: `${process.env.HOME}/.local/bin:${process.env.HOME}/.composio:${process.env.PATH}` };
  const r = spawnSync("composio", ["execute", slug, "--account", IG_ACCOUNT, "-d", JSON.stringify(data)], { encoding: "utf8", env, maxBuffer: 20 * 1024 * 1024 });
  const text = `${r.stdout || ""}`;
  const start = text.indexOf("{");
  let parsed = null;
  try { parsed = JSON.parse(text.slice(start)); } catch { /* handled below */ }
  if (!parsed || !parsed.successful) {
    const why = parsed ? parsed.error : `${text}\n${r.stderr || ""}`.trim().slice(0, 800);
    throw new Error(`${slug} failed: ${why}`);
  }
  return parsed.data;
}

async function post(files, caption) {
  // Never post the same thing twice: skip if a recent post has the same first caption line.
  const marker = caption.split("\n")[0];
  const me = composio("INSTAGRAM_GET_USER_INFO", { fields: "id,username" });
  if ((me.username || "").toLowerCase() !== IG_USERNAME) {
    throw new Error(`connected account is @${me.username}, expected @${IG_USERNAME}; nothing posted`);
  }
  const recent = composio("INSTAGRAM_GET_IG_USER_MEDIA", { ig_user_id: me.id, limit: 10, fields: "id,caption,permalink,timestamp" });
  const dupe = (recent.data || []).find(m => (m.caption || "").startsWith(marker));
  if (dupe) return { status: "already_posted", permalink: dupe.permalink };

  // share_to_feed is Reels-only; Instagram rejects it on carousels.
  const container = composio("INSTAGRAM_CREATE_CAROUSEL_CONTAINER", { ig_user_id: me.id, caption, child_image_files: files });
  const published = composio("INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH", { ig_user_id: me.id, creation_id: container.id, max_wait_seconds: 90 });
  const media = composio("INSTAGRAM_GET_IG_MEDIA", { ig_media_id: published.id, fields: "id,permalink,timestamp" });
  return { status: "posted", id: published.id, permalink: media.permalink, timestamp: media.timestamp };
}

async function main() {
  const opts = args(process.argv.slice(2));
  fs.mkdirSync(opts.out, { recursive: true });

  const draft = scheduledDraft(opts.date || istDateKey());
  if (draft) return publish(opts, draft.slides, draft.caption, { draft: draft.id });

  let brief;
  try { brief = await loadBrief(opts.brief); } catch (err) {
    console.log(JSON.stringify({ status: "no_post", reason: err.message }));
    process.exit(2);
  }
  // Skip stories already sent on an earlier day (see seen.js).
  const seen = require("./seen");
  const today = opts.date || istDateKey();
  const usable = (brief.stories || []).filter(s => s && s.title && s.link && s.category);
  const stories = seen.unseen("carousel", usable, today).slice(0, 5);
  if (stories.length < 2) {
    const repeats = usable.length - seen.unseen("carousel", usable, today).length;
    console.log(JSON.stringify({ status: "no_post", reason: `brief has ${stories.length} new usable stories (need 2+; ${repeats} already sent on an earlier day)` }));
    process.exit(2);
  }
  seen.record("carousel", stories, today);

  const dateLabel = istDateLabel();
  const slides = buildSlides(stories, dateLabel);
  const caption = buildCaption(stories, dateLabel);
  fs.writeFileSync(path.join(opts.out, "brief.json"), JSON.stringify(brief, null, 2));
  return publish(opts, slides, caption, { stories: stories.map(s => ({ title: s.title, link: s.link })) });
}

async function publish(opts, slides, caption, extra) {
  const files = await render(slides, opts.out);
  fs.writeFileSync(path.join(opts.out, "caption.txt"), caption);
  if (!opts.post) {
    console.log(JSON.stringify({ status: "rendered", ...extra, files, caption }, null, 2));
    return;
  }
  try {
    const result = await post(files, caption);
    console.log(JSON.stringify({ ...result, slides: files.length, ...extra }, null, 2));
  } catch (err) {
    console.log(JSON.stringify({ status: "error", reason: err.message }));
    process.exit(1);
  }
}

if (require.main === module) main();
module.exports = { buildSlides, buildCaption, istDateLabel, istDateKey, scheduledDraft, loadBrief };
