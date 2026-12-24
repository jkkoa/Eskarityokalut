/* Arpoja — joins the wheel and the groups: which one is showing, the shared control buttons and the frame loop */
window.Arpoja = (() => {
  const $ = id => document.getElementById(id);
  const root = $('arpoja');
  let mode = UI.store.get('arpoja:mode') === 'groups' ? 'groups' : 'wheel';
  let frameId = 0, last = 0;

  const modes = { wheel: window.ArpojaWheel(), groups: window.ArpojaGroups() };
  const settings = window.ArpojaSettings(() => { UI.shield(); modes[mode].open(); });
  const openSettings = id => { modes[mode].close(); settings.open(id); };
  modes.wheel.onEmpty = () => openSettings();
  modes.groups.onEmpty = () => openSettings('names');

  function setMode(next) {
    mode = next;
    root.dataset.mode = next;
    $('arpoja-mode').setAttribute('aria-label', next === 'wheel' ? 'Vaihda ryhmiin' : 'Vaihda pyörään');
    UI.store.set('arpoja:mode', next);
  }
  const showMuted = () => $('arpoja-mute').setAttribute('aria-pressed', Sound.isMuted());

  $('arpoja-mode').addEventListener('click', () => {
    UI.shield();
    modes[mode].close();
    setMode(mode === 'wheel' ? 'groups' : 'wheel');
    modes[mode].open();
  });
  $('arpoja-settings').addEventListener('click', () => openSettings());
  $('arpoja-mute').addEventListener('click', () => { Sound.setMuted(!Sound.isMuted()); showMuted(); });

  function frame(now) {
    const dt = UI.clamp((now - last) / 1000, 0, 0.033);
    last = now;
    UI.hold.step(now);
    modes[mode].frame(now, dt);
    frameId = requestAnimationFrame(frame);
  }
  /* Label sizes are measured, so they are measured again once the font has arrived */
  let isOpen = false;
  document.fonts?.ready.then(() => { if (isOpen) modes[mode].open(); });

  return {
    open() {
      isOpen = true;
      showMuted();
      setMode(mode);
      modes[mode].open();
      last = performance.now();
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(frame);
    },
    close() {
      isOpen = false;
      cancelAnimationFrame(frameId);
      UI.hold.cancel();
      settings.close();
      modes[mode].close();
    }
  };
})();
