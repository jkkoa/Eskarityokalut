/* Äänimittari — a traffic light that follows the room's noise. Completely calm: no sounds, no blinking, no rewards.
 * Phases: set (resting) → run (listening) → set, and tune (the teacher sets where the colours change) */
window.Aanimittari = (() => {
  const $ = id => document.getElementById(id);
  const root = $('aanimittari'), light = $('light'), ring = $('ring'), scale = $('scale');
  const LAMP_Y = [850, 520, 190];              // green, yellow, red
  const COLOURS = ['green', 'yellow', 'coral'];
  const LOWEST = -75, HIGHEST = -10;           // the ends of the scale, in relative decibels
  const EDGE_GAP = 6;                          // no colour can be squeezed out
  const STEP_BACK = 3, STAY_MS = 1500;         // going back down needs a clear drop, and no lamp just flashes by
  const SCALE_TOP = 22, SCALE_H = 996;

  let phase = 'set', frameId = 0, wake = null;
  let target = UI.store.number('meter:target', 0, 0, 1);
  let limits = [UI.store.number('meter:low', -48, LOWEST, HIGHEST), UI.store.number('meter:high', -32, LOWEST, HIGHEST)];
  if (limits[1] - limits[0] < EDGE_GAP) limits = [-48, -32];
  let lamp = -1, lampAt = 0, seen = null;

  /* Drawing. The bubble says the same thing as the colour and the place: whisper, talk, shout. */
  const spikes = Array.from({ length: 24 }, (_, i) => {
    const a = i * Math.PI / 12, far = i % 2 === 0;
    return `${(Math.cos(a) * (far ? 92 : 64)).toFixed(1)} ${(Math.sin(a) * (far ? 74 : 48) - 6).toFixed(1)}`;
  }).join('L');
  const BUBBLES = [
    '<ellipse cy="-4" rx="36" ry="27"/><path d="M-20 12L-26 38L2 20Z"/>',
    '<ellipse cy="-8" rx="66" ry="48"/><path d="M-38 24L-46 66L4 36Z"/>',
    `<path d="M${spikes}Z"/><path d="M-48 30L-62 88L-8 44Z"/>`
  ];
  $('lamps').innerHTML = LAMP_Y.map((y, i) => `<g transform="translate(190 ${y})">
    <circle r="142" fill="var(--ink-deep)"/><g class="bubble is-off">${BUBBLES[i]}</g>
    <g class="lamp" data-lamp="${i}"><circle r="142" fill="var(--cutout-${COLOURS[i]})"/><g class="bubble">${BUBBLES[i]}</g></g>
  </g>`).join('');
  $('zones').innerHTML = COLOURS.map((c, i) => `<g class="zone" data-zone="${i}"><rect x="22" width="336" fill="var(--cutout-${c})"/><g class="bubble">${BUBBLES[i]}</g></g>`).join('');
  const lamps = [...root.querySelectorAll('.lamp')], zones = [...root.querySelectorAll('.zone')], edges = [$('edge-low'), $('edge-high')];

  function paintRing(y = LAMP_Y[target]) {
    ring.style.transform = `translate(190px, ${y}px)`;
    light.setAttribute('aria-valuenow', target);
    light.setAttribute('aria-valuetext', ['Vihreä', 'Keltainen'][target]);
  }
  const yOf = db => SCALE_TOP + (HIGHEST - UI.clamp(db, LOWEST, HIGHEST)) / (HIGHEST - LOWEST) * SCALE_H;
  function paintScale() {
    const stops = [SCALE_TOP + SCALE_H, yOf(limits[0]), yOf(limits[1]), SCALE_TOP];
    zones.forEach((zone, i) => {
      const top = stops[i + 1], height = stops[i] - top;
      zone.firstElementChild.setAttribute('y', top);
      zone.firstElementChild.setAttribute('height', height);
      zone.lastElementChild.setAttribute('transform', `translate(190 ${top + height / 2}) scale(${UI.clamp((height - 40) / 170, 0, 1)})`);
    });
    edges.forEach((edge, i) => {
      edge.setAttribute('transform', `translate(0 ${yOf(limits[i])})`);
      edge.setAttribute('aria-valuenow', Math.round(limits[i]));
    });
  }
  function showLamp(next) {
    lamp = next;
    lamps.forEach((el, i) => el.classList.toggle('is-lit', i === next));
    zones.forEach((el, i) => el.classList.toggle('is-lit', i === next));
  }

  /* Up as soon as the two-second average is over the limit, down only after a clear drop */
  function follow(db, now) {
    if (lamp < 0) {
      showLamp(db > limits[1] ? 2 : db > limits[0] ? 1 : 0);
      lampAt = now;
      return;
    }
    if (now - lampAt < STAY_MS && phase !== 'tune') return;
    const margin = phase === 'tune' ? 0 : STEP_BACK;
    let next = lamp;
    while (next < 2 && db > limits[next]) next++;
    while (next > 0 && db < limits[next - 1] - margin) next--;
    if (next !== lamp) {
      showLamp(next);
      lampAt = now;
    }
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
        if (phase === 'set') lock?.release(); else wake = lock;
      }
    } catch { /* not supported, or refused */ }
  }

  function setPhase(next) {
    UI.shield();
    phase = next;
    root.dataset.phase = next;
    $('meter-start').hidden = $('meter-tune').hidden = $('meter-home').hidden = next !== 'set';
    $('meter-stop').hidden = next !== 'run';
    $('meter-done').hidden = next !== 'tune';
    showLamp(-1);
    seen = null;
    $('needle').setAttribute('visibility', 'hidden');
    keepAwake(next !== 'set');
  }
  function rest() {
    Meter.stop();
    setPhase('set');
  }
  async function listen(next) {
    try {
      if (!await Meter.start(rest)) return;
      root.classList.remove('is-deaf');
      setPhase(next);
    } catch {
      root.classList.add('is-deaf');   // the start button shows a crossed out microphone
    }
  }

  function frame(now) {
    UI.hold.step(now);
    const db = phase === 'set' ? null : Meter.level();
    if (db !== null) {
      follow(db, now);
      if (phase === 'tune') {
        seen = seen === null ? db : seen + (db - seen) * 0.12;
        $('needle').setAttribute('visibility', 'visible');
        $('needle').setAttribute('transform', `translate(0 ${yOf(seen).toFixed(1)})`);
      }
    }
    frameId = requestAnimationFrame(frame);
  }

  /* The goal: a ring in the goal's colour that is dragged to green or yellow. Tapping the other lamp moves it too. Red is never a goal. */
  const yIn = (svg, e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return p.y;
  };
  const nearest = y => (y > (LAMP_Y[0] + LAMP_Y[1]) / 2 ? 0 : 1);
  function setTarget(next) {
    target = next;
    UI.store.set('meter:target', target);
    paintRing();
  }
  let drag = null;
  light.addEventListener('pointerdown', e => {
    if (drag) return;
    const y = yIn(light, e);
    drag = { id: e.pointerId, from: y, y, onRing: Math.abs(y - LAMP_Y[target]) < 165, moved: false };
    light.setPointerCapture(e.pointerId);
  });
  light.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    drag.y = yIn(light, e);
    if (Math.abs(drag.y - drag.from) > 14) drag.moved = true;
    if (!drag.moved || !drag.onRing) return;
    ring.classList.add('is-dragged');
    paintRing(UI.clamp(LAMP_Y[target] + drag.y - drag.from, LAMP_Y[1], LAMP_Y[0]));
  });
  const letGo = e => {
    if (drag?.id !== e.pointerId) return;
    const { onRing, moved, y, from } = drag;
    drag = null;
    ring.classList.remove('is-dragged');
    if (e.type === 'pointercancel') paintRing();
    else if (onRing && moved) setTarget(nearest(LAMP_Y[target] + y - from));
    else if (!moved && y > (LAMP_Y[1] + LAMP_Y[2]) / 2) setTarget(nearest(y));
  };
  light.addEventListener('pointerup', letGo);
  light.addEventListener('pointercancel', letGo);
  light.addEventListener('keydown', e => {
    const next = { ArrowUp: 1, ArrowRight: 1, ArrowDown: 0, ArrowLeft: 0 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setTarget(next);
  });

  /* Settings: drag the two edges between the colours */
  function setLimit(i, db) {
    limits[i] = i === 0 ? UI.clamp(db, LOWEST + EDGE_GAP, limits[1] - EDGE_GAP) : UI.clamp(db, limits[0] + EDGE_GAP, HIGHEST - EDGE_GAP);
    paintScale();
  }
  const saveLimits = () => { UI.store.set('meter:low', limits[0]); UI.store.set('meter:high', limits[1]); };
  edges.forEach((edge, i) => {
    let grab = null;
    edge.addEventListener('pointerdown', e => {
      if (grab) return;
      grab = { id: e.pointerId, y: yIn(scale, e), db: limits[i] };
      edge.setPointerCapture(e.pointerId);
    });
    edge.addEventListener('pointermove', e => {
      if (grab?.id === e.pointerId) setLimit(i, grab.db - (yIn(scale, e) - grab.y) / SCALE_H * (HIGHEST - LOWEST));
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

  $('meter-start').addEventListener('click', () => listen('run'));
  $('meter-tune').addEventListener('click', () => listen('tune'));
  $('meter-done').addEventListener('click', rest);
  UI.hold.add($('meter-stop'), 600, () => { if (phase === 'run') rest(); });
  /* The iPad cuts the microphone in the background, so listening ends there and needs a new tap */
  document.addEventListener('visibilitychange', () => { if (document.hidden && phase !== 'set') rest(); });

  paintRing();
  paintScale();

  return {
    open() {
      setPhase('set');
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(frame);
    },
    close() {
      cancelAnimationFrame(frameId);
      UI.hold.cancel();
      rest();
    }
  };
})();
