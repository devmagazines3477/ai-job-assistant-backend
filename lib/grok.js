// Groq's API (not to be confused with xAI's Grok) is OpenAI-compatible,
// so this looks a lot like an OpenAI chat completion call.
// Docs: https://console.groq.com/docs

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

async function askGrok({ question, jobContext }) {
  const systemPrompt = `You are a professional career assistant helping a job
seeker answer a LinkedIn "Easy Apply" screening question. Write a concise,
confident, first-person answer (3-5 sentences max unless the question clearly
needs more). Avoid generic filler - be specific and professional.`;

  const userPrompt = jobContext
    ? `Job context: ${jobContext}\n\nQuestion: ${question}`
    : `Question: ${question}`;

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const answer = data?.choices?.[0]?.message?.content;

  if (!answer) {
    throw new Error("Groq API returned no answer content");
  }

  return answer.trim();
}

module.exports = { askGrok };
