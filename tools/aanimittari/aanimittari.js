/* Äänimittari — a traffic light that follows the room's noise. Completely calm: no sounds, no blinking, no rewards.
 * It listens whenever it is open. Two views: light, and tune (the teacher's settings). */
window.Aanimittari = (() => {
  const $ = id => document.getElementById(id);
  const root = $('aanimittari'), scale = $('scale');
  const LAMP_Y = [850, 520, 190];              // green, yellow, red
  const COLOURS = ['green', 'yellow', 'coral'];
  const LOWEST = -75, HIGHEST = -10;           // the ends of the scale, in relative decibels
  const EDGE_GAP = 6;                          // no colour can be squeezed out
  const STEP_BACK = 3, STAY_MS = 1500;         // going back down needs a clear drop, and no lamp just flashes by
  const SCALE_TOP = 22, SCALE_H = 996;

  let view = 'light', isOpen = false, frameId = 0, wake = null;
  let limits = [UI.store.number('meter:low', -48, LOWEST, HIGHEST), UI.store.number('meter:high', -32, LOWEST, HIGHEST)];
  if (limits[1] - limits[0] < EDGE_GAP) limits = [-48, -32];
  let seconds = UI.store.number('meter:seconds', 2, 1, 10);
  let boost = UI.store.number('meter:boost', 0, -24, 24);
  let lamp = -1, lampAt = 0, seen = null;

  $('lamps').innerHTML = LAMP_Y.map((y, i) => `<circle cx="190" cy="${y}" r="146" fill="var(--ink-deep)"/>
    <circle class="lamp" cx="190" cy="${y}" r="146" fill="var(--cutout-${COLOURS[i]})"/>`).join('');
  $('zones').innerHTML = COLOURS.map(c => `<rect class="zone" x="22" width="336" fill="var(--cutout-${c})"/>`).join('');
  const lamps = [...root.querySelectorAll('.lamp')], zones = [...root.querySelectorAll('.zone')], edges = [$('edge-low'), $('edge-high')];

  const yOf = db => SCALE_TOP + (HIGHEST - UI.clamp(db, LOWEST, HIGHEST)) / (HIGHEST - LOWEST) * SCALE_H;
  function paintScale() {
    const stops = [SCALE_TOP + SCALE_H, yOf(limits[0]), yOf(limits[1]), SCALE_TOP];
    zones.forEach((zone, i) => {
      zone.setAttribute('y', stops[i + 1]);
      zone.setAttribute('height', stops[i] - stops[i + 1]);
    });
    edges.forEach((edge, i) => {
      edge.setAttribute('transform', `translate(0 ${yOf(limits[i])})`);
      edge.setAttribute('aria-valuenow', Math.round(limits[i]));
    });
    Meter.setCeiling(limits[1]);
  }
  function showLamp(next, now) {
    if (next === lamp) return;
    lamp = next;
    lampAt = now;
    lamps.forEach((el, i) => el.classList.toggle('is-lit', i === next));
  }
  const colourOf = db => (db > limits[1] ? 2 : db > limits[0] ? 1 : 0);

  /* Up as soon as the average is over the limit, down only after a clear drop */
  function follow(db, now) {
    if (lamp < 0) return showLamp(colourOf(db), now);
    if (now - lampAt < STAY_MS) return;
    let next = Math.max(lamp, colourOf(db));
    while (next > 0 && db < limits[next - 1] - STEP_BACK) next--;
    showLamp(next, now);
  }

  /* The screen stays on while the light is in use */
  async function keepAwake(on) {
    try {
      if (!on) {
        const old = wake;
        wake = null;
        await old?.release();
      } else if (!wake) {
        const lock = await navigator.wakeLock?.request('screen');
        if (!lock) return;
        if (!isOpen || document.hidden) { lock.release(); return; }
        wake = lock;
        lock.addEventListener('release', () => { if (wake === lock) wake = null; });
      }
    } catch { /* not supported, or refused */ }
  }

  function setView(next) {
    view = next;
    root.dataset.view = next;
    $('meter-tune').hidden = $('meter-home').hidden = next === 'tune';
    $('meter-done').hidden = next !== 'tune';
    seen = null;
  }
  function rest() {
    Meter.stop();
    keepAwake(false);
    showLamp(-1, 0);
    $('needle').setAttribute('visibility', 'hidden');
    seen = null;
  }
  async function listen() {
    rest();
    root.classList.remove('is-deaf');
    keepAwake(true);
    try { await Meter.start(listen); }
    catch { root.classList.add('is-deaf'); }   // a crossed out microphone, tap to try again
  }

  function frame(now) {
    const db = Meter.level(), live = Meter.liveLevel();
    if (db !== null) follow(db, now);
    if (view === 'tune' && live !== null) {
      seen = seen === null ? live : seen + (live - seen) * 0.12;
      $('needle').setAttribute('visibility', 'visible');
      $('needle').setAttribute('transform', `translate(0 ${yOf(seen).toFixed(1)})`);
    }
    frameId = requestAnimationFrame(frame);
  }

  /* Settings: drag the two edges between the colours */
  const yIn = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(scale.getScreenCTM().inverse()).y;
  function setLimit(i, db) {
    limits[i] = i === 0 ? UI.clamp(db, LOWEST + EDGE_GAP, limits[1] - EDGE_GAP) : UI.clamp(db, limits[0] + EDGE_GAP, HIGHEST - EDGE_GAP);
    paintScale();
  }
  const saveLimits = () => { UI.store.set('meter:low', limits[0]); UI.store.set('meter:high', limits[1]); };
  edges.forEach((edge, i) => {
    let grab = null;
    edge.addEventListener('pointerdown', e => {
      if (grab) return;
      grab = { id: e.pointerId, y: yIn(e), db: limits[i] };
      edge.setPointerCapture(e.pointerId);
    });
    edge.addEventListener('pointermove', e => {
      if (grab?.id === e.pointerId) setLimit(i, grab.db - (yIn(e) - grab.y) / SCALE_H * (HIGHEST - LOWEST));
    });
    for (const type of ['pointerup', 'pointercancel']) edge.addEventListener(type, e => {
      if (grab?.id !== e.pointerId) return;
      grab = null;
      saveLimits();
    });
    edge.addEventListener('keydown', e => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      setLimit(i, Math.round(limits[i]) + step);
      saveLimits();
    });
  });

  /* The coloured part of a slider's track ends under the middle of its knob, which is 34 px wide */
  function paintSlider(input, value) {
    input.value = value;
    const share = (value - input.min) / (input.max - input.min);
    input.style.setProperty('--at', `calc(17px + ${share} * (100% - 34px))`);
  }
  function paintOptions() {
    paintSlider($('meter-boost'), boost);
    paintSlider($('meter-seconds'), seconds);
    $('meter-boost-text').textContent = boost > 0 ? `+${boost}` : String(boost).replace('-', '\u2212');
    $('meter-seconds-text').textContent = `${seconds} s`;
    Meter.setBoost(boost);
    Meter.setSeconds(seconds);
  }
  $('meter-seconds').addEventListener('input', e => {
    seconds = Number(e.target.value);
    UI.store.set('meter:seconds', seconds);
    paintOptions();
  });
  $('meter-boost').addEventListener('input', e => {
    boost = Number(e.target.value);
    UI.store.set('meter:boost', boost);
    paintOptions();
  });
  $('meter-tune').addEventListener('click', () => { UI.shield(); setView('tune'); });
  $('meter-done').addEventListener('click', () => { UI.shield(); setView('light'); });
  $('meter-retry').addEventListener('click', listen);

  /* The iPad cuts the microphone in the background, so listening ends there and starts again on return */
  document.addEventListener('visibilitychange', () => {
    if (!isOpen) return;
    if (document.hidden) rest(); else listen();
  });

  paintScale();
  paintOptions();

  return {
    open() {
      isOpen = true;
      setView('light');
      listen();
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(frame);
    },
    close() {
      isOpen = false;
      cancelAnimationFrame(frameId);
      rest();
    }
  };
})();
