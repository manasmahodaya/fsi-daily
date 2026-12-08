function json(statusCode, body, cache = "no-store") {
  return {
    statusCode,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache },
    body: JSON.stringify(body)
  };
}

function parseBody(event) {
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    return {};
  }
}

module.exports = { json, parseBody };
