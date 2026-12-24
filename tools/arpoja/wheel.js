/* Arpoja — the wheel. Flick it, or just tap it.
 * The winner is drawn fairly first, and the wheel then turns to it. */
window.ArpojaWheel = ({ onEmpty }) => {
  const $ = id => document.getElementById(id);
  const Lists = window.ArpojaLists;
  const box = $('wheel-box'), wheel = $('wheel'), needle = $('wheel-needle'), winner = $('winner'), paper = $('winner-paper');
  const PAPERS = ['coral', 'yellow', 'green', 'mist', 'petrol'];
  const fillOf = paper => `var(--cutout-${paper})`;
  const inkOf = paper => (paper === 'yellow' || paper === 'mist' ? 'var(--ink)' : 'var(--surface)');
  const R = 462, HUB = 40, LABEL_R = 424;
  const SPIN_MS = 3400, CALM_MS = 700, PAUSE_MS = 260;
  const FLICK = 110;        // degrees per second: slower than this only turns the wheel by hand
  const TICK_GAP_MS = 38, TAP_PX = 8;

  let wedges = [];          // { item, paper, w, to }: w glides towards `to`, so a used wedge closes up
  let group = null, rot = 0, under = null, kick = 0, kickDir = 1, tickAt = 0;
  let phase = 'idle';       // idle → spin → land → shown → idle
  let spin = null, grab = null, landAt = 0;

  const pen = document.createElement('canvas').getContext('2d');
  const widths = new Map();
  function width(text) {     // in em
    if (!widths.has(text)) {
      pen.font = `700 100px ${getComputedStyle(document.body).fontFamily}`;
      widths.set(text, pen.measureText(text).width / 100);
    }
    return widths.get(text);
  }

  /* Largest size at which every label stays inside its wedge */
  function labelSize(count) {
    const half = Math.PI / Math.max(count, 1);
    const line = wedges.some(({ item }) => /[ÅÄÖ]/.test(item)) ? 1.15 : 0.92;   // room for the dots above capitals
    const fits = s => wedges.every(({ item }) => {
      const inner = LABEL_R - width(item) * s;
      return inner > HUB + 14 && (half >= Math.PI / 2 || s * line <= 2 * inner * Math.tan(half));
    });
    let low = 8, high = 150;
    for (let i = 0; i < 12; i++) { const mid = (low + high) / 2; if (fits(mid)) low = mid; else high = mid; }
    return low;
  }
  const xy = (deg, r) => `${(Math.cos(deg * Math.PI / 180) * r).toFixed(2)} ${(Math.sin(deg * Math.PI / 180) * r).toFixed(2)}`;

  function draw() {
    const total = wedges.reduce((sum, w) => sum + w.w, 0);
    const size = labelSize(total);
    let at = 0;
    const parts = document.createDocumentFragment();
    const add = (name, attrs, text) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', name);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      if (text) el.textContent = text;
      parts.append(el);
    };
    add('circle', { r: 482, class: 'rim' });
    if (!total) add('circle', { r: R, class: 'blank' });
    for (const w of wedges) {
      const span = w.w / total * 360;
      w.start = at;
      w.span = span;
      add('path', {
        fill: fillOf(w.paper), class: 'wedge',
        d: span > 359.9 ? `M${R} 0A${R} ${R} 0 1 1 ${-R} 0A${R} ${R} 0 1 1 ${R} 0Z`
          : `M0 0L${xy(at, R)}A${R} ${R} 0 ${span > 180 ? 1 : 0} 1 ${xy(at + span, R)}Z`
      });
      at += span;
    }
    for (const w of wedges) {
      add('text', { fill: inkOf(w.paper), x: LABEL_R, dy: '0.34em', 'font-size': size.toFixed(1), opacity: w.w.toFixed(2), transform: `rotate(${(w.start + w.span / 2).toFixed(2)})` }, w.item);
    }
    add('circle', { r: HUB, class: 'hub' });
    wheel.replaceChildren(parts);
  }

  /* Takes the wedges from the group. A drawn name closes up and a returning one opens; another group appears at once. */
  function sync(glide) {
    const left = Lists.left(), now = Lists.current();   // left() first: it brings everyone back after the last name
    if (group !== now?.id) { group = now?.id; glide = false; }
    const before = new Map(wedges.map(w => [w.item, w]));
    wedges = (now?.items ?? []).map((item, i) => {
      const to = left.includes(item) ? 1 : 0, old = before.get(item);
      return { item, paper: old?.paper ?? PAPERS[i % PAPERS.length], w: glide && !UI.isCalm() ? old?.w ?? 0 : to, to };
    }).filter(w => w.w || w.to);
    /* Neighbours never share a colour, also after names have left between them */
    const on = wedges.filter(w => w.to);
    on.forEach((w, i) => {
      const previous = on[i - 1]?.paper, next = on[(i + 1) % on.length].paper;
      if (w.paper === previous || (i === on.length - 1 && i > 0 && w.paper === on[0].paper)) {
        w.paper = PAPERS.find(p => p !== previous && p !== next && p !== on[0].paper) ?? w.paper;
      }
    });
    draw();
    under = at();
  }

  const mod = (a, n) => ((a % n) + n) % n;
  /* The wedge at the needle, which is at three o'clock so that the label there reads straight */
  function at() {
    const a = mod(-rot, 360);
    return wedges.find(w => a >= w.start && a < w.start + w.span)?.item ?? null;
  }
  function turnTo(next, now) {
    kickDir = Math.sign(next - rot) || kickDir;
    rot = next;
    wheel.style.transform = `rotate(${rot.toFixed(3)}deg)`;
    const item = at();
    if (item === under) return;
    under = item;
    kick = 1;
    if (now - tickAt > TICK_GAP_MS) { tickAt = now; Sound.wood(); }
  }

  function start(speed = 0) {
    if (phase !== 'idle') return;
    if (!wedges.length) { onEmpty(); return; }
    sync(false);
    const w = wedges[Lists.random(wedges.length)];
    const calm = UI.isCalm();
    const dir = speed < 0 ? -1 : 1;
    const target = -(w.start + w.span * (0.14 + 0.72 * Lists.random(1000) / 999));
    const turns = calm ? 0 : 3 + Math.round(UI.clamp(Math.abs(speed) / 700, 0, 2));
    const by = dir * (turns * 360 + mod(dir * (target - rot), 360));
    spin = { item: w.item, from: rot, by, at: performance.now(), ms: calm ? CALM_MS : SPIN_MS };
    setPhase('spin');
  }
  function setPhase(next) {
    phase = next;
    box.dataset.phase = next;
    winner.hidden = next !== 'shown';
  }

  /* The winner: the wedge's paper grows over the wheel and its letters hop once. One of them turns a somersault. */
  function show(item) {
    const chars = Array.from(item), flip = Lists.random(chars.length);
    const colour = wedges.find(w => w.item === item).paper;
    paper.style.background = fillOf(colour);
    paper.style.color = inkOf(colour);
    paper.style.setProperty('--em', (width(item) + 0.9).toFixed(3));
    paper.replaceChildren(...chars.map((c, i) => {
      const b = document.createElement('b');
      b.textContent = c;
      b.style.setProperty('--i', i);
      b.classList.toggle('is-flip', i === flip && c !== ' ');
      return b;
    }));
    winner.setAttribute('aria-label', item);
    setPhase('shown');
    UI.shield();
    Sound.chosen();
  }

  function angle(e) {
    const b = box.getBoundingClientRect();
    return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI;
  }
  box.addEventListener('pointerdown', e => {
    if (grab || phase !== 'idle') return;
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, last: angle(e), trail: [{ t: performance.now(), rot }] };
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', e => {
    if (grab?.id !== e.pointerId) return;
    if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < TAP_PX) return;
    const a = angle(e), now = performance.now();
    if (!grab.moved) { grab.moved = true; grab.last = a; }
    turnTo(rot + mod(a - grab.last + 180, 360) - 180, now);
    grab.last = a;
    grab.trail.push({ t: now, rot });
    while (grab.trail.length > 2 && now - grab.trail[0].t > 100) grab.trail.shift();
  });
  const letGo = (e, cancelled) => {
    if (grab?.id !== e.pointerId) return;
    const { moved, trail: [first] } = grab;
    const speed = (rot - first.rot) / Math.max(performance.now() - first.t, 16) * 1000;
    grab = null;
    if (cancelled) return;
    if (!moved) start(); else if (Math.abs(speed) > FLICK) start(speed);
  };
  box.addEventListener('pointerup', e => letGo(e, false));
  box.addEventListener('pointercancel', e => letGo(e, true));
  box.addEventListener('click', e => { if (e.detail === 0) start(); });   // keyboard and VoiceOver
  const back = () => { UI.shield(); setPhase('idle'); sync(true); };
  winner.addEventListener('click', back);

  return {
    /* Everyone back on the wheel */
    restart() { grab = spin = null; Lists.restart(); back(); },
    open() { grab = spin = null; setPhase('idle'); sync(false); },
    close() { grab = spin = null; setPhase('idle'); },
    frame(now, dt) {
      if (wedges.some(w => w.w !== w.to)) {
        const step = 1 - Math.exp(-dt * 9);
        for (const w of wedges) w.w = Math.abs(w.to - w.w) < 0.01 ? w.to : w.w + (w.to - w.w) * step;
        wedges = wedges.filter(w => w.w || w.to);
        draw();
        under = at();
      }
      if (phase === 'spin') {
        const p = UI.clamp((now - spin.at) / spin.ms, 0, 1);
        turnTo(spin.from + spin.by * (1 - (1 - p) ** 3), now);
        if (p === 1) { Lists.take(spin.item); landAt = now; setPhase('land'); }
      } else if (phase === 'land' && now - landAt > PAUSE_MS) show(spin.item);
      kick = kick < 0.01 ? 0 : kick * Math.exp(-dt * 14);
      needle.style.transform = `rotate(${(kick * kickDir * 13).toFixed(2)}deg)`;
    }
  };
};
