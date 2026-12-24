/* Arpoja — joins the wheel and the settings card: which one is showing, the control buttons and the frame loop */
window.Arpoja = (() => {
  const $ = id => document.getElementById(id);
  const root = $('arpoja');
  const wheel = window.ArpojaWheel({ onEmpty: () => setView('settings') });
  const settings = window.ArpojaSettings();
  let view = 'wheel', isOpen = false, frameId = 0, last = 0;

  function setView(next) {
    if (next !== view) UI.shield();
    if (view === 'settings') settings.close();
    view = next;
    root.dataset.view = next;
    const inSettings = next === 'settings';
    for (const id of ['restart', 'settings', 'mute', 'home']) $(`arpoja-${id}`).hidden = inSettings;
    $('arpoja-done').hidden = !inSettings;
    if (inSettings) { wheel.close(); settings.open(); } else wheel.open();
  }
  const showMuted = () => $('arpoja-mute').setAttribute('aria-pressed', Sound.isMuted());

  $('arpoja-settings').addEventListener('click', () => setView('settings'));
  $('arpoja-done').addEventListener('click', () => setView('wheel'));
  $('arpoja-mute').addEventListener('click', () => { Sound.setMuted(!Sound.isMuted()); showMuted(); });
  UI.hold.add($('arpoja-restart'), 600, wheel.restart);

  function frame(now) {
    const dt = UI.clamp((now - last) / 1000, 0, 0.033);
    last = now;
    UI.hold.step(now);
    if (view === 'wheel') wheel.frame(now, dt);
    frameId = requestAnimationFrame(frame);
  }
  /* Label sizes are measured, so they are measured again once the font has arrived */
  document.fonts?.ready.then(() => { if (isOpen && view === 'wheel') wheel.open(); });

  return {
    open() {
      isOpen = true;
      showMuted();
      setView('wheel');
      last = performance.now();
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(frame);
    },
    close() {
      isOpen = false;
      cancelAnimationFrame(frameId);
      UI.hold.cancel();
      if (view === 'settings') settings.close();
      wheel.close();
    }
  };
})();
