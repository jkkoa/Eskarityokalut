/* Arpoja, mode B — pairs and teams from the children who are here today.
 * Phases: set (dots show how the groups will be; swipe to change) → dealt (names; drag or tap two to swap) */
window.ArpojaGroups = () => {
  const $ = id => document.getElementById(id);
  const Lists = window.ArpojaLists;
  const root = $('groups');
  const TEAM_COLOURS = ['coral', 'yellow', 'green', 'petrol', 'mist'].map(c => `var(--cutout-${c})`);
  const STEP_PX = 64, GAP = 18, PAD_X = 22, PAD_Y = 10, LINE = 1.35, MOVED_PX = 10, DEAL_MS = 45;

  let teams = UI.store.number('arpoja:teams', 0, 0, 60);   // 0 = pairs
  let dealt = null;      // [[name, …], …]
  let swipe = null, held = null, chosen = null;
  const pen = document.createElement('canvas').getContext('2d');

  const today = () => new Date().toLocaleDateString('sv-SE');
  const save = () => (dealt ? UI.store.set('arpoja:groups', { date: today(), dealt }) : UI.store.remove('arpoja:groups'));

  /* Pairs, threes, then 5, 4, 3 and 2 teams: from many small groups to a few big ones */
  function options(n) {
    const list = [Math.floor(n / 2), Math.floor(n / 3), 5, 4, 3, 2].filter(g => g >= 1 && n / g >= 2);
    return [...new Set(list)].sort((a, b) => b - a);
  }
  function count(n) {
    const o = options(n);
    return teams === 0 ? o[0] ?? 1 : o.find(g => g <= teams) ?? o.at(-1) ?? 1;
  }
  const sizes = (n, g) => Array.from({ length: g }, (_, i) => Math.floor(n / g) + (i < n % g ? 1 : 0));

  /* If someone leaves or arrives after the groups were made, only that child moves */
  function reconcile() {
    const saved = UI.store.get('arpoja:groups');
    dealt = saved?.date === today() && Array.isArray(saved.dealt) ? saved.dealt : null;
    if (!dealt) return;
    const here = Lists.present(), smallest = list => list.reduce((a, b) => (b.length < a.length ? b : a));
    dealt = dealt.map(g => g.filter(n => here.includes(n))).filter(g => g.length);
    if (!dealt.length) { dealt = null; save(); return; }
    for (const n of here) if (!dealt.some(g => g.includes(n))) smallest(dealt).push(n);
    for (const alone of dealt.filter(g => g.length === 1)) {
      if (dealt.length < 2) break;
      dealt = dealt.filter(g => g !== alone);
      smallest(dealt).push(...alone);
    }
    save();
  }

  /* The biggest text for this many cards, trying every number of columns */
  function layout(sizesNow, names) {
    pen.font = `700 100px ${getComputedStyle(document.body).fontFamily}`;
    const widest = Math.max(1, ...names.map(n => pen.measureText(n).width / 100)) + 0.5;
    const W = root.clientWidth, H = root.clientHeight, g = sizesNow.length, most = Math.max(...sizesNow);
    let best = { fs: 0 };
    for (let cols = 1; cols <= g; cols++) {
      const rows = Math.ceil(g / cols);
      const w = Math.floor((W - GAP * (cols - 1)) / cols), h = Math.floor((H - GAP * (rows - 1)) / rows);
      for (let inner = 1; inner <= 3; inner++) {
        const fs = Math.min((h - PAD_Y * 2 - (g <= TEAM_COLOURS.length ? 14 : 0)) / (Math.ceil(most / inner) * LINE), (w - PAD_X) / (inner * widest), 76);
        if (fs > best.fs * 1.02) best = { fs, w, h, inner };
      }
    }
    /* A few names on a tall screen: the cards stay card-shaped */
    best.h = Math.min(best.h, Math.max(best.w * 1.15, Math.ceil(most / best.inner) * LINE * best.fs + PAD_Y * 2 + 14));
    return best;
  }

  function render() {
    const here = Lists.present(), n = here.length;
    $('deal').hidden = Boolean(dealt);
    $('deal-again').hidden = !dealt;
    root.dataset.phase = dealt ? 'dealt' : 'set';
    const list = dealt ? dealt.map(g => g.length) : sizes(n, count(n));
    root.setAttribute('aria-valuenow', list.length);
    if (n < 2) { root.replaceChildren(); return; }
    const box = layout(list, here);
    root.style.setProperty('--fs', `${box.fs.toFixed(1)}px`);
    root.style.setProperty('--w', `${box.w}px`);
    root.style.setProperty('--h', `${box.h}px`);
    root.style.setProperty('--inner', box.inner);
    root.replaceChildren(...list.map((size, i) => {
      const card = document.createElement('div');
      card.className = 'group';
      card.style.setProperty('--team', list.length <= TEAM_COLOURS.length ? TEAM_COLOURS[i] : 'var(--cutout-petrol)');
      card.classList.toggle('is-team', list.length <= TEAM_COLOURS.length);
      card.style.setProperty('--inner', Math.min(box.inner, size));
      for (let j = 0; j < size; j++) {
        const el = document.createElement(dealt ? 'button' : 'i');
        if (dealt) { el.textContent = dealt[i][j]; el.className = 'child'; }
        card.append(el);
      }
      return card;
    }));
  }

  const animate = (el, frames, ms, delay = 0) => {
    if (!UI.isCalm()) el.animate(frames, { duration: ms, delay, easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)', fill: 'backwards' });
  };

  function deal() {
    const here = Lists.shuffle(Lists.present());
    if (here.length < 2) { api.onEmpty(); return; }
    UI.shield();
    dealt = sizes(here.length, count(here.length)).map(size => here.splice(0, size));
    save();
    render();
    /* One name to each group in turn, like dealing cards */
    let k = 0;
    const cards = [...root.children];
    for (let j = 0; j < Math.max(...dealt.map(g => g.length)); j++) {
      for (const card of cards) {
        if (card.children[j]) animate(card.children[j], [{ transform: 'scale(0.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, k++ * DEAL_MS);
      }
    }
    Sound.deal(UI.isCalm() ? 1 : k, DEAL_MS / 1000);
  }
  function again() {
    dealt = null;
    chosen = null;
    save();
    UI.shield();
    render();
  }

  /* Swapping two names. Nothing about it is remembered after the groups are cleared. */
  function swap(a, b) {
    const find = name => { const g = dealt.findIndex(x => x.includes(name)); return [g, dealt[g].indexOf(name)]; };
    const from = new Map([a, b].map(el => [el.textContent, el.getBoundingClientRect()]));
    const [ga, ia] = find(a.textContent), [gb, ib] = find(b.textContent);
    [dealt[ga][ia], dealt[gb][ib]] = [dealt[gb][ib], dealt[ga][ia]];
    save();
    render();
    for (const el of root.querySelectorAll('.child')) {
      const old = from.get(el.textContent);
      if (!old) continue;
      const now = el.getBoundingClientRect();
      const dx = old.left + old.width / 2 - now.left - now.width / 2, dy = old.top + old.height / 2 - now.top - now.height / 2;
      animate(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], 320);
    }
    Sound.tick();
  }
  function choose(el) {
    chosen?.classList.remove('is-chosen');
    chosen = el;
    chosen?.classList.add('is-chosen');
  }

  function stepSize(by) {
    const n = Lists.present().length, o = options(n), i = o.indexOf(count(n));
    const next = UI.clamp(i - by, 0, o.length - 1);
    if (next === i || !o.length) return;
    teams = next === 0 ? 0 : o[next];
    UI.store.set('arpoja:teams', teams);
    Sound.tick();
    render();
    for (const card of root.children) animate(card, [{ transform: 'scale(0.94)' }, { transform: 'none' }], 180);
  }

  /* Swipe up or right for more groups, down or left for fewer */
  root.addEventListener('pointerdown', e => {
    if (swipe || held) return;
    if (!dealt) {
      swipe = { id: e.pointerId, at: e.clientX - e.clientY };
      root.setPointerCapture(e.pointerId);
      return;
    }
    const el = e.target.closest('.child');
    if (!el) { choose(null); return; }
    held = { id: e.pointerId, el, x: e.clientX, y: e.clientY, moved: false };
    root.setPointerCapture(e.pointerId);
  });
  root.addEventListener('pointermove', e => {
    if (swipe?.id === e.pointerId) {
      const steps = Math.trunc((e.clientX - e.clientY - swipe.at) / STEP_PX);
      if (steps) { swipe.at += steps * STEP_PX; stepSize(steps); }
    }
    if (held?.id === e.pointerId) {
      const dx = e.clientX - held.x, dy = e.clientY - held.y;
      if (!held.moved && Math.hypot(dx, dy) < MOVED_PX) return;
      if (!held.moved) { held.moved = true; choose(null); held.el.classList.add('is-held'); }
      held.el.style.transform = `translate(${dx}px, ${dy}px)`;
      const over = target(e);
      if (over !== held.over) {
        held.over?.classList.remove('is-chosen');
        over?.classList.add('is-chosen');
        held.over = over;
      }
    }
  });
  const target = e => document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('.child')).find(x => x && x !== held.el) ?? null;
  const letGo = (e, cancelled) => {
    if (swipe?.id === e.pointerId) swipe = null;
    if (held?.id !== e.pointerId) return;
    const { el, moved } = held;
    const over = moved && !cancelled ? target(e) : null;
    held.over?.classList.remove('is-chosen');
    held = null;
    if (over) { swap(el, over); return; }
    if (moved) {
      const back = el.style.transform;
      el.classList.remove('is-held');
      el.style.transform = '';
      animate(el, [{ transform: back }, { transform: 'none' }], 260);
    } else if (!cancelled) tapped(el);
  };
  function tapped(el) {
    if (!chosen || chosen === el) { choose(chosen === el ? null : el); return; }
    const first = chosen;
    choose(null);
    swap(first, el);
  }
  root.addEventListener('pointerup', e => letGo(e, false));
  root.addEventListener('pointercancel', e => letGo(e, true));
  root.addEventListener('keydown', e => {
    if (dealt) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.child')) { e.preventDefault(); tapped(e.target); }
      return;
    }
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); stepSize(step); }
  });
  $('deal').addEventListener('click', deal);
  UI.hold.add($('deal-again'), 600, () => { if (dealt) again(); });

  let shown = false;
  addEventListener('resize', () => { if (shown) { swipe = held = chosen = null; render(); } });

  const api = {
    onEmpty() {},
    open() { shown = true; swipe = held = chosen = null; reconcile(); render(); },
    close() { shown = false; swipe = held = chosen = null; },
    frame() {}
  };
  return api;
};
