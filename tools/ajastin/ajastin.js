/* Ajastin — joins the two modes: which one is showing, the shared control buttons and the frame loop.
 * Phases: set (choosing) → run → won (balloon only) or empty (time ran out) → set */
window.Ajastin = (() => {
  const $ = id => document.getElementById(id);
  const root = $('ajastin');
  const LATE_MS = 60000;   // if the iPad wakes up later than this after the end, no sound any more
  let phase = 'set', mode = UI.store.get('mode') === 'balloon' ? 'balloon' : 'dial';
  let frameId = 0, last = 0;

  const host = { phase: () => phase, setPhase };
  const modes = { dial: window.AjastinDial(host), balloon: window.AjastinBalloon(host) };

  function setPhase(next) {
    if (next !== phase) UI.shield();
    phase = next;
    root.dataset.phase = next;
    $('stop').hidden = next !== 'run';
    $('home').hidden = $('mode').hidden = next === 'run';
    modes?.[mode].phaseChanged(next);
  }

  function setMode(next) {
    mode = next;
    root.dataset.mode = next;
    $('mode').setAttribute('aria-label', next === 'balloon' ? 'Vaihda kiekkoon' : 'Vaihda palloon');
    UI.store.set('mode', next);
  }

  function stop() {
    RunningTimer.clear();
    modes[mode].reset();
  }

  /* Time ran out */
  function finish(sound) {
    const late = -RunningTimer.left();
    UI.hold.cancel();
    RunningTimer.clear();
    setPhase('empty');
    if (late < LATE_MS) sound();
  }

  function frame(now) {
    const dt = UI.clamp((now - last) / 1000, 0, 0.033);
    last = now;
    UI.hold.step(now);
    modes[mode].frame(now, dt, finish);
    frameId = requestAnimationFrame(frame);
  }

  function showMuted() {
    $('mute').setAttribute('aria-pressed', Sound.isMuted());
  }
  $('mute').addEventListener('click', () => { Sound.setMuted(!Sound.isMuted()); showMuted(); });
  $('mode').addEventListener('click', () => {
    UI.shield();
    modes[mode].reset();   // clears confetti before leaving
    setMode(mode === 'balloon' ? 'dial' : 'balloon');
    modes[mode].reset();
  });
  UI.hold.add($('stop'), 600, () => { if (phase === 'run') stop(); });
  showMuted();

  return {
    open() {
      showMuted();
      const running = RunningTimer.current();
      setMode(running ? running.mode : mode);
      if (running) modes[mode].resume(); else modes[mode].reset();
      last = performance.now();
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(frame);
    },
    close() {
      cancelAnimationFrame(frameId);
      UI.hold.cancel();
      modes[mode].reset();
    }
  };
})();
