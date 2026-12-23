/* Ajastin, mode B — Haaste: the balloon loses air, and bursts if the group is ready in time */
window.AjastinBalloon = ({ setPhase, phase }) => {
  const $ = id => document.getElementById(id);
  const between = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;
  const MIN_S = 5, MAX_S = 3600, SWIPE_PX = 44;
  const KNOT = { x: 309, y: 392, tail: 431 }, SMALLEST = 0.2;
  const ANIMALS = 'sammakko norsu etana dinosaurus rapu pollo kissa kirahvi mustekala nalle hai perhonen koira leppakerttu yksisarvinen orava kilpikonna robotti joutsen lumiukko krokotiili lammas hamahakki hevonen'.split(' ');
  /* The star is yellow unless the animal would not stand out against it */
  const STAR = { kirahvi: 'green', etana: 'green', perhonen: 'green', yksisarvinen: 'green', krokotiili: 'yellow' };
  const css = getComputedStyle(document.documentElement);
  const COLOURS = ['coral', 'yellow', 'green'].map(c => css.getPropertyValue(`--cutout-${c}`).trim());

  const balloon = $('balloon'), body = $('balloon-body'), knot = $('balloon-knot');
  const star = $('star'), animal = $('animal'), canvas = $('confetti'), g = canvas.getContext('2d');

  let chosen = UI.store.number('balloon:seconds', 180, MIN_S, MAX_S);
  let left = 1;        // share of the chosen time still left
  let swell = 0;       // 0–1 while Valmis! is held
  let phaseAt = 0, shown = '', paper = [], painted = false, laterTimers = [];

  /* A cut-paper star: rounded points, slightly uneven like the hand-cut illustrations */
  star.firstElementChild.setAttribute('d', (() => {
    const points = Array.from({ length: 28 }, (_, i) => {
      const a = i / 28 * TAU, r = i % 2 ? 66 : [97, 90, 95, 88][(i >> 1) % 4];
      return [Math.sin(a) * r, -Math.cos(a) * r];
    });
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map(v => v.toFixed(1));
    return points.map((c, i) => {
      const a = points[(i + 27) % 28], b = points[(i + 1) % 28];
      return `${i ? 'L' : 'M'}${mix(c, a, 0.14)}Q${c.map(v => v.toFixed(1))} ${mix(c, b, 0.14)}`;
    }).join('') + 'Z';
  })());

  /* The hidden animals. All 24 are shown once before any comes again, also across days.
     An animal leaves the deck only when the children have really seen it. */
  let deck = UI.store.get('balloon:deck', []);
  if (!Array.isArray(deck)) deck = [];
  deck = deck.filter(a => ANIMALS.includes(a));
  function shuffled(last) {
    const d = [...ANIMALS];
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    if (d.at(-1) === last) d.reverse();
    return d;
  }
  let lastSeen = null;
  function hideAnimal() {
    if (!deck.length) deck = shuffled(lastSeen);
    const name = deck.at(-1);
    animal.classList.remove('is-shown');
    star.classList.remove('is-shown');
    star.style.fill = `var(--cutout-${STAR[name] || 'yellow'})`;
    const src = `./img/animals/${name}.webp`;
    if (animal.getAttribute('src') !== src) {
      animal.src = src;
      animal.decode().catch(() => {});   // ready before the burst, so it never stutters
    }
  }
  function revealAnimal() {
    lastSeen = deck.pop();
    UI.store.set('balloon:deck', deck);
    animal.classList.add('is-shown');
    star.style.setProperty('--burst-size', 0.7 + 0.3 * left);
    star.classList.add('is-shown');
  }

  /* Clock */
  const minutes = $('minutes'), seconds = $('seconds');
  function drawClock(total) {
    const m = String(Math.floor(total / 60)), s = String(total % 60).padStart(2, '0');
    if (`${m}:${s}` === shown) return;
    shown = `${m}:${s}`;
    const digits = text => [...text].map(c => `<b>${c}</b>`).join('');
    minutes.innerHTML = digits(m);
    seconds.innerHTML = digits(s);
    minutes.setAttribute('aria-valuenow', m);
    seconds.setAttribute('aria-valuenow', Number(s));
  }
  function nudge(el, direction, step) {
    const next = UI.clamp(chosen + direction * step, MIN_S, MAX_S);
    if (next === chosen) return;
    chosen = next;
    drawClock(chosen);
    UI.store.set('balloon:seconds', chosen);
    el.classList.remove('is-up', 'is-down');
    void el.getBoundingClientRect();   // restarts the animation
    el.classList.add(direction > 0 ? 'is-up' : 'is-down');
  }
  /* Swipe up on the minutes or the seconds for more, down for less */
  for (const [el, step] of [[minutes, 60], [seconds, 5]]) {
    let swipe = null;
    el.addEventListener('pointerdown', e => {
      if (phase() !== 'set' || swipe) return;
      swipe = { id: e.pointerId, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (swipe?.id !== e.pointerId || phase() !== 'set') return;
      const steps = Math.trunc((swipe.y - e.clientY) / SWIPE_PX);
      if (!steps) return;
      nudge(el, steps, step);
      swipe.y -= steps * SWIPE_PX;
    });
    const end = e => { if (swipe?.id === e.pointerId) swipe = null; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', e => {
      const direction = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (!direction || phase() !== 'set') return;
      e.preventDefault();
      nudge(el, direction, step);
    });
  }

  /* Flow */
  const later = (fn, ms) => laterTimers.push(setTimeout(fn, ms));
  const offerAgain = ms => later(() => { UI.shield(); $('balloon-again').hidden = false; }, ms);
  function reset() {
    laterTimers.forEach(clearTimeout);
    laterTimers = [];
    left = 1;
    swell = 0;
    paper = [];
    painted = false;
    g.clearRect(0, 0, innerWidth, innerHeight);
    balloon.style.opacity = 1;
    drawClock(chosen);
    hideAnimal();
    setPhase('set');
  }
  function win() {
    const calm = UI.isCalm();
    const total = RunningTimer.current().total;
    left = UI.clamp(RunningTimer.left() / total, 0, 1);
    RunningTimer.clear();
    const box = body.getBoundingClientRect();
    setPhase('won');
    balloon.style.opacity = 0;
    revealAnimal();
    burst(box, calm);
    Sound.pop(0.22 + 0.25 * left);
    Sound.success();
    offerAgain(calm ? 600 : 1900);
  }

  /* `left` sets the size: more time left means more paper, thrown further, and above 40 % a second wave */
  function burst(box, calm) {
    const x = box.left + box.width / 2, y = box.top + box.height / 2, r = box.width / 2;
    const reach = Math.hypot(innerWidth, innerHeight), scale = Math.min(innerWidth, innerHeight) / 820 + 0.25;
    paper = [];
    if (!calm) for (let i = 0; i < 14; i++) {   // shreds of the balloon itself
      const a = i / 14 * TAU + between(-0.15, 0.15), v = reach * between(0.5, 0.7) * (1 + left);
      paper.push({ x: x + Math.cos(a) * r * 0.7, y: y + Math.sin(a) * r * 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: a, spin: between(-7, 7), flip: 0, flipSpeed: 0, shape: 3, colour: COLOURS[0], size: r * between(0.2, 0.34) });
    }
    const throwPaper = n => {
      for (let i = 0; i < n; i++) {
        const a = between(0, TAU), v = reach * between(0.25, 2.6) * (0.4 + 0.6 * left);
        paper.push({ x: x + Math.cos(a) * r * 0.4, y: y + Math.sin(a) * r * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v - reach * 0.25, turn: between(0, 7), spin: between(-5, 5), flip: between(0, 7), flipSpeed: between(3, 8), shape: i % 3, colour: COLOURS[Math.floor(i / 3) % 3], size: scale * between(17, 38) });
      }
    };
    throwPaper(calm ? 30 : Math.round(50 + 250 * left));
    const second = Math.round(160 * (left - 0.4) / 0.6);
    if (second > 0 && !calm) later(() => { throwPaper(second); Sound.pop(0.25); }, 420);
  }

  $('balloon-start').addEventListener('click', () => {
    Sound.start();
    RunningTimer.start('balloon', chosen * 1000);
    setPhase('run');
  });
  $('balloon-again').addEventListener('click', reset);
  UI.hold.add($('ready'), 900, () => { if (phase() === 'run') win(); }, share => { swell = share; });

  /* Drawing */
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * d;
    canvas.height = innerHeight * d;
    g.setTransform(d, 0, 0, d, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  function drawPaper(dt) {
    if (!paper.length && !painted) return;
    g.clearRect(0, 0, innerWidth, innerHeight);
    painted = paper.length > 0;
    const drag = Math.exp(-dt * 2.6), fall = innerHeight * 0.9;
    for (const p of paper) {
      const shred = p.shape === 3, z = p.size;
      p.vx *= drag;
      p.vy = p.vy * drag + fall * dt * (shred ? 1.8 : 1);
      p.x += p.vx * dt + (shred ? 0 : Math.sin(p.flip) * 24 * dt);
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      p.flip += p.flipSpeed * dt;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.turn);
      g.scale(1, shred ? 1 : 0.35 + 0.65 * Math.abs(Math.cos(p.flip)));
      g.fillStyle = p.colour;
      g.beginPath();
      if (p.shape === 0) g.arc(0, 0, z * 0.52, 0, TAU);
      else if (p.shape === 1) g.roundRect(-z * 0.8, -z * 0.28, z * 1.6, z * 0.56, z * 0.16);
      else if (p.shape === 2) g.roundRect(-z * 0.5, -z * 0.5, z, z, z * 0.2);
      else {
        g.moveTo(-z * 0.7, -z * 0.5);
        g.quadraticCurveTo(0, -z * 0.95, z * 0.7, -z * 0.4);
        g.lineTo(z * 0.15, z * 0.75);
        g.closePath();
      }
      g.fill();
      g.restore();
    }
    paper = paper.filter(p => p.y < innerHeight + 60);
  }

  function drawBalloon(now) {
    const calm = UI.isCalm();
    const air = SMALLEST + (1 - SMALLEST) * Math.sqrt(left), grown = air * (1 + swell * swell * 0.16);
    const tremble = calm ? 0 : swell * swell * Math.sin(now / 17) * 1.3;
    const sway = calm ? 0 : Math.sin(now / 1500) * 1.6 + tremble;
    let limp = 0;
    if (phase() === 'empty') limp = 1 - (1 - UI.clamp((now - phaseAt) / 700, 0, 1)) ** 3;
    const { x, y, tail } = KNOT, k = 0.55 + 0.45 * air;
    balloon.setAttribute('transform', `translate(0 ${limp * 16}) rotate(${sway * (1 - limp)} 328 561)`);
    knot.setAttribute('transform', `translate(${x} ${tail}) scale(${k}) translate(${-x} ${-tail})`);
    body.setAttribute('transform', `translate(${x} ${tail - (tail - y) * k}) rotate(${limp * 128}) scale(${grown * (1 - limp * 0.25)} ${grown * (1 + limp * 0.35)}) translate(${-x} ${-y})`);
  }

  return {
    reset,
    resume() {
      reset();
      setPhase('run');
    },
    phaseChanged(p) {
      phaseAt = performance.now();
      $('balloon-start').hidden = p !== 'set';
      $('ready').hidden = p !== 'run';
      $('balloon-again').hidden = true;
    },
    frame(now, dt, finish) {
      if (phase() === 'run') {
        const ms = Math.max(0, RunningTimer.left());
        left = ms / RunningTimer.current().total;
        drawClock(Math.ceil(ms / 1000 - 0.001));
        if (!UI.hold.isActive($('ready'))) swell *= Math.exp(-dt * 12);
        if (ms <= 0) {
          swell = 0;
          finish(Sound.limp);
          offerAgain(900);
        }
      }
      if (phase() !== 'won') drawBalloon(now);
      drawPaper(dt);
    }
  };
};
