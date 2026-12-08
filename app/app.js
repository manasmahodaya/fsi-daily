/* FSI Daily web app: free + Pro tiers, Razorpay checkout, offline-capable. */
(() => {
  "use strict";

  const API = "/.netlify/functions";
  const CATEGORIES = ["Banking", "Payments", "Fintech", "Insurance", "Regulation", "AI + Finance"];
  const KEY_STORE = "fsi.license";
  const PREF_STORE = "fsi.prefs";
  const SAVED_STORE = "fsi.saved";

  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const store = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  const state = {
    token: localStorage.getItem(KEY_STORE) || "",
    access: { pro: false, plan: null, email: null, expires: null },
    prefs: load(PREF_STORE, { region: "", categories: [] }),
    saved: load(SAVED_STORE, []),
    feed: [],
    feedFilter: { category: "", region: "", q: "" },
    brief: null,
    plans: null
  };

  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.style.display = "block";
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.style.display = "none"), 2600);
  }

  function authHeaders() {
    return state.token ? { authorization: `Bearer ${state.token}` } : {};
  }

  async function api(path, opts = {}) {
    const res = await fetch(`${API}/${path}`, { cache: "no-store", ...opts, headers: { ...authHeaders(), ...(opts.headers || {}) } });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  function fmtDate(v) {
    if (!v) return "";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }

  /* ---------- access ---------- */

  async function checkAccess() {
    if (!state.token) return setAccess({ pro: false });
    let { ok, data } = await api("license");
    if (!ok) {
      setAccess({ pro: false, reason: data.reason });
      if (data.reason === "bad_signature" || data.reason === "malformed" || data.reason === "revoked") {
        toast("That license key isn't valid.");
      }
      return;
    }
    // Subscriptions: refresh the key when it's within 5 days of expiry.
    const soon = data.expires && data.expires - Date.now() / 1000 < 5 * 86400;
    if (soon || !data.pro) {
      const r = await api("license", { method: "POST" });
      if (r.data.token) {
        state.token = r.data.token;
        localStorage.setItem(KEY_STORE, state.token);
      }
      data = r.data;
    }
    setAccess(data);
  }

  function setAccess(a) {
    state.access = { pro: Boolean(a.pro), plan: a.plan || null, email: a.email || null, expires: a.expires ?? null, reason: a.reason };
    const tier = $("tier");
    tier.textContent = state.access.pro ? "PRO" : "FREE";
    tier.classList.toggle("pro", state.access.pro);
    document.querySelectorAll("[data-pro-lock]").forEach(el => (el.hidden = state.access.pro));
    // The Substack teaser is the owner's publishing tool, shown only with the owner key.
    $("brief-teaser").hidden = !(state.access.pro && state.access.plan === "owner");
    const s = $("acct-status");
    if (state.access.pro) {
      const until = state.access.expires
        ? `renews or ends around ${new Date(state.access.expires * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
        : "lifetime access";
      s.textContent = `Pro is active (${state.access.plan}, ${until})${state.access.email ? ` for ${state.access.email}` : ""}.`;
    } else if (state.access.reason && state.access.reason.startsWith("subscription_")) {
      s.textContent = "Your subscription is no longer active. Renew from Plans to keep Pro.";
    } else if (state.access.reason === "expired") {
      s.textContent = "Your Pro access has expired. Renew from Plans.";
    } else {
      s.textContent = "You're on the free plan.";
    }
  }

  /* ---------- cards ---------- */

  function isSaved(link) { return state.saved.some(s => s.link === link); }

  function storyCard(s, { withWhy = false } = {}) {
    return `<article class="card">
      <div class="meta"><span>${esc(s.source)} · ${esc(s.category)} · ${esc(s.region)}</span><span>${esc(s.day || fmtDate(s.date))}</span></div>
      <h3>${esc(s.title)}</h3>
      ${s.description ? `<p>${esc(s.description)}</p>` : ""}
      ${withWhy && s.whyItMatters ? `<p><span class="label">Why it matters</span>${esc(s.whyItMatters)}</p>` : ""}
      <div class="actions">
        <a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">Read original →</a>
        <button type="button" data-save="${esc(s.link)}">${isSaved(s.link) ? "★ Saved" : "☆ Save"}</button>
      </div>
    </article>`;
  }

  function briefCard(s) {
    const locked = s.locked
      ? `<div class="locked"><span class="label">Why it matters · Who should care · India impact</span><a href="#pricing">Unlock the full analysis with Pro →</a></div>`
      : `<div class="block"><span class="label">Why it matters</span><p>${esc(s.whyItMatters)}</p></div>
         <div class="block"><span class="label">Who should care</span><p>${esc(s.audience)}</p></div>
         ${s.indiaImpact ? `<div class="block"><span class="label">India impact</span><p>${esc(s.indiaImpact)}</p></div>` : ""}`;
    return `<article class="card">
      <div class="meta"><span>${esc(s.source)} · ${esc(s.category)} · ${esc(s.region)}</span><span>${esc(fmtDate(s.date))}</span></div>
      <h3>${esc(s.title)}</h3>
      <div class="block"><span class="label">What happened</span><p>${esc(s.whatHappened)}</p></div>
      ${locked}
      <div class="actions">
        <a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">Read original →</a>
        <button type="button" data-save="${esc(s.link)}">${isSaved(s.link) ? "★ Saved" : "☆ Save"}</button>
      </div>
    </article>`;
  }

  function paywall(title, text) {
    return `<div class="paywall"><span class="badge">FSI DAILY PRO</span><h2>${esc(title)}</h2><p>${esc(text)}</p>
      <button class="btn" type="button" data-goto="pricing">See plans</button></div>`;
  }

  /* ---------- brief ---------- */

  async function loadBrief() {
    $("brief-status").textContent = "Loading…";
    const params = new URLSearchParams();
    if (state.access.pro) {
      if (state.prefs.region) params.set("region", state.prefs.region);
      if (state.prefs.categories.length) params.set("categories", state.prefs.categories.join(","));
    }
    const { ok, data } = await api(`brief${params.toString() ? `?${params}` : ""}`);
    if (!ok) {
      $("brief-status").textContent = "The brief couldn't be generated right now. Try again shortly.";
      return;
    }
    state.brief = data;
    $("brief-title").textContent = data.title || "Today's executive brief";
    $("brief-sub").textContent = data.personalised
      ? "Tuned to your preferences. Change them in Settings."
      : "The stories financial-services leaders should know today.";
    const upsell = data.lockedStories
      ? paywall(`+${data.lockedStories} more stories in today's brief`, "Pro unlocks all five stories, the full analysis on each, a brief tuned to your sector, and a searchable archive.")
      : "";
    $("brief-grid").innerHTML = (data.stories || []).map(briefCard).join("") + upsell;
    $("brief-status").textContent = `Updated ${new Date(data.generatedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
  }

  function briefAsText() {
    const b = state.brief;
    if (!b) return "";
    const day = new Date(b.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const lines = [`FSI Daily — ${b.title} (${day})`, ""];
    b.stories.forEach((s, i) => {
      lines.push(`${i + 1}. ${s.title} (${s.source})`);
      if (s.whyItMatters) lines.push(`   Why it matters: ${s.whyItMatters}`);
      if (s.audience) lines.push(`   Who should care: ${s.audience}`);
      if (s.indiaImpact) lines.push(`   India impact: ${s.indiaImpact}`);
      lines.push(`   ${s.link}`, "");
    });
    lines.push(`Get the brief: ${location.origin}/app/`);
    return lines.join("\n");
  }

  // Owner-only teaser for Substack, LinkedIn or WhatsApp: 3 stories with "What happened"
  // and a call to action for the free brief in the app.
  function teaserAsText() {
    const b = state.brief;
    if (!b) return "";
    const day = new Date(b.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const lines = [`FSI Daily — ${day}`, "", "3 things financial-services leaders should know today:", ""];
    b.stories.slice(0, 3).forEach((s, i) => {
      lines.push(`${i + 1}. ${s.title}`);
      // whatHappened is "According to the original publisher, <title>. <summary>": keep only the summary.
      const summary = s.whatHappened.replace(/^According to the original publisher, /, "").replace(s.title, "").replace(/^[.\s]+/, "");
      if (summary) lines.push(summary);
      lines.push(`Source: ${s.source} — ${s.link}`, "");
    });
    lines.push(
      "Get the free brief every morning: the top stories, flagged India or global, always linked to the source. It installs on your phone like an app.",
      `Read it here: ${location.origin}/app/`
    );
    return lines.join("\n");
  }

  /* ---------- feed ---------- */

  async function loadFeed() {
    $("feed-status").textContent = "Loading…";
    const { ok, data } = await api("feed");
    if (!ok) {
      $("feed-status").textContent = "The feed couldn't be reached. Try again shortly.";
      return;
    }
    state.feed = data.items || [];
    renderFeed();
  }

  function renderFeed() {
    const f = state.feedFilter;
    const q = f.q.toLowerCase();
    const items = state.feed.filter(s =>
      (!f.category || s.category === f.category) &&
      (!f.region || s.region === f.region) &&
      (!q || `${s.title} ${s.description} ${s.source}`.toLowerCase().includes(q)));
    $("feed-grid").innerHTML = items.map(s => storyCard(s, { withWhy: true })).join("") || `<p class="empty">No stories match.</p>`;
    $("feed-status").textContent = `${items.length} of ${state.feed.length} stories`;
  }

  function renderFeedChips() {
    const chips = ["", ...CATEGORIES].map(c =>
      `<button type="button" class="chip${state.feedFilter.category === c ? " on" : ""}" data-cat="${esc(c)}">${esc(c || "All")}</button>`);
    $("feed-cats").innerHTML = chips.join("");
  }

  /* ---------- archive ---------- */

  async function loadArchive() {
    const pay = $("archive-paywall");
    const tools = $("archive-tools");
    if (!state.access.pro) {
      pay.hidden = false;
      tools.hidden = true;
      pay.innerHTML = paywall("Search a year of financial-services intelligence", "Pro keeps every day's ranked stories and brief. Search by keyword, sector and period: ideal for board notes, client updates and compliance tracking.");
      return;
    }
    pay.hidden = true;
    tools.hidden = false;
    $("archive-status").textContent = "Searching…";
    const p = new URLSearchParams({ days: $("archive-days").value });
    if ($("archive-search").value.trim()) p.set("q", $("archive-search").value.trim());
    if ($("archive-cat").value) p.set("category", $("archive-cat").value);
    const { ok, data } = await api(`archive?${p}`);
    if (!ok) {
      $("archive-status").textContent = data.error || "Archive unavailable.";
      return;
    }
    $("archive-grid").innerHTML = data.results.map(s => storyCard(s)).join("") || `<p class="empty">No archived stories match yet. The archive grows every day.</p>`;
    $("archive-status").textContent = `${data.count} stories across ${data.daysAvailable} archived days`;
  }

  /* ---------- saved ---------- */

  function toggleSave(link) {
    const all = [...state.feed, ...(state.brief?.stories || [])];
    if (isSaved(link)) {
      state.saved = state.saved.filter(s => s.link !== link);
    } else {
      const s = all.find(x => x.link === link) || { link, title: link };
      state.saved.unshift({ title: s.title, link: s.link, source: s.source, category: s.category, region: s.region, date: s.date, description: s.description });
    }
    store(SAVED_STORE, state.saved);
    document.querySelectorAll(`[data-save="${CSS.escape(link)}"]`).forEach(b => (b.textContent = isSaved(link) ? "★ Saved" : "☆ Save"));
    if (current === "saved") renderSaved();
  }

  function renderSaved() {
    $("saved-grid").innerHTML = state.saved.map(s => storyCard(s)).join("") || `<p class="empty">Tap ☆ Save on any story to keep it here.</p>`;
  }

  /* ---------- settings ---------- */

  function renderPrefs() {
    $("pref-region").value = state.prefs.region || "";
    $("pref-cats").innerHTML = CATEGORIES.map(c =>
      `<button type="button" class="chip${state.prefs.categories.includes(c) ? " on" : ""}" data-pref="${esc(c)}">${esc(c)}</button>`).join("");
  }

  /* ---------- pricing + checkout ---------- */

  const PLAN_COPY = {
    monthly: { per: "per month", points: ["Full 5-story brief with analysis", "Brief tuned to your sectors", "Searchable archive", "Cancel anytime"] },
    yearly: { per: "per year · 2 months free", points: ["Everything in Monthly", "Best value for professionals", "One renewal a year"], best: true },
    lifetime: { per: "one-time payment", points: ["Everything in Pro, forever", "No renewals", "Founding-member pricing"] }
  };

  async function loadPlans() {
    if (state.plans) return renderPlans();
    const { ok, data } = await api("plans");
    if (!ok) {
      $("plan-grid").innerHTML = `<p class="empty">Plans couldn't load. Try again shortly.</p>`;
      return;
    }
    state.plans = data;
    renderPlans();
  }

  function renderPlans() {
    const d = state.plans;
    $("checkout-off").hidden = d.checkoutEnabled;
    $("plan-grid").innerHTML = d.plans.map(p => {
      const c = PLAN_COPY[p.id] || { per: "", points: [] };
      const cap = p.seatCap ? `<p class="sub">Limited to the first ${p.seatCap} members.</p>` : "";
      const isCurrent = state.access.pro && state.access.plan === p.id;
      return `<div class="card plan${c.best ? " best" : ""}">
        ${c.best ? `<span class="badge">BEST VALUE</span>` : ""}
        <h2>${esc(p.name)}</h2>
        <div class="price">${esc(p.price)}</div><div class="per">${esc(c.per)}</div>
        <ul>${c.points.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${cap}
        <button class="btn${c.best ? " accent" : ""}" type="button" data-buy="${esc(p.id)}" ${!d.checkoutEnabled || isCurrent ? "disabled" : ""}>
          ${isCurrent ? "Your plan" : p.kind === "one_time" ? "Buy once" : "Subscribe"}</button>
      </div>`;
    }).join("");
  }

  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = resolve;
      s.onerror = () => reject(new Error("Couldn't load Razorpay."));
      document.head.appendChild(s);
    });
  }

  async function buy(planId, button) {
    const email = $("buy-email").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast("Enter your email first.");
      $("buy-email").focus();
      return;
    }
    button.disabled = true;
    try {
      await loadRazorpay();
      const start = await api("checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: planId, email }) });
      if (!start.ok) throw new Error(start.data.error || "Checkout failed.");
      const c = start.data;
      const options = {
        key: c.keyId,
        name: "FSI Daily",
        description: state.plans.plans.find(p => p.id === planId)?.name || "FSI Daily Pro",
        prefill: { email },
        theme: { color: "#111111" },
        handler: async response => {
          const v = await api("verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...response, plan: planId, email }) });
          if (!v.ok || !v.data.token) {
            toast(v.data.error || "Payment received but not verified. Contact support with your payment ID.");
            return;
          }
          state.token = v.data.token;
          localStorage.setItem(KEY_STORE, state.token);
          await checkAccess();
          renderPlans();
          toast("Welcome to FSI Daily Pro!");
          go("settings");
        },
        modal: { ondismiss: () => (button.disabled = false) }
      };
      if (c.orderId) { options.order_id = c.orderId; options.amount = c.amount; options.currency = "INR"; }
      if (c.subscriptionId) options.subscription_id = c.subscriptionId;
      new window.Razorpay(options).open();
    } catch (e) {
      toast(e.message);
      button.disabled = false;
    }
  }

  /* ---------- routing ---------- */

  let current = "brief";
  const VIEWS = ["brief", "feed", "archive", "saved", "settings", "pricing"];

  function go(view) {
    if (!VIEWS.includes(view)) view = "brief";
    current = view;
    if (location.hash !== `#${view}`) history.replaceState(null, "", `#${view}`);
    document.querySelectorAll("[data-view]").forEach(s => (s.hidden = s.dataset.view !== view));
    document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === view));
    window.scrollTo(0, 0);
    if (view === "brief" && !state.brief) loadBrief();
    if (view === "feed" && !state.feed.length) loadFeed();
    if (view === "archive") loadArchive();
    if (view === "saved") renderSaved();
    if (view === "settings") renderPrefs();
    if (view === "pricing") loadPlans();
  }

  /* ---------- events ---------- */

  document.addEventListener("click", e => {
    const t = e.target.closest("button, a");
    if (!t) return;
    if (t.dataset.tab) return go(t.dataset.tab);
    if (t.dataset.goto) return go(t.dataset.goto);
    if (t.dataset.save) return toggleSave(t.dataset.save);
    if (t.dataset.buy) return buy(t.dataset.buy, t);
    if (t.dataset.cat !== undefined && t.closest("#feed-cats")) {
      state.feedFilter.category = t.dataset.cat;
      renderFeedChips();
      return renderFeed();
    }
    if (t.dataset.pref) {
      const c = t.dataset.pref;
      state.prefs.categories = state.prefs.categories.includes(c) ? state.prefs.categories.filter(x => x !== c) : [...state.prefs.categories, c];
      return renderPrefs();
    }
    if (t.getAttribute("href") === "#pricing") { e.preventDefault(); return go("pricing"); }
  });

  $("tier").addEventListener("click", () => go(state.access.pro ? "settings" : "pricing"));
  $("brief-refresh").addEventListener("click", loadBrief);
  $("brief-copy").addEventListener("click", async () => {
    if (!state.access.pro) { toast("Sharing the brief is a Pro feature."); return go("pricing"); }
    await navigator.clipboard.writeText(briefAsText());
    toast("Brief copied. Paste it into WhatsApp, email or LinkedIn.");
  });
  $("brief-teaser").addEventListener("click", async () => {
    if (state.access.plan !== "owner") return;
    if (!state.brief) return toast("The brief is still loading.");
    await navigator.clipboard.writeText(teaserAsText());
    toast("Teaser copied. Paste it into Substack, LinkedIn or WhatsApp.");
  });
  $("feed-search").addEventListener("input", e => { state.feedFilter.q = e.target.value; renderFeed(); });
  $("feed-region").addEventListener("change", e => { state.feedFilter.region = e.target.value; renderFeed(); });
  $("archive-go").addEventListener("click", loadArchive);
  $("archive-search").addEventListener("keydown", e => { if (e.key === "Enter") loadArchive(); });
  $("pref-save").addEventListener("click", () => {
    if (!state.access.pro) { toast("Personalised briefs are a Pro feature."); return go("pricing"); }
    state.prefs.region = $("pref-region").value;
    store(PREF_STORE, state.prefs);
    state.brief = null;
    toast("Preferences saved. Your brief will lead with them.");
  });
  $("key-apply").addEventListener("click", async () => {
    const k = $("key-input").value.trim();
    if (!k) return toast("Paste your key first.");
    state.token = k;
    localStorage.setItem(KEY_STORE, k);
    await checkAccess();
    state.brief = null;
    toast(state.access.pro ? "Pro activated on this device." : "That key doesn't grant Pro access.");
    $("key-input").value = "";
  });
  $("key-copy").addEventListener("click", async () => {
    if (!state.token) return toast("No key on this device.");
    await navigator.clipboard.writeText(state.token);
    toast("License key copied. Store it somewhere safe.");
  });
  $("key-remove").addEventListener("click", async () => {
    if (state.token && !confirm("Remove your license key from this device? Copy it first if you don't have it saved.")) return;
    state.token = "";
    localStorage.removeItem(KEY_STORE);
    await checkAccess();
    state.brief = null;
    toast("Key removed from this device.");
  });
  window.addEventListener("hashchange", () => go(location.hash.slice(1)));

  /* ---------- boot ---------- */

  $("archive-cat").innerHTML += CATEGORIES.map(c => `<option>${esc(c)}</option>`).join("");
  renderFeedChips();
  checkAccess().finally(() => go(location.hash.slice(1) || "brief"));

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" }).catch(() => {});
  }
})();
