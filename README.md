# FSI Daily

Financial Services Intelligence — banking, payments, fintech, insurance, regulation and AI + finance.

## Phase 1

RSS-first publication MVP designed for Netlify.

Positioning: What matters in financial services.

## Sources

The first version is intentionally limited to a small set of verified/official feeds. Source URLs are kept in `netlify/functions/feed.js` so they can be expanded later.

## Source Verification

As of August 14, 2026, FSI Daily preserves the existing Finextra feeds and uses verified official RBI XML feeds:

- `https://rbi.org.in/pressreleases_rss.xml`
- `https://rbi.org.in/notifications_rss.xml`

NPCI was investigated but not added because no official public RSS, Atom, or equivalent machine-readable feed endpoint could be verified from primary sources, and the official site returned `403 Forbidden` to direct endpoint checks from this environment.

IRDAI was investigated but not added because the official site exposed HTML pages and a sitemap reference, but no verified public RSS or Atom feed endpoint could be confirmed from the official markup or source pages.

## Phase 1.4 — Executive Brief

FSI Daily now includes an Executive Brief that turns the strongest existing feed stories into a compact editorial briefing for financial-services leaders.

- The brief is available at `/.netlify/functions/brief`.
- It selects up to 5 stories from the normalized feed using deterministic rules based on `impactScore`, freshness, and source/category/region diversity.
- It generates `What Happened`, `Why It Matters`, `Who Should Care`, and `India Impact` using only RSS metadata already available in the project.
- It does not use any external AI API.
- It always keeps the original publisher link as the destination for the full story.

## Deploy

1. Upload these files to the `manasmahodaya/fsi-daily` GitHub repository.
2. In Netlify choose **Add new project → Import an existing project**.
3. Select the GitHub repository.
4. Publish directory: `.`
5. Build command: leave blank.
6. Deploy.

No WordPress dependency is included in this project.

## Phase 2 — Web app with Pro subscriptions and a lifetime plan

The installable web app lives at `/app/`. It has a brief, live feed, archive, saved stories, settings and plans, and it works offline from the home screen. The public site stays at `/`; its brief now shows 3 stories free and links to the app for the rest.

How it makes money: see [MONETIZATION.md](MONETIZATION.md).

### New files

| Path | What it does |
|---|---|
| `app/` | The web app: `index.html`, `app.js`, service worker, manifest, icon. |
| `lib/plans.js` | Prices and plan limits. Change prices here. |
| `lib/license.js` | Signed license keys (proof of purchase; no user database). |
| `lib/razorpay.js` | Razorpay API calls and payment-signature checks. |
| `lib/store.js` | Archive storage (Netlify Blobs, or a local folder in tests). |
| `netlify/functions/plans.js` | Public plan list for the pricing page. |
| `netlify/functions/checkout.js` | Starts a Razorpay order (Lifetime) or subscription (Monthly/Yearly). |
| `netlify/functions/verify.js` | Verifies a completed payment and issues the license key. |
| `netlify/functions/license.js` | Checks a key; refreshes subscription keys from Razorpay. |
| `netlify/functions/archive.js` | Pro archive search. |
| `netlify/functions/snapshot.js` | Saves each day's brief and stories at 07:00 IST (scheduled). |

`brief.js` now returns 3 stories with "What happened" only for free readers, and all 5 stories with full analysis for Pro readers. Pro readers can also tilt the brief toward a region and sectors (`?region=India&categories=Payments,Regulation`).

### Turn on payments

1. **Razorpay account.** Sign up, complete KYC, and enable **Subscriptions**.
2. **Create two plans** in Razorpay → Subscriptions → Plans:
   - Monthly: ₹199, every 1 month
   - Yearly: ₹1,999, every 1 year
   Copy their `plan_...` IDs. The amounts must match `lib/plans.js`.
3. **Set Netlify environment variables** (Site settings → Environment variables):

   | Variable | Value |
   |---|---|
   | `RAZORPAY_KEY_ID` | `rzp_live_...` (or `rzp_test_...` while testing) |
   | `RAZORPAY_KEY_SECRET` | The matching secret |
   | `RAZORPAY_PLAN_MONTHLY` | The monthly `plan_...` ID |
   | `RAZORPAY_PLAN_YEARLY` | The yearly `plan_...` ID |
   | `LICENSE_SECRET` | A random string of 32+ characters, e.g. from `openssl rand -hex 32`. **Never change it after launch**, or every key you've issued stops working. |
   | `REVOKED_REFS` | Optional: comma-separated payment or subscription IDs to block, e.g. after a refund. |

4. **Redeploy.** Until all of steps 1–3 are done, the Plans page shows "Payments are being set up" and the buttons stay disabled.
5. **Test with Razorpay test keys first.** Buy each plan with Razorpay's test card or UPI, check that the app turns PRO, then switch to live keys.

Netlify Blobs (archive storage) and the scheduled snapshot need no extra setup on Netlify.

### Owner key and sharing to Substack

Give yourself free, permanent Pro access (use the same `LICENSE_SECRET` as on Netlify):

```bash
LICENSE_SECRET=<your Netlify value> npm run owner-key -- you@example.com
```

Paste the printed key into the app under **Settings → License key**. The same command makes comp keys for guests or partners. To cancel one, add its printed `ref` to `REVOKED_REFS`.

The app's Brief tab has two copy buttons:

- **Copy Substack teaser** (owner key only; hidden for everyone else): 3 stories with a short summary and source link, ending with a link to the free brief in the app. Paste it into Substack, LinkedIn or WhatsApp.
- **Copy full brief** (Pro): all 5 stories with why it matters, who should care, India impact and links.

### Tests

```bash
npm install
npm test
```

The tests use fake Razorpay responses and fixture stories, so they need no keys or network.
