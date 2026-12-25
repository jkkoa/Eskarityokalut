/* Arpoja — the wheel. Flick it, or just tap it.
 * The winner is drawn fairly first, and the wheel then turns to it. */
window.ArpojaWheel = ({ onEmpty, onState }) => {
  const $ = id => document.getElementById(id);
  const Lists = window.ArpojaLists;
  const box = $('wheel-box'), wheel = $('wheel'), needle = $('wheel-needle'), winner = $('winner'), paper = $('winner-paper');
  const PAPERS = ['var(--surface)', 'var(--cutout-yellow)', 'var(--cutout-mist)'];   // petrol names read well on all three
  const R = 462, HUB = 40, LABEL_R = 424;
  const SPIN_MS = 3400, CALM_MS = 700, PAUSE_MS = 260;
  const FLICK = 110;        // degrees per second: slower than this only turns the wheel by hand
  const TICK_GAP_MS = 38, TAP_PX = 8;

  let wedges = [];          // { item, paper, w, to }: w glides towards `to`, so a used wedge closes up
  let domKey = null, domNodes = [];
  let group = null, rot = 0, under = null, kick = 0, kickDir = 1, bend = 0, tickAt = 0;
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
    const LINE = 1.35;   // clear space above and below the name, also at its narrow end
    const fits = s => wedges.every(({ item }) => {
      const inner = LABEL_R - width(item) * s;
      return inner > HUB + 40 && (half >= Math.PI / 2 || s * LINE <= 2 * inner * Math.tan(half));
    });
    let low = 8, high = 120;
    for (let i = 0; i < 12; i++) { const mid = (low + high) / 2; if (fits(mid)) low = mid; else high = mid; }
    return low;
  }
  const xy = (deg, r) => `${(Math.cos(deg * Math.PI / 180) * r).toFixed(2)} ${(Math.sin(deg * Math.PI / 180) * r).toFixed(2)}`;
  const svgEl = (name, attrs, text) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text) el.textContent = text;
    return el;
  };

  function rebuildDom() {
    const parts = document.createDocumentFragment();
    parts.append(svgEl('circle', { r: 482, class: 'rim' }));
    parts.append(svgEl('circle', { r: R, class: 'blank' }));   // white below the wedges, so no dark hairlines show between them
    if (!wedges.length) {
      parts.append(svgEl('path', { d: 'M0 -86V86M-86 0H86', class: 'empty-plus' }));
      domNodes = [];
      wheel.replaceChildren(parts);
      return;
    }
    const paths = [], texts = [];
    for (const w of wedges) {
      const path = svgEl('path', { class: 'wedge' });
      const text = svgEl('text', { x: LABEL_R, dy: '0.34em' }, w.item);
      paths.push(path);
      texts.push(text);
    }
    parts.append(...paths, ...texts, svgEl('circle', { r: HUB, class: 'hub' }));
    domNodes = wedges.map((_, i) => ({ path: paths[i], text: texts[i] }));
    wheel.replaceChildren(parts);
  }

  function draw() {
    const key = wedges.map(w => w.item).join('\0');
    if (key !== domKey) {
      domKey = key;
      rebuildDom();
    }
    if (!wedges.length) return;
    const total = wedges.reduce((sum, w) => sum + w.w, 0);
    if (!total) return;
    const size = labelSize(total).toFixed(1);
    let at = 0;
    wedges.forEach((w, i) => {
      const span = w.w / total * 360;
      w.start = at;
      w.span = span;
      const { path, text } = domNodes[i];
      path.setAttribute('fill', w.paper);
      path.setAttribute('d', span > 359.9
        ? `M${R} 0A${R} ${R} 0 1 1 ${-R} 0A${R} ${R} 0 1 1 ${R} 0Z`
        : `M0 0L${xy(at, R)}A${R} ${R} 0 ${span > 180 ? 1 : 0} 1 ${xy(at + span, R)}Z`);
      const labelDeg = span > 359.9 ? 0 : w.start + w.span / 2;
      text.setAttribute('font-size', size);
      text.setAttribute('opacity', w.w.toFixed(2));
      text.setAttribute('transform', `rotate(${labelDeg.toFixed(2)})`);
      at += span;
    });
  }

  /* Takes the wedges from the group. A drawn name closes up and a returning one opens; another group appears at once. */
  function sync(glide) {
    const left = Lists.left(), now = Lists.current();   // left() first: it brings everyone back after the last name
    const switched = group !== now?.id;
    if (switched) { group = now?.id; glide = false; }
    const before = new Map(wedges.map(w => [w.item, w]));
    wedges = (now?.items ?? []).map((item, i) => {
      const to = left.includes(item) ? 1 : 0, old = before.get(item);
      return { item, paper: old?.paper ?? PAPERS[i % PAPERS.length], w: glide && !UI.isCalm() ? old?.w ?? 0 : to, to };
    }).filter(w => w.w || w.to);
    if (switched || !wedges.length) { rot = 0; wheel.style.transform = ''; }
    /* Neighbours never share a colour, also after names have left between them */
    const on = wedges.filter(w => w.to);
    on.forEach((w, i) => {
      const previous = on[i - 1]?.paper, first = i > 0 && i === on.length - 1 ? on[0].paper : null;
      if (w.paper === previous || w.paper === first) w.paper = PAPERS.find(p => p !== previous && p !== first);
    });
    draw();
    under = slotAt();
    onState?.(phase);
  }

  const mod = (a, n) => ((a % n) + n) % n;
  /* The wedge at the needle, which is at three o'clock so that the label there reads straight */
  function at() {
    const a = mod(-rot, 360);
    return wedges.find(w => a >= w.start && a < w.start + w.span)?.item ?? null;
  }
  /* With a single wedge, tick every 45° so the needle still clicks and bends during a spin */
  const slotAt = () => (wedges.length === 1 ? Math.floor(mod(-rot, 360) / 45) : at());

  function turnTo(next, now) {
    kickDir = Math.sign(next - rot) || kickDir;
    rot = next;
    wheel.style.transform = `rotate(${rot.toFixed(3)}deg)`;
    const slot = slotAt();
    if (slot === under) return;
    under = slot;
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
    const target = wedges.length === 1 ? 0 : -(w.start + w.span * (0.14 + 0.72 * Lists.random(1000) / 999));
    const turns = calm ? 0 : 3 + Math.round(UI.clamp(Math.abs(speed) / 700, 0, 2));
    const by = dir * (turns * 360 + mod(dir * (target - rot), 360));
    spin = { item: w.item, from: rot, by, at: performance.now(), ms: calm ? CALM_MS : SPIN_MS };
    setPhase('spin');
  }
  function setPhase(next) {
    phase = next;
    box.dataset.phase = next;
    winner.hidden = next !== 'shown';
    onState?.(next);
  }

  /* The winner: the wedge's paper grows over the wheel and its letters hop once. One of them turns a somersault. */
  function show(item) {
    const chars = Array.from(item), flip = Lists.random(chars.length);
    paper.style.background = wedges.find(w => w.item === item).paper;
    paper.style.setProperty('--em', (width(item) + 1.4).toFixed(3));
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
    refreshFonts() { widths.clear(); draw(); },
    phase: () => phase,
    frame(now, dt) {
      if (wedges.some(w => w.w !== w.to)) {
        const step = 1 - Math.exp(-dt * 9);
        for (const w of wedges) w.w = Math.abs(w.to - w.w) < 0.01 ? w.to : w.w + (w.to - w.w) * step;
        wedges = wedges.filter(w => w.w || w.to);
        draw();
        under = slotAt();
      }
      if (phase === 'spin') {
        const p = UI.clamp((now - spin.at) / spin.ms, 0, 1);
        turnTo(spin.from + spin.by * (1 - (1 - p) ** 3), now);
        if (p === 1) { Lists.take(spin.item); landAt = now; setPhase('land'); }
      } else if (phase === 'land' && now - landAt > PAUSE_MS) show(spin.item);
      kick = kick < 0.01 ? 0 : kick * Math.exp(-dt * 14);
      /* The passing edge drags the tip along with it. The needle hangs from its right end, so the tip goes down when it
         turns anticlockwise, which is the way the wheel's right side moves when the wheel turns clockwise. */
      bend += (kick * kickDir - bend) * (1 - Math.exp(-dt * 45));
      needle.style.transform = `rotate(${(-bend * 13).toFixed(2)}deg)`;
    }
  };
};
