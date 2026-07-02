# AI Job Assistant Pro — Backend

Vercel serverless backend that powers the Chrome extension. It calls the
Groq API to generate answers and uses Supabase to track daily free-tier
usage per anonymous user (no login required).

## How it works

1. Extension generates a random UUID on install, stores it in `chrome.storage.local`.
2. Every request to `/api/generate` sends that UUID.
3. Backend checks Supabase: has this user hit today's free limit?
4. If not, it calls Grok, returns the answer, and increments their count.
5. `/api/usage` lets the extension show "X answers left today" without
   spending a Grok call.

## Setup

### 1. Supabase
1. Create a free project at https://supabase.com
2. Go to SQL Editor → paste and run `supabase-schema.sql`
3. Go to Project Settings → API → copy the **Project URL** and the
   **service_role** key (not the `anon` key — this backend needs elevated access).

### 2. Groq API key
1. Sign up at https://console.groq.com
2. Go to API Keys → Create API Key
3. Check current model names at https://console.groq.com/docs/models —
   `GROQ_MODEL` in `.env.example` may need updating if Groq deprecates a model.

### 3. Deploy to Vercel
```bash
npm install -g vercel
cd ai-job-assistant-backend
vercel
```
Then in the Vercel dashboard for this project, go to **Settings → Environment
Variables** and add every variable listed in `.env.example` with your real
values. Redeploy after adding them.

### 4. Get your extension ID allowed
CORS is already set up to allow any `chrome-extension://` origin
(see `lib/cors.js`), so no changes needed there — just make sure your
extension's `fetch()` calls point to your new Vercel URL, e.g.
`https://your-project.vercel.app/api/generate`.

## API Reference

### POST /api/generate
Request body:
```json
{
  "userId": "usr_a1b2c3d4",
  "question": "Why should we hire you?",
  "jobContext": "Job title: Frontend Developer at Acme Corp"
}
```
Success response (200):
```json
{ "answer": "...", "remaining": 5, "plan": "free" }
```
Limit reached (429):
```json
{ "error": "Daily free limit reached", "limit": 8, "remaining": 0, "upgradeMessage": "..." }
```

### GET /api/usage?userId=usr_a1b2c3d4
```json
{ "allowed": true, "plan": "free", "dailyCount": 3, "limit": 8, "remaining": 5 }
```

## Extension-side snippet (for reference)

Generate and persist the anonymous ID once:
```javascript
// background.js or a one-time init script
chrome.storage.local.get("userId", (result) => {
  if (!result.userId) {
    const newId = "usr_" + crypto.randomUUID();
    chrome.storage.local.set({ userId: newId });
  }
});
```

Calling the backend from the extension:
```javascript
const { userId } = await chrome.storage.local.get("userId");

const res = await fetch("https://your-project.vercel.app/api/generate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    userId,
    question: "Why should we hire you?",
    jobContext: "Frontend Developer at Acme Corp"
  })
});

const data = await res.json();
if (res.status === 429) {
  // show upgrade prompt using data.upgradeMessage
} else {
  // show data.answer in the floating box
}
```

## Notes / things to revisit later
- When you launch paid plans, you'll need Stripe (or similar) + a webhook
  that flips a user's `plan` column to `'paid'` in Supabase.
- `last_reset_date` resets on UTC day change, not the user's local midnight —
  fine for now, revisit if it matters later.
- Consider adding a Supabase Row Level Security policy review before scaling,
  even though this backend uses the service role key server-side only.
