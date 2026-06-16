// Speech: thin wrappers around the browser Web Speech API.
//  - Recognition (mic -> text): Chrome / Edge only.
//  - Synthesis (text -> voice): all modern browsers.
(function () {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition || null;

  const synth = window.speechSynthesis || null;

  const Speech = {
    hasRecognition: !!SpeechRecognition,
    hasSynthesis: !!synth,
    _recognition: null,
    _voice: null,
  };

  // ---------- Recognition ----------
  // onResult({ transcript, isFinal }) is called as the user speaks.
  // onEnd() fires when recognition stops (no more audio / user stopped).
  Speech.listen = function (onResult, onEnd, onError) {
    if (!SpeechRecognition) {
      onError && onError(new Error("Speech recognition not supported"));
      return null;
    }

    const rec = new SpeechRecognition();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      if (final) onResult({ transcript: final.trim(), isFinal: true });
      else if (interim) onResult({ transcript: interim.trim(), isFinal: false });
    };

    rec.onerror = (e) => onError && onError(e);
    rec.onend = () => onEnd && onEnd();

    Speech._recognition = rec;
    try {
      rec.start();
    } catch (e) {
      onError && onError(e);
    }
    return rec;
  };

  Speech.stopListening = function () {
    if (Speech._recognition) {
      try {
        Speech._recognition.stop();
      } catch (_) {}
    }
  };

  // ---------- Synthesis ----------
  function pickVoice() {
    if (!synth) return null;
    const voices = synth.getVoices();
    if (!voices.length) return null;

    // Prefer a natural-sounding, clearly female English voice.
    const preferExact = [
      "Microsoft Aria Online (Natural) - English (United States)",
      "Microsoft Jenny Online (Natural) - English (United States)",
      "Microsoft Aria Online (Natural)",
      "Microsoft Jenny Online (Natural)",
      "Google UK English Female",
      "Microsoft Zira - English (United States)",
      "Microsoft Zira Desktop - English (United States)",
      "Samantha",
      "Google US English", // typically female
    ];
    for (const name of preferExact) {
      const v = voices.find((x) => x.name === name);
      if (v) return v;
    }

    const isEnglish = (v) => /^en\b|^en[-_]/i.test(v.lang);
    // Some browsers expose v.gender; otherwise match common female voice names.
    const femaleName =
      /female|aria|jenny|zira|samantha|sonia|hazel|fiona|eva|susan|linda|karen|moira|tessa|serena|allison|ava|joanna|salli|kendra|amy|emma/i;
    const isFemale = (v) =>
      (v.gender && /female/i.test(v.gender)) || femaleName.test(v.name);

    return (
      voices.find((v) => isEnglish(v) && isFemale(v)) ||
      voices.find((v) => isFemale(v)) ||
      voices.find((v) => /^en[-_]US/i.test(v.lang)) ||
      voices.find(isEnglish) ||
      voices[0]
    );
  }

  if (synth) {
    // Voices load asynchronously in some browsers.
    Speech._voice = pickVoice();
    synth.onvoiceschanged = () => {
      Speech._voice = pickVoice();
    };
  }

  // speak(text, { onStart, onBoundary, onEnd })
  Speech.speak = function (text, opts = {}) {
    if (!synth || !text) {
      opts.onEnd && opts.onEnd();
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    if (Speech._voice) utter.voice = Speech._voice;
    utter.rate = 1.0;
    utter.pitch = 1.12;
    utter.onstart = () => opts.onStart && opts.onStart();
    utter.onboundary = () => opts.onBoundary && opts.onBoundary();
    utter.onend = () => opts.onEnd && opts.onEnd();
    utter.onerror = () => opts.onEnd && opts.onEnd();
    synth.speak(utter);
  };

  Speech.cancel = function () {
    if (synth) synth.cancel();
  };

  window.Speech = Speech;
})();
