const { handlePreflight } = require("../lib/cors");
const { checkUsage, incrementUsage } = require("../lib/rateLimit");
const { askGrok } = require("../lib/grok");

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const { userId, question, jobContext } = req.body || {};

  if (!userId || !question) {
    return res.status(400).json({ error: "userId and question are required" });
  }

  try {
    // 1. Check the user still has quota left today.
    const usage = await checkUsage(userId);

    if (!usage.allowed) {
      return res.status(429).json({
        error: "Daily free limit reached",
        limit: usage.limit,
        remaining: 0,
        upgradeMessage: "Upgrade to Pro for unlimited AI answers.",
      });
    }

    // 2. Call Grok to generate the answer.
    const answer = await askGrok({ question, jobContext });

    // 3. Only count it against their quota once we know it succeeded.
    await incrementUsage(userId);

    return res.status(200).json({
      answer,
      remaining: usage.plan === "paid" ? null : usage.remaining - 1,
      plan: usage.plan,
    });
  } catch (err) {
    console.error("generate.js error:", err);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
};
