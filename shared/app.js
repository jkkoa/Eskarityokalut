/* Eskarityökalut — the shell: hub tiles, moving between the hub and the tools, and picking up a running timer */
(() => {
  const TOOLS = [
    { id: 'ajastin', name: 'Ajastin', tool: window.Ajastin },
    { id: 'arpoja', name: 'Arpoja', tool: window.Arpoja },
    { id: 'aanimittari', name: 'Äänimittari', tool: window.Aanimittari }
  ];
  const hub = document.getElementById('hub');
  let open = null;

  function show(entry) {
    open?.tool.close();
    open = entry;
    hub.classList.toggle('is-on', !entry);
    for (const t of TOOLS) document.getElementById(t.id).classList.toggle('is-on', t === entry);
    entry?.tool.open();
  }

  for (const entry of TOOLS) {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.innerHTML = `${window.HubIcons[entry.id]}<span>${entry.name}</span>`;
    tile.addEventListener('click', () => { UI.shield(); show(entry); });
    hub.append(tile);
  }
  for (const button of document.querySelectorAll('[data-home]')) button.addEventListener('click', () => { UI.shield(); show(null); });

  const FORGET_AFTER_MS = 10 * 60 * 1000;
  show(RunningTimer.restore(FORGET_AFTER_MS) ? TOOLS[0] : null);
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-ready')));

  UI.registerServiceWorker(() => !open);
})();
