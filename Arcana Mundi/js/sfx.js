// ============================================================
// sfx.js -- Web Audio API procedural sound effects
// ============================================================

const SFX = (() => {
  let _ctx = null;
  let _gain = null;
  let _enabled = true;

  function _ensureCtx() {
    if (_ctx) return _ctx;
    try {
      _ctx = new (window.AudioContext || window.webkitAudioContext)();
      _gain = _ctx.createGain();
      _gain.gain.value = 0.3;
      _gain.connect(_ctx.destination);
    } catch (e) { _enabled = false; }
    return _ctx;
  }

  // Resume on first user interaction (autoplay policy)
  document.addEventListener("click", () => {
    if (_ctx && _ctx.state === "suspended") _ctx.resume();
  }, { once: true });

  function _noise(duration, freq, type, vol, ramp) {
    const ctx = _ensureCtx();
    if (!ctx || !_enabled) return;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (ramp) osc.frequency.exponentialRampToValueAtTime(ramp, ctx.currentTime + duration);
    g.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(_gain);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  }

  function _whiteNoise(duration, vol) {
    const ctx = _ensureCtx();
    if (!ctx || !_enabled) return;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(g);
    g.connect(_gain);
    src.start(ctx.currentTime);
  }

  const sounds = {
    hit() {
      _noise(0.08, 200, "square", 0.12, 80);
      _whiteNoise(0.06, 0.06);
    },
    kill() {
      _noise(0.15, 400, "sine", 0.10, 100);
      _noise(0.2, 250, "triangle", 0.08, 60);
    },
    swing() {
      _whiteNoise(0.12, 0.05);
      _noise(0.1, 300, "sawtooth", 0.04, 150);
    },
    cast() {
      _noise(0.3, 600, "sine", 0.10, 200);
      _noise(0.2, 900, "sine", 0.06, 400);
    },
    dodge() {
      _whiteNoise(0.15, 0.07);
      _noise(0.12, 500, "sine", 0.06, 200);
    },
    pickup() {
      _noise(0.08, 800, "sine", 0.10);
      _noise(0.12, 1200, "sine", 0.08);
    },
    levelup() {
      _noise(0.15, 500, "sine", 0.12);
      setTimeout(() => _noise(0.15, 700, "sine", 0.12), 100);
      setTimeout(() => _noise(0.25, 1000, "sine", 0.14), 200);
    },
    hurt() {
      _noise(0.1, 150, "sawtooth", 0.10, 60);
      _whiteNoise(0.08, 0.08);
    },
    burn() {
      _whiteNoise(0.2, 0.04);
      _noise(0.15, 180, "sawtooth", 0.05, 80);
    },
    freeze() {
      _noise(0.2, 1200, "sine", 0.08, 600);
      _noise(0.15, 800, "triangle", 0.05, 400);
    },
    poison() {
      _noise(0.2, 200, "sine", 0.06, 100);
      _noise(0.15, 150, "triangle", 0.04, 80);
    },
    save() {
      _noise(0.1, 600, "sine", 0.08);
      setTimeout(() => _noise(0.15, 900, "sine", 0.10), 80);
    },
    error() {
      _noise(0.12, 200, "square", 0.08, 100);
    },
  };

  function play(name) {
    if (!_enabled) return;
    if (sounds[name]) sounds[name]();
  }

  function setVolume(v) { if (_gain) _gain.gain.value = Math.max(0, Math.min(1, v)); }
  function toggle() { _enabled = !_enabled; return _enabled; }

  return { play, setVolume, toggle };
})();
