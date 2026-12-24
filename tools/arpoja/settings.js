/* Arpoja — the teacher's card behind the settings button: which group is on the wheel, who is off it, editing a group */
window.ArpojaSettings = () => {
  const $ = id => document.getElementById(id);
  const Lists = window.ArpojaLists;
  const tabs = $('group-tabs'), names = $('group-names'), title = $('group-title'), text = $('group-text');
  let editing = false, editId = null;

  function button(label, pressed, onClick) {
    const b = document.createElement('button');
    b.textContent = label;
    b.setAttribute('aria-pressed', pressed);
    b.addEventListener('click', onClick);
    return b;
  }

  function render() {
    $('wheel-card').classList.toggle('is-editing', editing);
    if (editing) return;
    const now = Lists.current();
    const plus = $('group-add');
    tabs.replaceChildren(...Lists.groups().map(g => button(g.name, g === now, () => { Lists.select(g.id); render(); })), plus);
    names.replaceChildren(...now.items.map(n => button(n, !Lists.isOff(n), () => { Lists.toggle(n); render(); })));
    $('removes').setAttribute('aria-checked', Lists.removes());
  }

  function edit(group) {
    editing = true;
    editId = group?.id ?? null;
    title.value = group?.name ?? '';
    text.value = group?.items.join('\n') ?? '';
    $('group-delete').hidden = !group;
    render();
    (group ? text : title).focus({ preventScroll: true });
  }
  function saveEdit() {
    if (!editing) return;
    editing = false;
    document.activeElement?.blur();
    Lists.write(editId, title.value, text.value);
  }
  const show = () => { if (Lists.current()) render(); else edit(null); };

  $('group-add').addEventListener('click', () => edit(null));
  $('group-edit').addEventListener('click', () => edit(Lists.current()));
  $('group-save').addEventListener('click', () => { saveEdit(); show(); });
  UI.hold.add($('group-delete'), 1000, () => { text.value = ''; saveEdit(); show(); });
  $('removes').addEventListener('click', () => { Lists.toggleRemoves(); render(); });

  return { open: show, close: saveEdit };
};
