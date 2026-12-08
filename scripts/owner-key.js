#!/usr/bin/env node
// Make a non-expiring Pro key for the owner (or a comp for a guest/partner).
//
//   LICENSE_SECRET=<same value as on Netlify> npm run owner-key -- you@example.com
//
// Paste the printed key into the app under Settings → License key.
// The key only works if LICENSE_SECRET matches the one on Netlify exactly.
// To cancel a comp key later, add its ref (printed below) to REVOKED_REFS on Netlify.
const license = require("../lib/license");

const email = process.argv[2] || null;
const ref = `owner-${Date.now()}`;

try {
  const key = license.issue({ plan: "owner", email, ref, exp: null });
  console.log(`\nOwner key for ${email || "(no email)"}\nref: ${ref}\n\n${key}\n`);
} catch (err) {
  console.error(`\n${err.message}\nRun it as: LICENSE_SECRET=<your Netlify value> npm run owner-key -- you@example.com\n`);
  process.exit(1);
}
