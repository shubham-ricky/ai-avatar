// App: orchestrates mic -> server stream -> transcript -> spoken reply.
(function () {
  const micBtn = document.getElementById("micBtn");
  const stopBtn = document.getElementById("stopBtn");
  const textForm = document.getElementById("textForm");
  const textInput = document.getElementById("textInput");
  const statusEl = document.getElementById("status");
  const transcriptEl = document.getElementById("transcript");
  const noticeEl = document.getElementById("notice");

  // Conversation history sent to the server each turn (API is stateless).
  const messages = [];

  let listening = false;
  let busy = false; // waiting on / playing a reply
  let interimBubble = null;

  // ---------- UI helpers ----------
  function setStatus(text) {
    statusEl.textContent = text;
  }

  function addBubble(who, text, cls) {
    const div = document.createElement("div");
    div.className = `bubble ${who}${cls ? " " + cls : ""}`;
    const label = document.createElement("span");
    label.className = "who";
    label.textContent = who === "user" ? "You" : "Aria";
    const body = document.createElement("span");
    body.className = "body";
    body.textContent = text;
    div.appendChild(label);
    div.appendChild(body);
    transcriptEl.appendChild(div);
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
    return div;
  }

  function showNotice(text) {
    noticeEl.textContent = text;
    noticeEl.classList.remove("hidden");
  }

  // ---------- Sentence-chunked text-to-speech queue ----------
  // We speak each completed sentence as it streams in, so Aria starts
  // talking before the whole reply finishes.
  const speakQueue = [];
  let speaking = false;

  function enqueueSpeech(text) {
    const t = text.trim();
    if (t) speakQueue.push(t);
    drainSpeech();
  }

  function drainSpeech() {
    if (speaking) return;
    const next = speakQueue.shift();
    if (!next) {
      // Nothing left to say.
      if (!busy) Avatar.setState("idle");
      return;
    }
    speaking = true;
    Avatar.setState("speaking");
    Speech.speak(next, {
      onBoundary: () => Avatar.pulseMouth(),
      onEnd: () => {
        speaking = false;
        drainSpeech();
      },
    });
  }

  // Pull complete sentences out of a growing buffer; return the remainder.
  function extractSentences(buffer, onSentence) {
    // Match up to a sentence-ending punctuation mark (incl. trailing quotes).
    const re = /[^.!?…]*[.!?…]+["')\]]?\s/g;
    let lastIndex = 0;
    let m;
    while ((m = re.exec(buffer)) !== null) {
      onSentence(m[0]);
      lastIndex = re.lastIndex;
    }
    return buffer.slice(lastIndex);
  }

  // ---------- Talking to the server ----------
  async function sendToAria(userText) {
    busy = true;
    setStatus("Aria is thinking…");
    Avatar.setState("thinking");

    messages.push({ role: "user", content: userText });

    const ariaBubble = addBubble("aria", "");
    const ariaBody = ariaBubble.querySelector(".body");

    let full = "";
    let speechBuffer = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Server responded ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      // First token has arrived -> Aria is effectively "speaking".
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        full += chunk;
        ariaBody.textContent = full;
        transcriptEl.scrollTop = transcriptEl.scrollHeight;

        speechBuffer += chunk;
        speechBuffer = extractSentences(speechBuffer, enqueueSpeech);
      }

      // Speak any trailing text that didn't end with punctuation.
      if (speechBuffer.trim()) enqueueSpeech(speechBuffer);

      if (full.trim()) {
        messages.push({ role: "assistant", content: full.trim() });
      }
    } catch (err) {
      console.error(err);
      const msg = "Sorry, I couldn't reach the server. Is it running?";
      ariaBody.textContent = msg;
      enqueueSpeech(msg);
    } finally {
      busy = false;
      setStatus(Speech.hasRecognition ? "Tap the mic or type" : "Type a message");
      // If nothing is queued/playing, go idle now.
      if (!speaking && speakQueue.length === 0) Avatar.setState("idle");
    }
  }

  // ---------- Mic flow ----------
  function startListening() {
    if (busy || listening) return;
    // Stop any current speech so Aria doesn't talk over you.
    Speech.cancel();
    speakQueue.length = 0;
    speaking = false;

    listening = true;
    micBtn.classList.add("active");
    setStatus("Listening…");
    Avatar.setState("listening");

    // Live interim transcript bubble.
    interimBubble = null;

    Speech.listen(
      ({ transcript, isFinal }) => {
        if (!transcript) return;
        if (isFinal) {
          if (interimBubble) interimBubble.remove();
          interimBubble = null;
          addBubble("user", transcript);
          stopListeningUI();
          sendToAria(transcript);
        } else {
          if (!interimBubble) interimBubble = addBubble("user", transcript, "interim");
          else interimBubble.querySelector(".body").textContent = transcript;
          transcriptEl.scrollTop = transcriptEl.scrollHeight;
        }
      },
      () => {
        // onEnd: if we stopped without a final result, just reset.
        if (listening) stopListeningUI();
      },
      (err) => {
        console.error("Recognition error:", err);
        stopListeningUI();
        setStatus("Mic error — try typing instead");
      }
    );
  }

  function stopListeningUI() {
    listening = false;
    micBtn.classList.remove("active");
    if (interimBubble) {
      interimBubble.remove();
      interimBubble = null;
    }
    if (!busy) Avatar.setState("idle");
  }

  // ---------- Wire up controls ----------
  micBtn.addEventListener("click", () => {
    if (listening) {
      Speech.stopListening();
      stopListeningUI();
      setStatus("Tap the mic or type");
    } else {
      startListening();
    }
  });

  textForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = textInput.value.trim();
    if (!text || busy) return;
    textInput.value = "";
    Speech.cancel();
    speakQueue.length = 0;
    speaking = false;
    addBubble("user", text);
    sendToAria(text);
  });

  stopBtn.addEventListener("click", () => {
    Speech.cancel();
    speakQueue.length = 0;
    speaking = false;
    if (!busy) Avatar.setState("idle");
    setStatus("Stopped speaking");
  });

  // ---------- Init ----------
  Avatar.setState("idle");

  if (!Speech.hasRecognition) {
    micBtn.disabled = true;
    showNotice(
      "Heads up: your browser doesn't support speech recognition (the mic). " +
        "You can still type to chat, and Aria will speak her replies. " +
        "For the full voice experience, open this in Chrome or Edge."
    );
    setStatus("Type a message to talk to Aria");
  } else {
    setStatus("Tap the mic and say hello");
  }
})();
