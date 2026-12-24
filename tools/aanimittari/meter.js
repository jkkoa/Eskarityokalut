/* Äänimittari — listens to the room and gives one calm number. Only the momentary level is read: nothing is recorded or kept.
 * The number is the average of the decibel values of the last two seconds. Averaging decibels rather than power
 * means that a dropped pencil or a cough hardly moves it, while steady loud talk does within about two seconds. */
window.Meter = (() => {
  const SAMPLE_MS = 50, WINDOW = 40, WARM_UP = 10;
  const RUMBLE_HZ = 150;   // ventilation and footsteps below this are left out
  let ctx = null, stream = null, timer = 0, turn = 0;
  let samples = [];

  const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* not supported */ } };

  function stop() {
    turn++;
    clearInterval(timer);
    stream?.getTracks().forEach(track => track.stop());
    ctx?.close().catch(() => {});
    stream = ctx = null;
    samples = [];
    session('playback');
  }

  /* Must be called from a tap. Rejects if the microphone cannot be used. onEnd: the iPad took the microphone away. */
  async function start(onEnd) {
    stop();
    const mine = turn;
    session('play-and-record');
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume().catch(() => {});
    try {
      /* The iPad must not even out the volume, or loud and quiet would look the same */
      const opened = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false } });
      if (mine !== turn) {
        opened.getTracks().forEach(track => track.stop());
        return false;
      }
      stream = opened;
    } catch (err) {
      if (mine !== turn) return false;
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
      if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; }
      analyser.getFloatTimeDomainData(data);
      let power = 0;
      for (const v of data) power += v * v;
      samples.push(10 * Math.log10(power / data.length + 1e-9));
      if (samples.length > WINDOW) samples.shift();
    }, SAMPLE_MS);
    return true;
  }

  /* Relative decibels, or null until there is enough to go on */
  const level = () => (samples.length < WARM_UP ? null : samples.reduce((a, b) => a + b, 0) / samples.length);

  return { start, stop, level };
})();
