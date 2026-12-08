// Brief archive storage. Uses Netlify Blobs in production; falls back to a local
// folder (FSI_STORE_DIR or .data/) when Blobs isn't configured, e.g. in tests.
const fs = require("fs");
const path = require("path");

function localStore() {
  const dir = process.env.FSI_STORE_DIR || path.join(process.cwd(), ".data", "briefs");
  fs.mkdirSync(dir, { recursive: true });
  return {
    async get(key) {
      const f = path.join(dir, `${key}.json`);
      return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
    },
    async set(key, value) {
      fs.writeFileSync(path.join(dir, `${key}.json`), JSON.stringify(value));
    },
    async keys() {
      return fs.readdirSync(dir).filter(f => f.endsWith(".json")).map(f => f.slice(0, -5));
    }
  };
}

function blobStore(event) {
  const { getStore, connectLambda } = require("@netlify/blobs");
  if (event && event.blobs) connectLambda(event);
  const store = getStore("fsi-briefs");
  return {
    get: key => store.get(key, { type: "json" }),
    set: (key, value) => store.setJSON(key, value),
    async keys() {
      const { blobs } = await store.list();
      return blobs.map(b => b.key);
    }
  };
}

function briefStore(event) {
  if (process.env.FSI_STORE_DIR || !(event && event.blobs) && !process.env.NETLIFY_BLOBS_CONTEXT) {
    return localStore();
  }
  return blobStore(event);
}

module.exports = { briefStore };
