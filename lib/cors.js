// Chrome extensions send requests with an Origin header like:
//   chrome-extension://<your-extension-id>
// Browsers block cross-origin calls unless the server explicitly allows it.
// We allow any chrome-extension:// origin here since the "origin" for an
// extension is really just its own install ID, not a public website.

function applyCors(req, res) {
  const origin = req.headers.origin || "";

  if (origin.startsWith("chrome-extension://")) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else {
    // Fallback for local testing (e.g. curl, Postman) — tighten this in
    // production if you don't need non-extension callers.
    res.setHeader("Access-Control-Allow-Origin", "*");
  }

  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

// Call at the top of every handler. Returns true if the request was an
// OPTIONS preflight and has already been responded to (caller should return).
function handlePreflight(req, res) {
  applyCors(req, res);
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}

module.exports = { applyCors, handlePreflight };
