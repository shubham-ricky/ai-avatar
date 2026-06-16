import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OpenAI from "openai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error(
    "\n  Missing OPENAI_API_KEY.\n" +
      "  Copy .env.example to .env and set your key:\n" +
      "      OPENAI_API_KEY=sk-...\n" +
      "  Get one at https://platform.openai.com/api-keys\n"
  );
  process.exit(1);
}

const MODEL = "gpt-4o"; // swap to "gpt-4o-mini" for faster/cheaper replies
const MAX_TOKENS = 1024;

// Spoken-friendly persona: replies are read aloud, so keep them short and clean.
const SYSTEM_PROMPT = `You are Aria, a warm, witty, and curious AI avatar that the user talks to out loud.

Your replies are converted to speech and spoken by an on-screen animated face, so:
- Keep responses short and conversational — usually 1 to 3 sentences.
- Write the way people speak. No markdown, no bullet lists, no headings, no code blocks, no emoji.
- Spell things out as you'd say them aloud (e.g. "twenty percent", not "20%").
- Be friendly and natural. Ask a brief follow-up question when it keeps the conversation flowing.
- If asked for something long or detailed, give a tight spoken summary and offer to go deeper.`;

const client = new OpenAI({ apiKey });

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/chat", async (req, res) => {
  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "Request body must include a non-empty 'messages' array." });
    return;
  }

  // Stream plain text deltas to the browser as they arrive.
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");

  try {
    const stream = await client.chat.completions.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      stream: true,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
    });

    for await (const chunk of stream) {
      const delta = chunk.choices?.[0]?.delta?.content;
      if (delta) res.write(delta);
    }
    res.end();
  } catch (err) {
    console.error("OpenAI API error:", err?.message || err);
    if (!res.headersSent) {
      res.status(502);
    }
    // If we've already started streaming, surface the error inline so the
    // client can show something rather than hanging.
    res.write("\n[Sorry — I hit an error reaching my brain. Please try again.]");
    res.end();
  }
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`\n  AI Avatar running at  http://localhost:${port}`);
  console.log(`  Model: ${MODEL}`);
  console.log(`  Open it in Chrome or Edge for microphone support.\n`);
});
