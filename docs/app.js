(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Header border on scroll ---------- */
  const header = $('.site-header');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Theme switch ---------- */
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === t)));
    try { localStorage.setItem('kanso-site-theme', t); } catch (e) {}
  }
  $$('[data-theme-set]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeSet)));
  setTheme(document.documentElement.dataset.theme || 'light');

  /* ---------- Ensō focus timer ---------- */
  const enso = $('#enso');
  const ring = $('#enso-ring');
  const timeEl = $('#enso-time');
  const modeEl = $('#enso-mode');
  const toggleBtn = $('#enso-toggle');
  const C = 2 * Math.PI * 200;
  const TOTAL = 25 * 60;
  const START = 18 * 60 + 40;
  let left = START;
  let running = true;
  let timer = null;

  ring.style.strokeDasharray = `${C}`;
  function draw() {
    const m = Math.floor(left / 60);
    const s = left % 60;
    timeEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    // A small fixed gap keeps the ring open like an ensō brush stroke
    const gap = C * 0.045;
    ring.style.strokeDashoffset = `${gap + (C - gap) * (1 - left / TOTAL)}`;
    enso.classList.toggle('paused', !running);
    modeEl.textContent = left === 0 ? 'Time for a break' : running ? 'Focusing' : 'Paused';
    toggleBtn.textContent = running ? 'Pause' : 'Resume';
  }
  function tick() {
    if (!running) return;
    left = Math.max(0, left - 1);
    if (left === 0) running = false;
    draw();
  }
  function startClock() {
    clearInterval(timer);
    timer = setInterval(tick, 1000);
  }
  toggleBtn.addEventListener('click', () => {
    if (left === 0) left = TOTAL;
    running = !running;
    draw();
  });
  $('#enso-reset').addEventListener('click', () => {
    left = TOTAL;
    running = true;
    draw();
    startClock();
  });
  draw();
  startClock();

  /* ---------- Command palette ---------- */
  const toastEl = $('#palette-toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastEl.textContent = ''), 3500);
  }
  const go = (id) => document.getElementById(id).scrollIntoView({ block: 'start' });

  const commands = [
    { group: 'Actions', label: 'Start a focus session', hint: '25 min', run: () => { left = TOTAL; running = true; draw(); startClock(); go('main'); toast('Focus session started. 25 minutes on the clock.'); } },
    { group: 'Actions', label: 'Pause focus session', hint: 'Timer', run: () => { running = false; draw(); toast('Focus session paused.'); } },
    { group: 'Actions', label: 'Switch to dark theme', hint: 'Theme', run: () => { setTheme('dark'); toast('Dark theme on.'); } },
    { group: 'Actions', label: 'Switch to OLED theme', hint: 'Theme', run: () => { setTheme('oled'); toast('OLED theme on.'); } },
    { group: 'Actions', label: 'Switch to light theme', hint: 'Theme', run: () => { setTheme('light'); toast('Light theme on.'); } },
    { group: 'Go to', label: 'Download Kanso', hint: 'Chrome, Edge, Firefox', run: () => go('download') },
    { group: 'Go to', label: 'Features', hint: 'Section', run: () => go('features') },
    { group: 'Go to', label: 'Sticky notes guide', hint: 'Guide', run: () => (location.href = 'docs.html#sticky') },
    { group: 'Go to', label: 'Work routines guide', hint: 'Guide', run: () => (location.href = 'docs.html#routines') },
    { group: 'Go to', label: 'Privacy', hint: 'Section', run: () => go('privacy') },
    { group: 'Go to', label: 'Privacy policy', hint: 'privacy.html', run: () => (location.href = 'privacy.html') },
    { group: 'Go to', label: 'Source code on GitHub', hint: 'github.com', run: () => (location.href = 'https://github.com/devamigo000/kanso-productivity-extension') },
  ];

  function fuzzy(q, text) {
    q = q.toLowerCase();
    text = text.toLowerCase();
    let i = 0;
    for (const ch of text) if (ch === q[i]) i++;
    return i === q.length;
  }

  function makePalette(root, { onDone } = {}) {
    const uid = root.id;
    root.innerHTML = `
      <input class="palette-input" type="text" placeholder="Search features and actions..." aria-label="Search commands" role="combobox" aria-expanded="true" aria-controls="${uid}-list" autocomplete="off" spellcheck="false">
      <ul class="palette-list" id="${uid}-list" role="listbox"></ul>
      <div class="palette-foot"><span>↑↓ to move</span><span>Enter to run</span>${onDone ? '<span>Esc to close</span>' : ''}</div>`;
    const input = $('input', root);
    const list = $('ul', root);
    let matches = [];
    let sel = 0;

    function render() {
      const q = input.value.trim();
      matches = commands.filter((c) => !q || fuzzy(q, c.label));
      sel = Math.min(sel, Math.max(0, matches.length - 1));
      list.innerHTML = '';
      if (!matches.length) {
        const empty = document.createElement('li');
        empty.className = 'palette-empty';
        empty.textContent = `No commands match "${q}". Try "focus" or "theme".`;
        list.appendChild(empty);
        input.removeAttribute('aria-activedescendant');
        return;
      }
      let group = '';
      matches.forEach((c, i) => {
        if (c.group !== group) {
          group = c.group;
          const g = document.createElement('li');
          g.className = 'palette-group';
          g.setAttribute('role', 'presentation');
          g.textContent = group;
          list.appendChild(g);
        }
        const li = document.createElement('li');
        li.className = 'palette-item';
        li.id = `${uid}-opt-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(i === sel));
        li.innerHTML = `<span></span><small></small>`;
        li.firstChild.textContent = c.label;
        li.lastChild.textContent = c.hint;
        li.addEventListener('mousemove', () => { if (sel !== i) { sel = i; mark(); } });
        li.addEventListener('click', () => runAt(i));
        list.appendChild(li);
      });
      mark();
    }
    function mark() {
      $$('.palette-item', list).forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
      const cur = $(`#${uid}-opt-${sel}`, list);
      if (cur) {
        input.setAttribute('aria-activedescendant', cur.id);
        // Scroll only the list. scrollIntoView would also scroll the page, which jumped
        // visitors down to the inline palette as soon as the page loaded.
        if (cur.offsetTop < list.scrollTop) list.scrollTop = cur.offsetTop;
        else if (cur.offsetTop + cur.offsetHeight > list.scrollTop + list.clientHeight)
          list.scrollTop = cur.offsetTop + cur.offsetHeight - list.clientHeight;
      }
    }
    function runAt(i) {
      const c = matches[i];
      if (!c) return;
      if (onDone) onDone();
      c.run();
      input.value = '';
      sel = 0;
      render();
    }
    input.addEventListener('input', () => { sel = 0; render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, matches.length); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + matches.length) % Math.max(1, matches.length); mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); runAt(sel); }
      else if (e.key === 'Escape' && onDone) { e.preventDefault(); onDone(); }
    });
    render();
    return { input, reset: () => { input.value = ''; sel = 0; render(); } };
  }

  makePalette($('#inline-palette'));

  const modal = $('#palette-modal');
  let lastFocus = null;
  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  const modalPalette = makePalette($('#modal-palette'), { onDone: closeModal });
  function openModal() {
    lastFocus = document.activeElement;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    modalPalette.reset();
    modalPalette.input.focus();
  }
  modal.addEventListener('mousedown', (e) => { if (e.target === modal) closeModal(); });
  modal.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { e.preventDefault(); modalPalette.input.focus(); }
  });
  $$('[data-open-palette]').forEach((b) => b.addEventListener('click', openModal));
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'k') {
      e.preventDefault();
      modal.classList.contains('open') ? closeModal() : openModal();
    }
  });

  /* ---------- Download: install tabs, suggest the visitor's browser ---------- */
  const tabs = $$('.install-tabs [role="tab"]');
  function selectTab(tab, focus) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        selectTab(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true);
      }
    });
  });
  const ua = navigator.userAgent;
  const mine = /Edg\//.test(ua) ? 'edge' : /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : null;
  if (mine && tabs.length) {
    selectTab(document.getElementById(`tab-${mine}`));
    const btn = $(`[data-dl="${mine}"]`);
    if (btn) btn.closest('.browser').classList.add('suggested');
  }
  // Show the matching steps when someone downloads
  $$('[data-dl]').forEach((a) => a.addEventListener('click', () => {
    const t = document.getElementById(`tab-${a.dataset.dl}`);
    if (t) selectTab(t);
  }));

  // Mac users see Cmd in the header hint
  if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    const first = $('.kbd-hint kbd');
    if (first) first.textContent = '⌘';
  }
})();
