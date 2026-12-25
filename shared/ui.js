/* Eskarityökalut — small helpers shared by every tool: storage, touch hygiene, hold buttons, app updates */
window.UI = (() => {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');

  /* Every key carries this prefix, because Eskaripelit shares the same web address and storage */
  const PREFIX = 'eskarityokalut:v1:';
  const store = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
    },
    remove(key) {
      try { localStorage.removeItem(PREFIX + key); } catch { /* blocked */ }
    },
    number(key, fallback, min, max) {
      const v = store.get(key);
      return Number.isFinite(v) ? clamp(Math.round(v), min, max) : fallback;
    }
  };

  /* No pinch zoom, no long-press menu */
  for (const type of ['gesturestart', 'gesturechange', 'contextmenu']) {
    document.addEventListener(type, e => e.preventDefault(), { passive: false });
  }

  /* Ghost-click shield: when the screen changes under a finger, a quick second tap must not hit
     whatever button has just appeared in the same place. */
  const SHIELD_MS = 350;
  let shieldUntil = 0;
  const shield = () => { shieldUntil = performance.now() + SHIELD_MS; };
  for (const type of ['pointerdown', 'click']) {
    addEventListener(type, e => {
      if (e.isTrusted && performance.now() < shieldUntil && !(type === 'click' && e.detail === 0)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, { capture: true });
  }

  /* Hold to confirm. Only the finger that started the hold can end it, so a resting palm changes nothing.
     The owner calls hold.step(now) on every frame. */
  const HOLD_SLOP = 12;
  let active = null;
  const hold = {
    add(button, ms, done, onProgress = () => {}) {
      const fill = button.querySelector('.fill');
      const begin = pointer => { active = { button, fill, ms, done, onProgress, pointer, at: performance.now() }; };
      button.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (!active) begin(e.pointerId);
      });
      button.addEventListener('keydown', e => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !active) {
          e.preventDefault();
          begin('key');
        }
      });
      button.addEventListener('blur', () => { if (active?.button === button && active.pointer === 'key') hold.cancel(); });
      fill.addEventListener('transitionend', () => fill.classList.remove('is-relaxing'));
    },
    step(now) {
      if (!active) return;
      const share = clamp((now - active.at) / active.ms, 0, 1);
      active.fill.classList.remove('is-relaxing');
      active.fill.style.clipPath = `inset(0 ${100 - share * 100}% 0 0)`;
      active.onProgress(share);
      if (share >= 1) {
        const { done } = active;
        hold.cancel();
        done();
      }
    },
    cancel() {
      if (!active) return;
      active.fill.classList.add('is-relaxing');
      active.fill.style.clipPath = '';
      active = null;
    },
    isActive: button => active?.button === button
  };
  addEventListener('pointermove', e => {
    if (!active || active.pointer !== e.pointerId) return;
    const b = active.button.getBoundingClientRect();
    if (e.clientX < b.left - HOLD_SLOP || e.clientX > b.right + HOLD_SLOP
      || e.clientY < b.top - HOLD_SLOP || e.clientY > b.bottom + HOLD_SLOP) hold.cancel();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, e => { if (active?.pointer === e.pointerId) hold.cancel(); });
  }
  addEventListener('keyup', () => { if (active?.pointer === 'key') hold.cancel(); });
  addEventListener('blur', hold.cancel);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hold.cancel(); });

  /* App updates: a new version is taken into use only while the hub is on screen and nobody is touching it,
     so the page can never reload in the middle of a timer. */
  const QUIET_MS = 8000;
  const UPDATE_CHECK_MS = 60 * 60 * 1000;
  function registerServiceWorker(isResting) {
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
    let waiting = null, reloadDue = false, registration = null;
    let hadController = Boolean(navigator.serviceWorker.controller);
    let touchedAt = performance.now(), checkedAt = Date.now();

    addEventListener('pointerdown', () => { touchedAt = performance.now(); }, { capture: true });
    setInterval(() => {
      if ((!waiting && !reloadDue) || !isResting() || performance.now() - touchedAt < QUIET_MS) return;
      if (reloadDue) {
        reloadDue = false;
        location.reload();
      } else {
        waiting.postMessage({ type: 'SKIP_WAITING' });
        waiting = null;
      }
    }, 2000);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) reloadDue = true;
      hadController = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !registration || Date.now() - checkedAt < UPDATE_CHECK_MS) return;
      checkedAt = Date.now();
      registration.update().catch(() => {});
    });
    navigator.serviceWorker.register('./sw.js').then(reg => {
      registration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) waiting = reg.waiting;
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) waiting = worker;
        });
      });
    }).catch(() => {});
    navigator.storage?.persist?.().catch(() => {});
  }

  return { clamp, store, shield, hold, registerServiceWorker, isCalm: () => calmQuery.matches };
})();
