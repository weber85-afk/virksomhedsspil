// Små lyde lavet med WebAudio (ingen lydfiler): V.sound('coin')
(function () {
  let ctx = null;
  const audio = () => {
    if (!ctx) {
      try { ctx = new AudioContext(); } catch { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  // En kort tone: frekvens, længde, bølgeform, styrke, forsinkelse
  function tone(freq, length, type = 'sine', volume = 0.15, delay = 0, slide = 0) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + delay;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + length);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  const SOUNDS = {
    coin: (v) => { tone(988, 0.08, 'square', 0.06 * v); tone(1319, 0.25, 'square', 0.06 * v, 0.08); },
    pick: (v) => tone(440, 0.12, 'triangle', 0.2 * v, 0, 1.6),
    drop: (v) => tone(520, 0.14, 'triangle', 0.2 * v, 0, 0.6),
    open: (v) => tone(660, 0.1, 'sine', 0.12 * v),
    fanfare: (v) => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'square', 0.05 * v, i * 0.12)),
  };

  V.sound = function (name, volume = 1) {
    SOUNDS[name]?.(volume);
  };
})();
