/* Äänimittari — listens to the room and gives one calm number. Only the momentary level is read: nothing is recorded or kept.
 * - The number is the average of the decibel values of the last few seconds. Averaging decibels rather than power
 *   means that a dropped pencil or a cough hardly moves it.
 * - Short screams are left out. A sample over the ceiling (the red limit) counts only while the room as a whole is loud:
 *   when the noise has gone on without a real pause, or has filled most of the last seconds. Everything quieter always counts,
 *   so the number never stands still.
 * - If the microphone goes silent or stops, it is opened again. */
window.Meter = (() => {
  const SAMPLE_MS = 50, WARM_UP = 10;
  const RUMBLE_HZ = 150;             // ventilation and footsteps below this are left out
  const BREATH = 400 / SAMPLE_MS;    // a pause this long ends a scream
  const LIVE = 1000 / SAMPLE_MS;     // the settings view shows the last second as it is, screams and all
  const LOUD_SHARE = 0.6, CALM_SHARE = 0.3;
  const DEAD_MS = 1500, RETRY_MS = 4000, RETRY_MAX_MS = 30000;
  let ctx = null, stream = null, nodes = null, timer = 0, turn = 0;
  let windowSize = 40, ceiling = Infinity, boost = 0;
  let recent = [], counted = [], unbroken = 0, quietFor = 0, roomIsLoud = false;

  const setSession = type => { try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch { /* not supported */ } };
  const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  /* If the iPad wants a touch before it lets us listen, any touch will do */
  addEventListener('pointerdown', wake, { capture: true, passive: true });

  const mean = list => (list.length < WARM_UP ? null : list.reduce((a, b) => a + b, 0) / list.length);
  const keepLast = (list, n) => { if (list.length > n) list.splice(0, list.length - n); };
  const MAX_PATIENCE_BASE = 3000 / SAMPLE_MS;   // cap scream confirmation so long averaging windows stay responsive
  const patience = () => Math.min(windowSize, MAX_PATIENCE_BASE) + 1000 / SAMPLE_MS;   // how long noise must go on before it counts

  /* One sample, every 50 ms */
  function push(heard) {
    if (!Number.isFinite(heard)) return;
    const db = heard + boost, loud = db > ceiling, span = patience() * 2;
    recent.push(db);
    keepLast(recent, span);
    quietFor = loud ? 0 : quietFor + 1;
    unbroken = quietFor >= BREATH ? 0 : unbroken + 1;
    const share = recent.filter(v => v > ceiling).length / span;
    if (!roomIsLoud && (unbroken > patience() || share > LOUD_SHARE)) {
      roomIsLoud = true;
      counted = recent.slice(-windowSize);
    } else {
      if (roomIsLoud && share < CALM_SHARE) roomIsLoud = false;
      /* Before the whole room is confirmed loud, cap spikes at the red ceiling instead of dropping them
         so short screams cannot trigger red while normal speech peaks still count cleanly. */
      counted.push(!loud || roomIsLoud || counted.length < WARM_UP ? db : ceiling);
    }
    keepLast(counted, windowSize);
  }

  /* Lets go of the microphone but keeps the numbers */
  function release() {
    turn++;
    clearInterval(timer);
    stream?.getTracks().forEach(track => track.stop());
    ctx?.close().catch(() => {});
    stream = ctx = nodes = null;
  }
  function stop() {
    release();
    recent = [];
    counted = [];
    unbroken = quietFor = 0;
    roomIsLoud = false;
    setSession('playback');
  }

  async function open(onEnd, retryMs) {
    release();
    const mine = turn;
    setSession('play-and-record');
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.addEventListener('statechange', () => { if (mine === turn) wake(); });
    wake();
    try {
      /* The iPad must not even out the volume, or loud and quiet would look the same */
      const opened = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false } });
      if (mine !== turn) {
        opened.getTracks().forEach(track => track.stop());
        return;
      }
      stream = opened;
    } catch (err) {
      if (mine !== turn) return;
      stop();
      throw err;
    }
    const reopen = () => { if (mine === turn) open(onEnd, Math.min(retryMs * 2, RETRY_MAX_MS)).catch(onEnd); };
    stream.getAudioTracks()[0].addEventListener('ended', reopen);
    /* Every part is kept in `nodes` and led to the (silent) output: otherwise Safari may clear them away or stop feeding them */
    nodes = { source: ctx.createMediaStreamSource(stream), high: ctx.createBiquadFilter(), analyser: ctx.createAnalyser(), silence: ctx.createGain() };
    nodes.high.type = 'highpass';
    nodes.high.frequency.value = RUMBLE_HZ;
    nodes.analyser.fftSize = 2048;
    nodes.silence.gain.value = 0;
    nodes.source.connect(nodes.high).connect(nodes.analyser).connect(nodes.silence).connect(ctx.destination);
    const data = new Float32Array(nodes.analyser.fftSize), openedAt = performance.now();
    let aliveAt = openedAt, previous = 0;
    timer = setInterval(() => {
      const now = performance.now();
      if (ctx.state !== 'running') {
        /* Safari may suspend a new AudioContext after returning from background until tapped; do not reopen getUserMedia in a loop */
        wake();
        aliveAt = now;
        return;
      }
      nodes.analyser.getFloatTimeDomainData(data);
      let power = 0;
      for (const v of data) power += v * v;
      /* A real microphone never gives pure silence, or exactly the same sound twice */
      if (Number.isFinite(power) && power > 0 && power !== previous) {
        previous = power;
        aliveAt = now;
        push(10 * Math.log10(power / data.length + 1e-9));
        return;
      }
      if (now - aliveAt > DEAD_MS && now - openedAt > retryMs) reopen();
    }, SAMPLE_MS);
  }

  return {
    /* Rejects if the microphone cannot be used. onEnd: it was lost later and could not be opened again. */
    start(onEnd) { stop(); return open(onEnd, RETRY_MS); },
    stop, push,
    setSeconds(s) { windowSize = Math.round(s * 1000 / SAMPLE_MS); keepLast(counted, windowSize); },
    /* Sensitivity: decibels added to everything that is heard. What was already heard moves too, so the change shows at once. */
    setBoost(db) {
      const change = db - boost;
      boost = db;
      recent = recent.map(v => v + change);
      counted = counted.map(v => v + change);
    },
    setCeiling(db) { ceiling = db; },
    /* Relative decibels, or null until there is enough to go on */
    level: () => mean(counted),
    liveLevel: () => mean(recent.slice(-LIVE))
  };
})();
