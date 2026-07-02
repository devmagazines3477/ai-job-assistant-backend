const { handlePreflight } = require("../lib/cors");
const { checkUsage } = require("../lib/rateLimit");

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Use GET" });
  }

  const { userId } = req.query;

  if (!userId) {
    return res.status(400).json({ error: "userId is required" });
  }

  try {
    const usage = await checkUsage(userId);
    return res.status(200).json(usage);
  } catch (err) {
    console.error("usage.js error:", err);
    return res.status(500).json({ error: "Something went wrong." });
  }
};
