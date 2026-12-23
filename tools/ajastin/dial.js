/* Ajastin, mode A — the square dial. Always 60 minutes, set by dragging.
 * The disc turns at half the speed of the finger, so single minutes are easy to hit. */
window.AjastinDial = ({ setPhase, phase }) => {
  const $ = id => document.getElementById(id);
  const dial = $('dial'), wedge = $('dial-wedge'), hand = $('dial-hand');
  const MIN = 60000, CENTRE = 500, RADIUS = 308, GEAR = 0.5;
  const HUB_R = 45, FACE_R = 470;            // a drag starts between these
  const EDGE_REACH = 62, EDGE_MAX_R = 360;   // while running, how near the moving edge a finger must be

  let picked = UI.store.number('dial:minutes', 5, 1, 60);
  let minutes = picked;   // the time on the dial
  let seen = 0;           // what is drawn: glides towards `minutes`
  let drawn = null;
  let grab = null;

  $('dial-ticks').innerHTML = Array.from({ length: 60 }, (_, i) => {
    const major = i % 5 === 0, a = i * Math.PI / 30;
    const tick = `<line x1="500" x2="500" y1="${major ? 166 : 174}" y2="${major ? 206 : 196}" stroke-width="${major ? 9 : 4.5}" transform="rotate(${-i * 6} 500 500)"/>`;
    return major ? `${tick}<text x="${(500 - Math.sin(a) * 404).toFixed(1)}" y="${(528 - Math.cos(a) * 400).toFixed(1)}" stroke="none">${i}</text>` : tick;
  }).join('');

  function paint(m) {
    if (m === drawn) return;
    drawn = m;
    const a = m * Math.PI / 30;
    const x = (CENTRE - Math.sin(a) * RADIUS).toFixed(2), y = (CENTRE - Math.cos(a) * RADIUS).toFixed(2);
    wedge.setAttribute('d', m <= 0 ? ''
      : m >= 59.999 ? 'M500 192A308 308 0 1 0 500 808A308 308 0 1 0 500 192Z'
      : `M500 500V192A308 308 0 ${m > 30 ? 1 : 0} 0 ${x} ${y}Z`);
    hand.setAttribute('transform', `rotate(${-m * 6} 500 500)`);
    const now = String(Math.ceil(m - 0.001));
    if (dial.getAttribute('aria-valuenow') !== now) dial.setAttribute('aria-valuenow', now);
  }

  function polar(e) {
    const b = dial.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width * 1000 - CENTRE, y = (e.clientY - b.top) / b.height * 1000 - CENTRE;
    return { minute: (Math.atan2(-x, -y) * 30 / Math.PI + 60) % 60, r: Math.hypot(x, y) };
  }
  const turn = (to, from) => (to - from + 90) % 60 - 30;   // shortest way round, in minutes

  const pick = () => { picked = minutes; UI.store.set('dial:minutes', picked); };
  const run = () => { RunningTimer.start('dial', minutes * MIN); setPhase('run'); };
  function reset() {
    grab = null;
    minutes = picked;
    setPhase('set');
  }

  dial.addEventListener('pointerdown', e => {
    const p = polar(e);
    if (grab || p.r < HUB_R || p.r > FACE_R || phase() === 'empty') return;
    /* While it runs only the hand and the moving edge can be grabbed, so a stray touch changes nothing */
    if (phase() === 'run' && (p.r > EDGE_MAX_R || Math.abs(turn(p.minute, minutes)) * p.r * Math.PI / 30 > EDGE_REACH)) return;
    grab = { id: e.pointerId, last: p.minute, raw: minutes, moved: false };
    dial.setPointerCapture(e.pointerId);
  });
  dial.addEventListener('pointermove', e => {
    if (grab?.id !== e.pointerId) return;
    const p = polar(e);
    if (p.r < HUB_R) return;
    grab.raw = UI.clamp(grab.raw + turn(p.minute, grab.last) * GEAR, 1, 60);
    grab.last = p.minute;
    const m = Math.round(grab.raw);
    if (m !== Math.round(minutes)) {
      Sound.tick();
      grab.moved = true;
      minutes = m;
    }
  });
  const letGo = e => {
    if (grab?.id !== e.pointerId) return;
    const { moved } = grab;
    grab = null;
    if (!moved) return;
    if (phase() === 'run') run(); else pick();
  };
  dial.addEventListener('pointerup', letGo);
  dial.addEventListener('pointercancel', letGo);
  dial.addEventListener('keydown', e => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!step || phase() === 'empty') return;
    e.preventDefault();
    minutes = UI.clamp(Math.round(minutes) + step, 1, 60);
    if (phase() === 'run') run(); else pick();
  });
  $('dial-start').addEventListener('click', () => { Sound.start(); run(); });
  $('dial-again').addEventListener('click', reset);

  return {
    reset,
    resume() {
      grab = null;
      minutes = seen = Math.max(0, RunningTimer.left() / MIN);
      setPhase('run');
    },
    phaseChanged(p) {
      $('dial-start').hidden = p !== 'set';
      $('dial-again').hidden = p !== 'empty';
    },
    frame(now, dt, finish) {
      if (phase() === 'run' && !grab) {
        minutes = Math.max(0, RunningTimer.left() / MIN);
        if (minutes <= 0) finish(Sound.timeUp);
      }
      seen = UI.isCalm() || Math.abs(minutes - seen) < 0.02 ? minutes : seen + (minutes - seen) * (1 - Math.exp(-dt * 14));
      paint(seen);
    }
  };
};
