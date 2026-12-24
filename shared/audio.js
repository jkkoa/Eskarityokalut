/* Eskarityökalut — synthesised sounds: soft marimba notes and one round pop. No audio files.
 * The unlocking and recovery follow Eskaripelit's audio.js: iPadOS starts audio only from a tap, and can leave it
 * suspended after the app has been in the background. */
window.Sound = (() => {
  let ctx = null, out = null, noise = null;
  let muted = UI.store.get('muted', false) === true;

  /* Without this an iPad in silent mode mutes the timer */
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }

  function create() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 1;
    out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  /* 'suspended' after a page load, 'interrupted' in Safari after a call or another app's sound */
  function resume() {
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function unlock() {
    try {
      if (!ctx) create();
      resume();
    } catch { /* no audio on this device: the timer still works */ }
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });

  function play(source, delay, length, volume, filter) {
    const gain = ctx.createGain(), at = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    (filter ? source.connect(filter) : source).connect(gain);
    gain.connect(out);
    source.start(at);
    source.stop(at + length + 0.02);
  }
  function tone(from, to, delay, length, volume) {
    const osc = ctx.createOscillator(), at = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    play(osc, delay, length, volume);
  }

  function note(freq, delay = 0, volume = 0.16) {
    if (!ctx || muted) return;
    resume();
    tone(freq, freq, delay, 0.6, volume);
    tone(freq * 4, freq * 4, delay, 0.12, volume * 0.25);
  }
  function knock(delay, volume) {
    if (!ctx || muted) return;
    resume();
    tone(1150, 620, delay, 0.045, volume);
  }
  function pop(volume) {
    if (!ctx || muted) return;
    resume();
    const source = ctx.createBufferSource(), low = ctx.createBiquadFilter();
    source.buffer = noise;
    low.type = 'lowpass';
    low.frequency.value = 1800;
    play(source, 0, 0.22, volume, low);
    tone(210, 48, 0, 0.32, volume);
  }

  function setMuted(value) {
    muted = value;
    UI.store.set('muted', muted);
    if (out) out.gain.value = muted ? 0 : 1;
  }

  return {
    pop,
    tick: () => note(784, 0, 0.03),
    start: () => note(523, 0, 0.1),
    timeUp: () => [523, 659, 784].forEach((f, i) => note(f, i * 0.28)),
    success: () => [523, 659, 784, 1047].forEach((f, i) => note(f, 0.16 + i * 0.1)),
    limp: () => { note(330, 0, 0.1); note(262, 0.22, 0.1); },
    /* Arpoja: a wooden click per wedge, two notes for the winner, one click per dealt name */
    wood: () => knock(0, 0.09),
    chosen: () => { note(659, 0, 0.12); note(988, 0.13, 0.12); },
    deal: (count, gap) => { for (let i = 0; i < count; i++) knock(i * gap, 0.05); },
    setMuted,
    isMuted: () => muted
  };
})();
