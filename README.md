# Aria — an AI avatar you can talk to

A browser-based AI avatar with **voice + text**. Speak into your mic, and an
animated 2D face talks back out loud while a live transcript scrolls below.

- **Frontend:** vanilla JS + the browser's built-in **Web Speech API**
  (speech recognition for the mic, speech synthesis for Aria's voice — no audio
  libraries, no extra API keys).
- **Backend:** a small Node + Express server that proxies to **OpenAI** using the
  official `openai` SDK, so your API key stays server-side.
- **Brain:** OpenAI **`gpt-4o`** (streamed for fast replies). One-line swap in
  `server.js` to `gpt-4o-mini` for lower latency/cost.

## Setup

1. Install dependencies:
   ```
   npm install
   ```
2. Add your OpenAI API key:
   - Copy `.env.example` to `.env`
   - Set `OPENAI_API_KEY=sk-...` (get one at
     https://platform.openai.com/api-keys)
3. Start the server:
   ```
   npm start
   ```
4. Open **http://localhost:3000** in **Chrome or Edge**.

## Using it

- Click the **mic** and allow microphone access, then talk. Aria listens →
  thinks → replies aloud, with her mouth animating as she speaks.
- Prefer typing? Use the **text box** — Aria still speaks her reply.
- **Stop** interrupts Aria's speech at any time.

## Browser support

| Feature | Browsers |
| --- | --- |
| Microphone (speech recognition) | Chrome, Edge |
| Voice output (speech synthesis) | All modern browsers |

If your browser can't do speech recognition, the app shows a notice and falls
back to text input — Aria still talks back. Voice quality depends on the voices
your OS/browser provides; the app auto-picks a natural English voice when one is
available.

## Project layout

```
server.js            Express server + streaming /api/chat (OpenAI)
public/index.html    Layout: avatar stage, transcript, controls
public/styles.css    Styling + avatar state animations
public/avatar.js     2D face state machine + mouth animation
public/speech.js     Web Speech API wrappers (recognition + synthesis)
public/app.js        Orchestration: mic -> stream -> transcript -> speech
```

## Customising

- **Model / persona:** edit `MODEL` and `SYSTEM_PROMPT` in `server.js`.
- **Voice / rate / pitch:** tweak `Speech.speak` in `public/speech.js`.
- **Look:** the face is an inline SVG in `index.html`, styled/animated in
  `styles.css` and `avatar.js`.
