/* Äänimittari — listens to the room and gives one calm number. Only the momentary level is read: nothing is recorded or kept.
 * - The number is the average of the decibel values of the last few seconds. Averaging decibels rather than power
 *   means that a dropped pencil or a cough hardly moves it.
 * - Short screams are left out completely. When the room suddenly goes over the ceiling (the red limit), those samples wait
 *   to one side. If it is quiet again soon, they are thrown away. If the noise goes on, the whole room is loud and they count. */
window.Meter = (() => {
  const SAMPLE_MS = 50, WARM_UP = 10;
  const RUMBLE_HZ = 150;             // ventilation and footsteps below this are left out
  const BREATH = 400 / SAMPLE_MS;    // a pause this long ends a scream
  const LIVE = 1000 / SAMPLE_MS;     // the settings view shows the last second as it is, screams and all
  let ctx = null, stream = null, timer = 0, turn = 0;
  let windowSize = 40, ceiling = Infinity, boost = 0;
  let live = [], counted = [], waiting = [], quietFor = 0;

  const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* not supported */ } };
  const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  /* If the iPad wants a touch before it lets us listen, any touch will do */
  addEventListener('pointerdown', wake, { capture: true, passive: true });

  const mean = list => (list.length < WARM_UP ? null : list.reduce((a, b) => a + b, 0) / list.length);
  const keepLast = (list, n) => { if (list.length > n) list.splice(0, list.length - n); };

  /* One sample, every 50 ms */
  function push(heard) {
    const db = heard + boost;
    live.push(db);
    keepLast(live, LIVE);
    const loud = db > ceiling, before = mean(counted);
    if (waiting.length || (loud && before !== null && before < ceiling)) {
      waiting.push(db);
      quietFor = loud ? 0 : quietFor + 1;
      if (quietFor >= BREATH) waiting = [];
      else if (waiting.length > windowSize + 1000 / SAMPLE_MS) {
        counted.push(...waiting);
        waiting = [];
      }
    } else counted.push(db);
    keepLast(counted, windowSize);
  }

  function stop() {
    turn++;
    clearInterval(timer);
    stream?.getTracks().forEach(track => track.stop());
    ctx?.close().catch(() => {});
    stream = ctx = null;
    live = [];
    counted = [];
    waiting = [];
    session('playback');
  }

  /* Rejects if the microphone cannot be used. onEnd: the iPad took the microphone away. */
  async function start(onEnd) {
    stop();
    const mine = turn;
    session('play-and-record');
    ctx = new (window.AudioContext || window.webkitAudioContext)();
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
    stream.getAudioTracks()[0].addEventListener('ended', () => { if (mine === turn) onEnd(); });
    const analyser = ctx.createAnalyser(), high = ctx.createBiquadFilter();
    analyser.fftSize = 2048;
    high.type = 'highpass';
    high.frequency.value = RUMBLE_HZ;
    ctx.createMediaStreamSource(stream).connect(high).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    timer = setInterval(() => {
      if (ctx.state !== 'running') { wake(); return; }
      analyser.getFloatTimeDomainData(data);
      let power = 0;
      for (const v of data) power += v * v;
      push(10 * Math.log10(power / data.length + 1e-9));
    }, SAMPLE_MS);
  }

  return {
    start, stop, push,
    setSeconds(s) { windowSize = Math.round(s * 1000 / SAMPLE_MS); keepLast(counted, windowSize); },
    /* Sensitivity: decibels added to everything that is heard */
    setBoost(db) { boost = db; },
    setCeiling(db) { ceiling = db; },
    /* Relative decibels, or null until there is enough to go on */
    level: () => mean(counted),
    liveLevel: () => mean(live)
  };
})();
