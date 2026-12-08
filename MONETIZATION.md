# FSI Daily: revenue model

FSI Daily makes money two ways:

- **Subscriptions** (Pro Monthly and Pro Yearly): recurring revenue that grows with the reader base.
- **One-time payments** (Lifetime): cash up front from early believers, capped so it doesn't eat future subscription income.

Every figure below that isn't a price you set or a published fee is an **assumption** to replace with real numbers once readers start paying.

## 1. What's free and what's paid

| | Free | Pro |
|---|---|---|
| Live ranked feed, RSS, public site | ✓ | ✓ |
| Executive brief | 3 stories, "What happened" only | All 5 stories |
| Why it matters · Who should care · India impact | — | ✓ |
| Brief tuned to your region and sectors | — | ✓ |
| Searchable archive | — | Up to 1 year |
| Copy brief to share (WhatsApp, email, LinkedIn) | — | ✓ |

The free tier stays generous on purpose. It builds the audience, and the locked analysis shows readers exactly what they'd get by paying. Every free brief ends with "+2 more stories", which links to Plans.

## 2. Prices

Prices are set in `lib/plans.js`.

| Plan | Price | Type | Why this price |
|---|---|---|---|
| Pro Monthly | ₹199 / month | Subscription | Low enough to expense without approval, and an easy first yes. |
| Pro Yearly | ₹1,999 / year | Subscription | About 2 months free compared with paying monthly. Cash up front and fewer cancellations. This is the plan to push. |
| Lifetime (Founding Member) | ₹4,999 once | One-time | About 2.5 years of Yearly. Limited to the first 100 buyers, so it creates urgency without replacing subscriptions. |

**Rules for the lifetime deal**
- Sell it only as a launch offer, either for the first 100 buyers or for 30 days.
- Then close it, or raise it to about ₹7,999.
- Lifetime buyers make good early testers and referrers: invite them to a WhatsApp group.

**Later: a Team plan (not built yet).** For example ₹9,999 a year for 5 seats, sold to banks, NBFCs, fintechs and consultancies. This is likely to be the biggest revenue line, because companies pay for whole teams.

## 3. How the payment system works

```
Reader picks a plan
        │
        ├─ Monthly / Yearly → Razorpay subscription (card / UPI AutoPay mandate)
        └─ Lifetime         → Razorpay order (one-time payment)
        │
Razorpay Checkout → payment succeeds → /verify checks Razorpay's signature
        │                                and confirms the amount and plan with Razorpay
        ▼
A signed license key is issued and stored in the reader's browser
        │
        ├─ Lifetime key: never expires (refunds can be blocked with REVOKED_REFS)
        └─ Subscription key: expires at the end of the paid period plus 3 days' grace.
           The app refreshes it automatically with Razorpay before it runs out,
           so cancelled or failed subscriptions lose Pro on their own.
```

There's no user database and no passwords. The license key is the proof of purchase, and readers restore Pro on a new device by pasting it in Settings. Razorpay handles receipts, renewals, failed-payment retries and cancellation links.

## 4. Unit economics

| Item | Figure | Notes |
|---|---|---|
| Hosting | ₹0 to start | Netlify free tier covers functions, Blobs storage and the daily snapshot at small scale. |
| AI / content cost per reader | ₹0 | The analysis is rule-based today, with no AI API. |
| Razorpay fee | About 2% + 18% GST on the fee | Check your Razorpay plan; international cards cost more. |
| Net from Pro Monthly | About ₹194 / month | After the payment fee, before income tax and GST. |
| Net from Pro Yearly | About ₹1,952 / year | |
| Net from Lifetime | About ₹4,881 once | |

Running costs are close to zero, so almost every rupee of revenue is margin until the app needs paid hosting or AI.

## 5. Revenue scenarios (assumptions)

Blended monthly revenue per paying subscriber is about **₹180**, assuming 45% Monthly and 55% Yearly subscribers.

| Paying subscribers | Monthly recurring revenue | Annual run-rate | Free readers needed at 3% conversion |
|---|---|---|---|
| 100 | ~₹18,000 | ~₹2.2 lakh | ~3,300 |
| 500 | ~₹90,000 | ~₹10.8 lakh | ~17,000 |
| 2,000 | ~₹3.6 lakh | ~₹43 lakh | ~67,000 |

On top of that, the **Lifetime launch** brings in up to **₹5 lakh** once if all 100 seats sell. That's runway for marketing and for building the Team plan.

Free-to-paid conversion of 2–5% is a common range for paid newsletters. Track your own.

## 6. Growth loop

1. **Audience:** the public site, RSS and the free Substack bring in free readers. Post a daily "3 things" carousel on Instagram and LinkedIn, made from the free brief.
2. **Activate:** every free brief shows the locked analysis and links to the app.
3. **Convert:** push Pro Yearly. Run the Lifetime offer only at launch.
4. **Spread:** Pro's "Copy brief to share" puts FSI Daily in front of colleagues, because every copy ends with the app link.
5. **Expand:** once there are 5+ readers at one company, offer the Team plan.

## 7. Before charging money: must-do list

- [ ] **Content rights.** FSI Daily uses headlines and snippets from Finextra RSS and RBI. Check Finextra's RSS terms for commercial use before charging. RBI press releases are public. Always link to the original; never republish full articles. The app already follows that rule.
- [ ] **Make Pro worth paying for.** Today's "Why it matters / India impact" lines are templates chosen by category, so they repeat. Before launch, add real analysis: written by you each morning, or AI-assisted and edited by you. This is the most important thing to get right.
- [ ] **Business setup.** Razorpay needs KYC; a sole proprietorship is fine. Confirm GST with a CA: registration is needed above the turnover limit, and digital subscriptions sold to readers outside India have extra rules.
- [ ] **Policies.** Razorpay requires Terms, Privacy, Refund and Contact pages on the site. Write a refund policy, for example 7 days on Lifetime and cancel-anytime on subscriptions.
- [ ] **Support.** A support email, plus a way to resend lost license keys. For now: look up the payment in the Razorpay dashboard and issue a new key manually.

## 8. Roadmap ideas, by revenue impact

1. **Daily email for Pro.** A personalised brief in the inbox each morning. Needs an email provider such as Resend or Brevo.
2. **Team plan.** Seat-based keys plus an invoice option, which companies need.
3. **RBI circular tracker.** Alerts when the RBI issues something in a reader's area. Compliance teams pay for this.
4. **Sponsorship slot.** One sponsor line in the free brief, once there are 5,000+ readers.
5. **Restore by email.** A sign-in link to recover a lost key. Needs a small database and email sending.
