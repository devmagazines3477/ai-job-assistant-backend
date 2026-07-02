const { supabase } = require("./supabase");

const FREE_DAILY_LIMIT = parseInt(process.env.FREE_DAILY_LIMIT || "8", 10);

function todayDateString() {
  // Simple UTC date string, e.g. "2026-07-01". Good enough for a daily
  // reset — doesn't need to be timezone-perfect for this use case.
  return new Date().toISOString().slice(0, 10);
}

// Fetches the user row, creating it if this is their first ever request.
// Also resets daily_count to 0 if last_reset_date is not today.
async function getOrCreateUser(userId) {
  let { data: user, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (error && error.code === "PGRST116") {
    // PGRST116 = no rows found (single() throws when 0 rows match)
    error = null;
  }
  if (error && error.code !== "PGRST116") {
    // Some other unexpected error - "no rows" can also show up as this
    // code depending on supabase-js version, so we double check below.
  }

  if (!user) {
    const { data: newUser, error: insertError } = await supabase
      .from("users")
      .insert({
        id: userId,
        plan: "free",
        daily_count: 0,
        last_reset_date: todayDateString(),
      })
      .select()
      .single();

    if (insertError) throw insertError;
    return newUser;
  }

  const today = todayDateString();
  if (user.last_reset_date !== today) {
    const { data: resetUser, error: resetError } = await supabase
      .from("users")
      .update({ daily_count: 0, last_reset_date: today })
      .eq("id", userId)
      .select()
      .single();

    if (resetError) throw resetError;
    return resetUser;
  }

  return user;
}

// Checks whether the user still has quota left. Does NOT increment yet -
// call this before doing the (costly) Grok API call.
async function checkUsage(userId) {
  const user = await getOrCreateUser(userId);
  const limit = user.plan === "paid" ? Infinity : FREE_DAILY_LIMIT;
  const allowed = user.daily_count < limit;

  return {
    allowed,
    plan: user.plan,
    dailyCount: user.daily_count,
    limit: user.plan === "paid" ? null : FREE_DAILY_LIMIT,
    remaining: user.plan === "paid" ? null : Math.max(0, limit - user.daily_count),
  };
}

// Call this only after a successful Grok response, so failed calls don't
// eat into the user's daily quota.
async function incrementUsage(userId) {
  const { data, error } = await supabase.rpc("increment_daily_count", {
    user_id: userId,
  });

  if (error) {
    // Fallback if the RPC function hasn't been created in Supabase yet -
    // do a plain read-then-write instead (slightly less safe under
    // concurrent requests, but fine for typical usage).
    const user = await getOrCreateUser(userId);
    const { error: updateError } = await supabase
      .from("users")
      .update({ daily_count: user.daily_count + 1 })
      .eq("id", userId);
    if (updateError) throw updateError;
    return;
  }

  return data;
}

module.exports = { checkUsage, incrementUsage, FREE_DAILY_LIMIT };
