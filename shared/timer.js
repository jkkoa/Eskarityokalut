/* Eskarityökalut — the one running timer. It belongs to the app, not to a tool.
 * Only the end time is stored and the time left is always read from the clock, so it stays right
 * after the iPad has slept or the page has been reloaded. The screen is kept awake while it runs. */
window.RunningTimer = (() => {
  const MAX_MS = 60 * 60 * 1000;
  let current = null; // { mode, end, total } in ms
  let lock = null, asking = false;

  async function keepAwake() {
    if (!current || lock || asking || document.hidden || !navigator.wakeLock) return;
    asking = true;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (current) {
        lock = got;
        got.addEventListener('release', () => { if (lock === got) lock = null; });
      } else {
        got.release();
      }
    } catch { /* low power mode, or not supported */ }
    asking = false;
  }
  function letSleep() {
    lock?.release().catch(() => {});
    lock = null;
  }
  /* The system drops the lock whenever the page is hidden */
  document.addEventListener('visibilitychange', keepAwake);

  const api = {
    start(mode, ms) {
      current = { mode, end: Date.now() + ms, total: ms };
      UI.store.set('timer', current);
      keepAwake();
    },
    clear() {
      current = null;
      UI.store.remove('timer');
      letSleep();
    },
    /* Can be negative: how long ago the time ran out. Never more than was set, even if the clock is moved back. */
    left: () => (current ? Math.min(current.end - Date.now(), current.total) : 0),
    current: () => current,
    /* After a reload. A timer that ran out long ago is forgotten. */
    restore(forgetAfterMs) {
      const t = UI.store.get('timer');
      const valid = t && (t.mode === 'dial' || t.mode === 'balloon')
        && Number.isFinite(t.end) && t.total > 0 && t.total <= MAX_MS;
      if (!valid || Date.now() - t.end > forgetAfterMs) {
        api.clear();
        return null;
      }
      current = t;
      keepAwake();
      return t;
    }
  };
  return api;
})();
