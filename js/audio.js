/* SOUND. Everything is generated in the browser, so there are no audio files to load or license. */
(function (root) {
  let ctx = null, bus = null, loop = null;
  const cfg = { muted: false, sfx: true };
  function ready() {
    if (!ctx) { const A = root.AudioContext || root.webkitAudioContext; if (!A) return false; ctx = new A(); bus = ctx.createGain(); bus.gain.value = cfg.muted ? 0 : 0.8; bus.connect(ctx.destination); }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return true;
  }
  function tone(f, at, len, vol, type, to) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type || "triangle"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.05);
  }
  const pluck = (f, at, vol) => { tone(f, at, 0.9, vol, "triangle"); tone(f * 2, at, 0.45, vol * 0.45, "sine"); tone(f * 3, at, 0.2, vol * 0.2, "sine"); };
  const drum = (at, hi) => tone(hi ? 330 : 125, at, hi ? 0.1 : 0.28, hi ? 0.13 : 0.32, "sine", hi ? 250 : 62);
  /* Mohanam / Bhoopali: S R G P D */
  const SA = 261.63, N = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3];
  const run = (seq, gap, vol) => seq.forEach((n, i) => pluck(SA * N[n], i * gap, vol || 0.22));
  const FX = {
    pick: () => run([2, 5], 0.09), show: () => run([0, 2, 3, 5], 0.09), lock: () => { drum(0); pluck(SA * N[5], 0.05, 0.2); },
    right: () => { run([2, 3, 5, 7], 0.09, 0.26); drum(0); drum(0.27, true); },
    wrong: () => { tone(196, 0, 0.32, 0.2, "sawtooth", 165); tone(147, 0.26, 0.5, 0.2, "sawtooth", 110); },
    up: () => [0, 0.22, 0.44].forEach((t) => tone(466, t, 0.18, 0.2, "square")),
    round: () => { [0, 0.2, 0.4, 0.5, 0.6].forEach((t, i) => drum(t, i > 2)); [0, 2, 3, 5, 3, 5, 7].forEach((n, i) => pluck(SA * N[n], 0.7 + i * 0.13, 0.27)); },
    win: () => { [0, 2, 3, 5, 5, 7, 5, 7, 8].forEach((n, i) => { pluck(SA * N[n], i * 0.17, 0.28); drum(i * 0.17, i % 2 === 1); }); [0, 2, 3, 5].forEach((n) => pluck(SA * N[n], 1.65, 0.2)); }
  };
  const TUNES = {
    countdown: { gap: 0.3, notes: [0, -1, 2, -1, 3, 2, 1, -1, 2, -1, 3, -1, 4, 3, 2, -1, 3, -1, 5, -1, 4, 3, 2, 1, 2, -1, 1, -1, 0, -1, -1, -1], beat: [0, 3, 6] },
    victory: { gap: 0.17, notes: [5, 5, 7, 5, 4, 3, 4, 5, 3, 3, 4, 3, 2, 1, 2, 3, 2, 3, 4, 5, 7, 8, 7, 5, 7, 5, 4, 3, 5, -1, 5, -1], beat: [0, 2, 3, 5, 6] }
  };
  function stop() { if (loop) { clearInterval(loop.timer); loop.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); loop = null; } }
  function music(name) {
    if (loop && loop.name === name) return;
    stop(); if (!name || !ready()) return;
    const T = TUNES[name], me = loop = { name, gain: ctx.createGain() }; me.gain.connect(bus);
    let i = 0, next = ctx.currentTime + 0.1;
    const play = () => {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      while (next < ctx.currentTime + 0.5) {
        const keep = bus, at = next - ctx.currentTime; bus = me.gain;
        const n = T.notes[i % T.notes.length]; if (n >= 0) pluck(SA * N[n], at, 0.17);
        if (T.beat.includes(i % 8)) drum(at, i % 8 !== 0);
        if (i % 16 === 0) { tone(SA / 2, at, T.gap * 15, 0.05, "sawtooth"); tone(SA * 0.75, at, T.gap * 15, 0.03, "sawtooth"); }
        bus = keep; i++; next += T.gap;
      }
    };
    play(); me.timer = setInterval(play, 200);
  }
  root.Sound = {
    unlock: ready,
    fx(name) { if (cfg.muted || !cfg.sfx) return; try { if (ready()) FX[name](); } catch (e) { /* sound is optional */ } },
    music(name) { try { music(name); } catch (e) { /* sound is optional */ } },
    set(o) { cfg.muted = !!o.muted; cfg.sfx = !!o.sfx; if (bus) bus.gain.setTargetAtTime(cfg.muted ? 0 : 0.8, ctx.currentTime, 0.02); },
    playing: () => (loop ? loop.name : null)
  };
})(window);
