// Avatar: a tiny state machine + mouth animation for the 2D SVG face.
// States: "idle" | "listening" | "thinking" | "speaking".
// The mouth opens/closes by toggling the `mouth-open` class (CSS animates the
// lips); avatar.js flaps it on a speech-like cadence and on TTS word boundaries.
(function () {
  const el = document.getElementById("avatar");

  let talkTimer = null;
  let closeTimer = null;

  function open() {
    if (el) el.classList.add("mouth-open");
  }
  function close() {
    if (el) el.classList.remove("mouth-open");
  }

  function startTalking() {
    stopTalking();
    let isOpen = false;
    talkTimer = setInterval(() => {
      isOpen = !isOpen;
      isOpen ? open() : close();
    }, 140);
  }

  function stopTalking() {
    if (talkTimer) {
      clearInterval(talkTimer);
      talkTimer = null;
    }
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    close();
  }

  const Avatar = {
    setState(state) {
      if (!el) return;
      el.dataset.state = state;
      if (state === "speaking") {
        startTalking();
      } else {
        stopTalking();
      }
    },

    // Called on each TTS word boundary to pop the mouth open in sync with speech.
    pulseMouth() {
      if (!el || el.dataset.state !== "speaking") return;
      open();
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(close, 90);
    },
  };

  window.Avatar = Avatar;
})();
