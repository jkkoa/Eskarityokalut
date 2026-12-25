/* Arpoja — the teacher's own groups of names, and who is off the wheel right now. Everything stays on this device. */
window.ArpojaLists = (() => {
  const { store } = UI;
  const today = () => new Date().toLocaleDateString('sv-SE');

  /* { id, name, items, out: names already drawn, away: names taken off by hand, awayOn: the date it was done } */
  const saved = store.get('arpoja:groups');
  let groups = Array.isArray(saved) ? saved.filter(g => g?.id && Array.isArray(g.items)) : [];
  let current = store.get('arpoja:group');
  let removes = store.get('arpoja:removes', true) !== false;   // a drawn name leaves the wheel

  const group = () => groups.find(g => g.id === current) ?? groups[0] ?? null;
  const save = () => store.set('arpoja:groups', groups);

  /* Fair random whole number 0…n-1: the uneven end of the range is thrown away */
  function random(n) {
    const box = new Uint32Array(1), limit = Math.floor(2 ** 32 / n) * n;
    do crypto.getRandomValues(box); while (box[0] >= limit);
    return box[0] % n;
  }

  /* Names taken off by hand come back the next day, even if the app stays open overnight */
  const away = g => (g?.awayOn === today() ? g.away ?? [] : []);
  const drawn = g => (removes ? g?.out ?? [] : []);
  const state = name => {
    const g = group();
    if (away(g).includes(name)) return 'away';
    if (drawn(g).includes(name)) return 'drawn';
    return 'on';
  };
  const isOff = name => state(name) !== 'on';
  const hasDrawn = () => Boolean(removes && group()?.out?.length);

  /* The names on the wheel. When the last one has been drawn, everyone comes back. */
  function left() {
    const g = group();
    if (!g) return [];
    const here = g.items.filter(n => !away(g).includes(n));
    if (here.length && here.every(n => drawn(g).includes(n))) restart();
    return here.filter(n => !drawn(g).includes(n));
  }
  function restart() {
    const g = group();
    if (!g) return;
    g.out = [];
    save();
  }

  /* One name per line. The same name twice becomes "Emma" and "Emma 2", so that no child drops out. */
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
    random, left, restart, isOff, state, hasDrawn,
    groups: () => groups,
    current: group,
    select(id) { current = id; store.set('arpoja:group', id); },
    removes: () => removes,
    toggleRemoves() { removes = !removes; store.set('arpoja:removes', removes); },
    take(name) {
      if (!removes) return;
      const g = group();
      if (!g) return;
      if (!(g.out ?? []).includes(name)) g.out = [...(g.out ?? []), name];
      save();
    },
    /* By hand: off the wheel for today, or back on it */
    toggle(name) {
      const g = group(), off = isOff(name), others = away(g).filter(n => n !== name);
      g.away = off ? others : [...others, name];
      g.awayOn = today();
      if (off) g.out = (g.out ?? []).filter(n => n !== name);
      save();
    },
    /* Saves an edited group, or a new one when id is null. A group left without names is removed. */
    write(id, name, text) {
      const items = parse(text);
      const old = groups.find(g => g.id === id);
      const title = name.trim().slice(0, 16) || old?.name || (groups.length ? `Ryhmä ${groups.length + 1}` : 'Ryhmä');
      if (!items.length) {
        groups = groups.filter(g => g !== old);
      } else if (old) {
        Object.assign(old, {
          name: title,
          items,
          out: (old.out ?? []).filter(n => items.includes(n)),
          away: (old.away ?? []).filter(n => items.includes(n))
        });
      } else {
        id = `g${Date.now()}`;
        groups = [...groups, { id, name: title, items, out: [] }];
      }
      if (items.length) { current = id; store.set('arpoja:group', id); }
      save();
    }
  };
})();
