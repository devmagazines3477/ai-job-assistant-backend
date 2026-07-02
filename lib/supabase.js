const { createClient } = require("@supabase/supabase-js");

// SUPABASE_SERVICE_ROLE_KEY (not the anon key) is used here because this
// code runs server-side only, on Vercel. It's safe as long as it's never
// exposed to the extension/browser. Set these in Vercel's Environment
// Variables dashboard, not in this file.
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

module.exports = { supabase };
