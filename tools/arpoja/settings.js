/* Arpoja — the teacher's view behind the settings button: which list is on the wheel, who is away, editing the lists */
window.ArpojaSettings = onClose => {
  const $ = id => document.getElementById(id);
  const Lists = window.ArpojaLists;
  const root = $('lists'), tabs = $('list-tabs'), body = $('list-body'), text = $('list-text'), title = $('list-title');
  let editing = false;

  const icon = path => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
  const PERSON = '<circle cx="12" cy="8" r="4.2"/><path d="M4.5 20.5c.6-4.4 3.6-6.3 7.5-6.3s6.9 1.9 7.5 6.3"/>';
  const TICK = '<path d="M5 12.5l4.6 4.6L19 7.5"/>';

  function button(label, className, onClick) {
    const b = document.createElement('button');
    b.className = className;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }
  const row = (className, ...children) => {
    const el = document.createElement('div');
    el.className = className;
    el.append(...children);
    return el;
  };
  const pressed = (b, on) => { b.setAttribute('aria-pressed', on); return b; };

  function renderTabs() {
    const tab = (id, label) => pressed(button(label, 'chip', () => { Lists.select(id); render(); }), id === Lists.current());
    const names = tab('names', 'Nimet');
    names.insertAdjacentHTML('afterbegin', icon(PERSON));
    const plus = button('', 'chip', () => { Lists.add(); edit(); });
    plus.innerHTML = icon('<path d="M12 5v14M5 12h14"/>');
    plus.setAttribute('aria-label', 'Uusi lista');
    tabs.replaceChildren(names, tab('numbers', '1 2 3'), tab('letters', 'A B C'), ...Lists.own().map(l => tab(l.id, l.name)), plus);
  }

  /* Names and own lists: tap a name when the child is away; the tick shows and changes whose turn has been */
  function itemsView() {
    const isNames = Lists.current() === 'names', away = isNames ? Lists.away() : [];
    const grid = row('items', ...Lists.items().map(item => {
      const name = button(item, 'item-name', () => { if (isNames) { Lists.toggleAway(item); render(); } });
      if (isNames) pressed(name, away.includes(item)).setAttribute('aria-label', `${item}, poissa`);
      const el = row('item', name);
      el.classList.toggle('is-away', away.includes(item));
      if (Lists.isInTurn()) {
        const done = pressed(button('', 'item-done', () => { Lists.toggleDone(item); render(); }), Lists.isDone(item));
        done.innerHTML = icon(TICK);
        done.setAttribute('aria-label', `${item}, vuoro ollut`);
        el.append(done);
      }
      return el;
    }));
    if (!isNames) return [grid];
    const here = document.createElement('p');
    here.className = 'here';
    here.innerHTML = `${icon(PERSON)}<span>${Lists.present().length} / ${Lists.items().length}</span>`;
    return [here, grid];
  }

  function numbersView() {
    const { from, to } = Lists.numbers();
    const preset = max => pressed(button(`1–${max}`, 'chip', () => { Lists.setNumbers(1, max); render(); }), from === 1 && to === max);
    const digit = which => {
      const el = document.createElement('div');
      el.className = 'range-digit';
      el.tabIndex = 0;
      el.setAttribute('role', 'spinbutton');
      el.setAttribute('aria-label', which === 'from' ? 'Pienin' : 'Suurin');
      const show = () => {
        const n = Lists.numbers();
        for (const [d, k] of [[a, 'from'], [b, 'to']]) { if (d) { d.textContent = n[k]; d.setAttribute('aria-valuenow', n[k]); } }
      };
      const move = by => {
        const n = { ...Lists.numbers() }, old = n[which];
        n[which] += by;
        Lists.setNumbers(n.from, n.to, which);
        if (Lists.numbers()[which] !== old) Sound.tick();
        show();
      };
      let drag = null;
      el.addEventListener('pointerdown', e => { if (!drag) { drag = { id: e.pointerId, y: e.clientY }; el.setPointerCapture(e.pointerId); } });
      el.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        const steps = Math.trunc((drag.y - e.clientY) / 30);
        if (steps) { drag.y -= steps * 30; move(steps); }
      });
      const end = e => { if (drag?.id === e.pointerId) { drag = null; render(); } };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('keydown', e => { const s = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); move(s); } });
      el.textContent = Lists.numbers()[which];
      el.setAttribute('aria-valuenow', Lists.numbers()[which]);
      return el;
    };
    const a = digit('from'), b = digit('to');
    return [row('presets', preset(6), preset(10), preset(20)), row('range', a, '–', b)];
  }

  function lettersView() {
    const now = Lists.items(), { ALPHABET, VOWELS } = Lists;
    const same = list => list.length === now.length && list.every(l => now.includes(l));
    const preset = (label, list) => pressed(button(label, 'chip', () => { Lists.setLetters(list); render(); }), same(list));
    return [
      row('presets', preset('A–Ö', ALPHABET), preset('Vokaalit', VOWELS), preset('Konsonantit', ALPHABET.filter(l => l !== 'Å' && !VOWELS.includes(l)))),
      row('letters', ...ALPHABET.map(l => pressed(button(l, 'chip', () => {
        Lists.setLetters(now.includes(l) ? now.filter(x => x !== l) : [...now, l]);
        render();
      }), now.includes(l))))
    ];
  }

  function render() {
    const id = Lists.current();
    renderTabs();
    root.classList.toggle('is-editing', editing);
    if (editing) return;
    body.replaceChildren(...(id === 'numbers' ? numbersView() : id === 'letters' ? lettersView() : itemsView()));
    $('list-edit').hidden = id === 'numbers' || id === 'letters';
    pressed($('in-turn'), Lists.isInTurn());
    $('new-round').hidden = !Lists.isInTurn();
  }

  function edit() {
    editing = true;
    const own = Lists.own().find(l => l.id === Lists.current());
    title.hidden = !own;
    title.value = own?.name ?? '';
    text.value = Lists.items().join('\n');
    render();
    text.focus();
  }
  function saveEdit() {
    if (!editing) return;
    editing = false;
    Lists.write(text.value, title.value);
    document.activeElement?.blur();
    render();
  }

  $('list-edit').addEventListener('click', edit);
  $('list-save').addEventListener('click', saveEdit);
  $('list-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text.value); } catch { text.select(); document.execCommand('copy'); }
    $('list-copy').classList.add('is-done');
    setTimeout(() => $('list-copy').classList.remove('is-done'), 1200);
  });
  UI.hold.add($('list-clear'), 1000, () => { text.value = ''; });
  $('in-turn').addEventListener('click', () => { Lists.toggleInTurn(); render(); });
  UI.hold.add($('new-round'), 600, () => { Lists.newRound(); render(); });
  $('lists-close').addEventListener('click', () => { close(); onClose(); });

  function close() {
    saveEdit();
    root.hidden = true;
  }
  return {
    open(id) {
      if (id) Lists.select(id);
      UI.shield();
      root.hidden = false;
      if (Lists.current() === 'names' && !Lists.items().length) edit(); else render();
    },
    close: () => { if (!root.hidden) close(); }
  };
};
