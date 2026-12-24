/* Arpoja — the lists: names, numbers, letters and own lists, who is away today, and whose turn has been.
 * Everything stays on this device. */
window.ArpojaLists = (() => {
  const { store, clamp } = UI;
  const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ'];
  const VOWELS = [...'AEIOUYÄÖ'];
  const MAX_SPAN = 29, MAX_NUMBER = 100;   // a wheel of 30 is still readable

  const lines = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : []);
  let names = lines(store.get('arpoja:names'));
  let own = store.get('arpoja:own');
  if (!Array.isArray(own)) {
    own = [{ id: 'liikkeet', name: 'Liikkeet', items: ['Hyppää', 'Kyykkää', 'Pyöri', 'Ryömi', 'Karhunkävely', 'Rapukävely', 'Yhdellä jalalla', 'Juokse paikallaan'] }];
  }
  let numbers = store.get('arpoja:numbers') ?? { from: 1, to: 6 };
  let letters = lines(store.get('arpoja:letters', ALPHABET));
  let turns = store.get('arpoja:turns') ?? {};                 // list id → { round, done: { item: rounds taken } }
  let inTurn = store.get('arpoja:in-turn') ?? { names: true };  // "everyone in turn" is on for names, off for the rest
  let current = store.get('arpoja:list', 'names');

  /* Fair random whole number 0…n-1: the uneven end of the range is thrown away */
  function random(n) {
    const box = new Uint32Array(1), limit = Math.floor(2 ** 32 / n) * n;
    do crypto.getRandomValues(box); while (box[0] >= limit);
    return box[0] % n;
  }
  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* Absences are stored with the date, so they are forgotten the next day even if the app stays open */
  const today = () => new Date().toLocaleDateString('sv-SE');
  function away() {
    const a = store.get('arpoja:away');
    return a?.date === today() ? lines(a.names) : [];
  }
  function toggleAway(name) {
    const a = away();
    store.set('arpoja:away', { date: today(), names: a.includes(name) ? a.filter(n => n !== name) : [...a, name] });
  }
  const present = () => { const a = away(); return names.filter(n => !a.includes(n)); };

  const ownList = id => own.find(l => l.id === id);
  const exists = id => ['names', 'numbers', 'letters'].includes(id) || Boolean(ownList(id));
  if (!exists(current)) current = 'names';
  function items(id = current) {
    if (id === 'names') return names;
    if (id === 'numbers') return Array.from({ length: numbers.to - numbers.from + 1 }, (_, i) => String(numbers.from + i));
    if (id === 'letters') return ALPHABET.filter(l => letters.includes(l));
    return ownList(id)?.items ?? [];
  }

  /* Turns. A child who was away for a whole round has one turn waiting in the next one. */
  const turnsOf = id => (turns[id] ??= { round: 1, done: {} });
  const taken = (t, item) => t.done[item] ?? t.round - 1;
  const isDone = (item, id = current) => { const t = turnsOf(id); return taken(t, item) >= t.round; };
  const saveTurns = () => store.set('arpoja:turns', turns);
  function left(id = current) {
    const pool = id === 'names' ? present() : items(id);
    if (!inTurn[id] || !pool.length) return pool;
    if (pool.every(i => isDone(i, id))) {
      const t = turnsOf(id);
      t.done = Object.fromEntries(items(id).map(i => [i, Math.max(taken(t, i), t.round - 1)]));
      t.round++;
      saveTurns();
    }
    return pool.filter(i => !isDone(i, id));
  }
  function take(item) {
    if (!inTurn[current]) return;
    const t = turnsOf(current);
    t.done[item] = taken(t, item) + 1;
    saveTurns();
  }
  function toggleDone(item) {
    const t = turnsOf(current);
    t.done[item] = isDone(item) ? t.round - 1 : t.round;
    saveTurns();
  }

  /* One item per line. The same name twice becomes "Emma" and "Emma 2", so that no child drops out. */
  function parse(text) {
    const seen = new Set();
    return text.split(/[\n,;]/).map(s => s.trim().replace(/\s+/g, ' ').slice(0, 24)).filter(Boolean).map(s => {
      let unique = s;
      for (let i = 2; seen.has(unique); i++) unique = `${s} ${i}`;
      seen.add(unique);
      return unique;
    });
  }

  return {
    ALPHABET, VOWELS, random, shuffle, away, toggleAway, present, items, left, take, isDone, toggleDone,
    current: () => current,
    select(id) { current = id; store.set('arpoja:list', id); },
    own: () => own,
    isInTurn: () => Boolean(inTurn[current]),
    toggleInTurn() { inTurn[current] = !inTurn[current]; store.set('arpoja:in-turn', inTurn); },
    newRound() { delete turns[current]; saveTurns(); },
    numbers: () => numbers,
    /* The end that was moved stays, and the other one gives way */
    setNumbers(from, to, moved = 'to') {
      from = clamp(from, 0, MAX_NUMBER - 1);
      to = clamp(to, 1, MAX_NUMBER);
      if (moved === 'to') from = clamp(from, Math.max(0, to - MAX_SPAN), to - 1);
      else to = clamp(to, from + 1, Math.min(MAX_NUMBER, from + MAX_SPAN));
      numbers = { from, to };
      store.set('arpoja:numbers', numbers);
    },
    setLetters(list) { letters = list; store.set('arpoja:letters', letters); },
    /* Saves an edited list. An own list left empty is removed. */
    write(text, title) {
      const next = parse(text);
      if (current === 'names') {
        names = next;
        store.set('arpoja:names', names);
      } else {
        const list = ownList(current);
        list.items = next;
        list.name = title.trim().slice(0, 24) || list.name;
        if (!next.length) {
          own = own.filter(l => l !== list);
          current = 'names';
        }
        store.set('arpoja:list', current);
        store.set('arpoja:own', own);
      }
      for (const id of Object.keys(turns)) {
        if (!exists(id)) { delete turns[id]; continue; }
        const now = items(id);
        for (const item of Object.keys(turns[id].done)) if (!now.includes(item)) delete turns[id].done[item];
      }
      saveTurns();
    },
    add() {
      const id = `oma-${Date.now()}`;
      own = [...own, { id, name: 'Oma', items: [] }];
      current = id;
    }
  };
})();
