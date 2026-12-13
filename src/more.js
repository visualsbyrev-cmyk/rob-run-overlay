'use strict';
// More tab: log-off checklist, wipe history and Kefir's patch notes.
// Anything typed by the user or fetched from Steam goes in through textContent or input.value, never raw innerHTML.
(() => {
  const LOGOFF = [
    { id: 'harvest', t: 'Harvest every grow table.' },
    { id: 'sell', t: "Sell what you're carrying.", d: "Don't log off holding cargo." },
    { id: 'launder', t: 'Launder all dirty cash.' },
    { id: 'trunk', t: 'Nothing left in your car trunk.' },
    { id: 'racks', t: 'Put cargo and plants on racks.', d: 'Items on the ground despawn.' },
    { id: 'fuses', t: 'Fuses in every building, grow room and lab first.' },
    { id: 'alarm', t: 'Alarm armed.' },
    { id: 'timers', t: 'Start your grow, lab and bench timers.', d: 'So you know when to come back.' },
    { id: 'leave', t: 'Leave Looty Bay before logging off.', d: 'Quitting inside the city loses your gear.' },
    { id: 'lastday', t: 'Last day of the wipe: no big upgrades.', g: 'Day 7' }
  ];
  const NOTES_MAX = 8;
  const NOTES_TIMEOUT = 20000;

  let root = null;
  const q = s => root.querySelector(s);

  // ---------- 1. log-off checklist ----------
  let ticks = {};
  const loadTicks = () => {
    const v = RR.store.get('mo-logoff', {});
    ticks = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  };
  const doneCount = () => LOGOFF.filter(i => ticks[i.id]).length;

  function syncLogoff() {
    for (const i of LOGOFF) {
      const li = q('#mo-i-' + i.id);
      const on = !!ticks[i.id];
      li.classList.toggle('done', on);
      li.querySelector('input').checked = on;
    }
    const n = doneCount(), all = n === LOGOFF.length;
    const c = q('#mo-lcount');
    c.textContent = `${n}/${LOGOFF.length}`;
    c.classList.toggle('dim', !all);
    q('#mo-clear').hidden = !all;
  }

  let backKey = '';
  function updateBack() {
    const next = RR.timers.all().filter(t => t.id !== 'city' && t.left > 0).sort((a, b) => a.left - b.left)[0] || null;
    const key = next ? next.id + '|' + RR.dur(next.left) + '|' + next.label : 'none';
    if (key === backKey) return;
    backKey = key;
    const box = q('#mo-back');
    box.classList.toggle('mo-none', !next);
    q('#mo-back-a').textContent = next ? 'Come back in ' : 'No timers running. ';
    q('#mo-back-t').textContent = next ? RR.dur(next.left) : '';
    q('#mo-back-l').textContent = next ? ` (${String(next.label || next.id)})` : 'Start them on the Timers tab.';
  }

  // ---------- 2. wipe history ----------
  let hist = [];
  const loadHist = () => {
    const v = RR.store.get('mo-history', []);
    hist = Array.isArray(v) ? v.filter(e => e && typeof e === 'object' && e.id != null) : [];
  };
  const saveHist = () => RR.store.set('mo-history', hist);
  const findEntry = id => hist.find(e => String(e.id) === String(id));

  const toTime = v => {
    if (v == null || v === '') return NaN;
    if (typeof v === 'number') return v;
    // "YYYY-MM-DD" alone parses as UTC; add a time so it is read as local
    return new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00' : v).getTime();
  };
  const sortKey = e => [e.at, e.cleared, e.opened, e.id].map(toTime).find(Number.isFinite) || 0;
  const thisYear = new Date().getFullYear();
  function fmtDate(v, withTime) {
    const t = toTime(v);
    if (!Number.isFinite(t)) return '';
    const d = new Date(t), o = { day: 'numeric', month: 'short' };
    if (d.getFullYear() !== thisYear) o.year = 'numeric';
    if (withTime) { o.hour = 'numeric'; o.minute = '2-digit'; }
    return d.toLocaleString(undefined, o);
  }
  // each date stays on one line; the range wraps at the arrow
  function rangeHTML(e) {
    const nw = s => `<span class="mo-nw">${RR.esc(s)}</span>`;
    const a = fmtDate(e.opened, true), b = fmtDate(e.at, true);
    if (a && b) return `${nw(a)} → ${nw(b)}`;
    if (b) return `Cleared ${nw(b)}`;
    if (a) return `Opened ${nw(a)}`;
    return 'Date not set';
  }
  const parseYears = s => {
    s = String(s || '').trim();
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
  };
  const parseMoney = s => {
    const m = String(s || '').replace(/[\s$,]/g, '').match(/^(-?\d*\.?\d+)([kKmM]?)$/);
    if (!m) return null;
    const n = Number(m[1]) * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] || 1);
    return Number.isFinite(n) ? Math.round(n) : null;
  };
  const showMoney = n => (n == null ? '' : RR.money(n));

  function entryHTML(e) {
    const id = RR.esc(e.id);
    const manual = !!e.manual;
    const steps = Number.isFinite(e.done) && Number.isFinite(e.total) && e.total > 0
      ? `<span class="chip dim">${RR.esc(e.done)}/${RR.esc(e.total)} steps</span>` : '';
    const top = manual
      ? `<div class="grid2 mo-dates">
          <label class="mo-f"><span class="cap">Opened</span><input type="date" data-f="opened"></label>
          <label class="mo-f"><span class="cap">Cleared</span><input type="date" data-f="cleared"></label>
        </div>`
      : `<div class="mo-wtop"><span class="mo-range">${rangeHTML(e)}</span>${steps}</div>`;
    return `<div class="plate mo-wipe" data-id="${id}">
      ${manual ? '<span class="cap mo-past">Past wipe</span>' : ''}
      ${top}
      <div class="grid2">
        <label class="mo-f"><span class="cap">Years earned</span><input type="number" data-f="years" min="0" step="1" inputmode="numeric" placeholder="0"></label>
        <label class="mo-f"><span class="cap">Money made</span><input type="text" data-f="money" inputmode="decimal" placeholder="$0" maxlength="16"></label>
      </div>
      <label class="mo-f"><span class="cap">Note</span><input type="text" data-f="note" maxlength="120" placeholder="Base, crew, what went wrong…"></label>
      <div class="mo-wfoot">
        <button type="button" class="warn" data-act="del">Delete</button>
        <span class="mo-cf" hidden><span class="mo-cfq">Delete this wipe?</span><button type="button" class="warn" data-act="yes">Delete</button><button type="button" data-act="no">Cancel</button></span>
      </div>
    </div>`;
  }

  function renderHist() {
    const box = q('#mo-hlist');
    const list = hist.slice().sort((a, b) => sortKey(b) - sortKey(a));
    if (!list.length) {
      box.innerHTML = '<p class="keep mo-empty"><span class="mk">No wipes yet</span>Wipes you clear with New wipe show up here.</p>';
    } else {
      box.innerHTML = list.map(entryHTML).join('');
      // values go in as properties, so typed text is never parsed as HTML
      for (const card of box.querySelectorAll('.mo-wipe')) {
        const e = findEntry(card.dataset.id);
        if (!e) continue;
        const set = (f, v) => { const el = card.querySelector(`[data-f="${f}"]`); if (el) el.value = v; };
        set('years', e.years == null ? '' : String(e.years));
        set('money', showMoney(e.money));
        set('note', e.note || '');
        set('opened', /^\d{4}-\d{2}-\d{2}/.test(e.opened || '') ? e.opened.slice(0, 10) : '');
        set('cleared', /^\d{4}-\d{2}-\d{2}$/.test(e.cleared || '') ? e.cleared : '');
      }
    }
    renderTotals();
  }

  function renderTotals() {
    let years = 0, best = null;
    for (const e of hist) {
      if (Number.isFinite(e.years)) {
        years += e.years;
        if (e.years > 0 && (!best || e.years > best.years)) best = e;
      }
    }
    q('#mo-t-n').textContent = String(hist.length);
    q('#mo-t-y').textContent = years.toLocaleString('en-US');
    q('#mo-t-b').textContent = best ? `${best.years} yrs` : '–';
    q('#mo-t-bd').textContent = best ? (fmtDate(best.at || best.cleared || best.opened, false) || 'Date not set') : 'most years';
  }

  function addEntry(e) {
    if (findEntry(e.id)) return;
    hist.push(e);
    saveHist();
    renderHist();
  }

  // ---------- 3. patch notes ----------
  let nState = 'idle', nBusy = false, nData = null, nErr = '';

  function friendly(msg) {
    msg = String(msg || '');
    if (/unavailable/.test(msg)) return 'Patch notes only load in the desktop app.';
    if (/No handler registered/i.test(msg)) return "This version can't fetch patch notes yet.";
    if (/timed? ?out|reach Steam|ETIMEDOUT|ENOTFOUND|ECONN|EAI_AGAIN|net::|network|fetch|offline/i.test(msg)) return "Couldn't reach Steam. Check your connection, then Refresh.";
    if (/Steam answered/i.test(msg)) return "Steam didn't answer properly. Try Refresh in a bit.";
    return "Couldn't load patch notes right now. Try Refresh in a bit.";
  }
  function cleanItems(items) {
    return items.filter(i => i && typeof i === 'object').slice(0, NOTES_MAX).map(i => ({
      title: String(i.title || 'Untitled update').trim().slice(0, 200),
      date: Number(i.date),
      url: typeof i.url === 'string' && /^https:\/\//i.test(i.url) ? i.url : '',
      text: String(i.text || '').replace(/\s+/g, ' ').trim().slice(0, 700)
    }));
  }
  function ago(t) {
    if (!Number.isFinite(t) || t <= 0) return '';
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'Updated just now';
    if (m < 60) return `Updated ${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `Updated ${h} h ago`;
    return 'Updated ' + fmtDate(t, false);
  }
  let agoText = null;
  function updateAgo() {
    let t = '';
    if (nState === 'off') t = '';
    else if (nBusy) t = nData ? 'Refreshing…' : '';
    else if (nData) t = [ago(nData.fetchedAt), nErr ? "Couldn't refresh" : ''].filter(Boolean).join(' · ');
    if (t === agoText) return;
    agoText = t;
    const el = q('#mo-nago');
    el.textContent = t;
    el.hidden = !t;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function note(head, text, cls) {
    const p = el('p', 'keep' + (cls ? ' ' + cls : ''));
    p.append(el('span', 'mk', head), document.createTextNode(text));
    return p;
  }

  function renderNotes() {
    const body = q('#mo-nbody');
    const btn = q('#mo-nref');
    btn.hidden = nState === 'off';
    btn.disabled = nBusy;
    btn.textContent = nBusy ? 'Loading…' : 'Refresh';
    body.textContent = '';
    if (nState === 'off') {
      body.append(note('Off', 'Patch notes are turned off in settings.', 'mo-off'));
    } else if (nState === 'idle' || (nState === 'loading' && !nData)) {
      body.append(el('p', 'sub mo-wait', "Loading Kefir's patch notes from Steam…"));
    } else if (nState === 'error') {
      const box = el('div', 'plate mo-err');
      box.append(el('span', 'cap', 'No patch notes'), el('p', 'mo-errt', nErr || friendly('')));
      body.append(box);
    } else if (nData && !nData.items.length) {
      body.append(el('p', 'sub', 'No announcements from Kefir yet.'));
    } else if (nData) {
      for (const i of nData.items) {
        const card = el('article', 'plate mo-pn');
        card.append(el('h3', 'mo-pt', i.title));
        if (Number.isFinite(i.date) && i.date > 0) {
          card.append(el('span', 'cap mo-pd', new Date(i.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })));
        }
        if (i.text) card.append(el('p', 'mo-ex', i.text));
        if (i.url) {
          const a = el('a', 'mo-link', 'Read on Steam');
          a.href = i.url;
          a.target = '_blank';
          a.rel = 'noopener';
          card.append(a);
        }
        body.append(card);
      }
    }
    agoText = null;
    updateAgo();
  }

  function callNotes(force) {
    const api = RR.api;
    if (!api || typeof api.patchNotes !== 'function') return Promise.reject(new Error('unavailable'));
    let timer = 0;
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timed out')), NOTES_TIMEOUT); });
    // race subscribes to both, so a late rejection from either side is still handled
    return Promise.race([Promise.resolve().then(() => api.patchNotes(!!force)), timeout])
      .finally(() => clearTimeout(timer));
  }

  async function load(force) {
    if (!RR.prefs.patchNotes) { nState = 'off'; renderNotes(); return; }
    if (nBusy) return;
    if (!force && nState !== 'idle') return;
    nBusy = true;
    if (!nData) nState = 'loading';
    renderNotes();
    let res = null, err = '';
    try {
      res = await callNotes(force);
    } catch (e) {
      err = (e && e.message) || String(e);
    }
    nBusy = false;
    try {
      if (!RR.prefs.patchNotes) { nState = 'off'; return; }
      if (res && typeof res === 'object' && Array.isArray(res.items)) {
        const items = cleanItems(res.items);
        nErr = res.error ? friendly(res.error) : '';
        if (items.length || !res.error) {
          nData = { items, fetchedAt: Number(res.fetchedAt) || (res.error ? 0 : Date.now()) };
          nState = 'ok';
        } else {
          nState = nData ? 'ok' : 'error';
        }
      } else {
        nErr = friendly(err || 'bad response');
        nState = nData ? 'ok' : 'error';
      }
    } catch (e) {
      nErr = friendly('');
      nState = nData ? 'ok' : 'error';
    } finally {
      renderNotes();
    }
  }
  // fire and forget, but never leave a rejection unhandled
  const loadSafe = force => { load(force).catch(() => { nBusy = false; nState = nData ? 'ok' : 'error'; nErr = friendly(''); }); };

  // ---------- mount ----------
  function init() {
    root = document.getElementById('tab-more');
    if (!root) return;
    loadTicks();
    loadHist();

    root.innerHTML = `<div class="mo">
  <section class="mo-sec" aria-labelledby="mo-h1">
    <div class="mo-head"><span class="lab"><span class="pn" id="mo-h1">Log-off checklist</span></span><span class="chip dim mo-end" id="mo-lcount"></span></div>
    <div id="mo-clear" class="mo-clear" role="status" hidden><span class="mo-tick" aria-hidden="true"></span>All clear: safe to log off</div>
    <p id="mo-back" class="plate mo-back" aria-live="polite"><span id="mo-back-a"></span><b id="mo-back-t"></b><span id="mo-back-l"></span></p>
    <ul class="mo-list" id="mo-llist">${LOGOFF.map(i => `<li id="mo-i-${i.id}"><label><input type="checkbox" data-id="${i.id}"><span class="tx"><b>${RR.esc(i.t)}</b>${i.g ? `<em>${RR.esc(i.g)}</em>` : ''}${i.d ? `<span class="d">${RR.esc(i.d)}</span>` : ''}</span></label></li>`).join('')}</ul>
    <div class="btnrow mo-lfoot"><button type="button" id="mo-lreset">Reset</button><span class="fine">Separate from the wipe checklist.</span></div>
  </section>

  <section class="mo-sec" aria-labelledby="mo-h2">
    <div class="mo-head"><span class="lab"><span class="pn" id="mo-h2">Wipe history</span></span></div>
    <div class="plate mo-tot">
      <div><span class="cap">Wipes</span><b id="mo-t-n">0</b><small>logged</small></div>
      <div><span class="cap">Years</span><b id="mo-t-y">0</b><small>in total</small></div>
      <div><span class="cap">Best wipe</span><b id="mo-t-b">–</b><small id="mo-t-bd">most years</small></div>
    </div>
    <div class="btnrow mo-hadd"><button type="button" id="mo-hadd">Add a past wipe</button></div>
    <div id="mo-hlist" class="mo-hlist"></div>
  </section>

  <section class="mo-sec" aria-labelledby="mo-h3">
    <div class="mo-head"><span class="lab"><span class="pn" id="mo-h3">Patch notes</span></span><button type="button" id="mo-nref" class="mo-end">Refresh</button></div>
    <p id="mo-nago" class="sub mo-ago" hidden></p>
    <div id="mo-nbody" class="mo-nbody" aria-live="polite"></div>
    <p class="fine mo-src">Kefir's announcements on Steam.</p>
  </section>
</div>`;

    // log-off checklist
    q('#mo-llist').addEventListener('change', e => {
      const t = e.target;
      if (!t.matches('input[type=checkbox]')) return;
      if (t.checked) ticks[t.dataset.id] = 1; else delete ticks[t.dataset.id];
      RR.store.set('mo-logoff', ticks);
      syncLogoff();
    });
    q('#mo-lreset').addEventListener('click', () => {
      ticks = {};
      RR.store.set('mo-logoff', ticks);
      syncLogoff();
    });
    syncLogoff();
    updateBack();
    RR.on('timers', () => updateBack());

    // wipe history
    RR.on('wipe:new', d => {
      if (!d || d.at == null) return;
      addEntry({
        id: d.at, at: d.at, opened: typeof d.opened === 'string' ? d.opened : '',
        done: Number.isFinite(d.done) ? d.done : null, total: Number.isFinite(d.total) ? d.total : null,
        years: null, money: null, note: ''
      });
    });
    RR.on('wipe:undo', d => {
      if (!d || d.at == null) return;
      const n = hist.length;
      hist = hist.filter(e => e.id !== d.at);
      if (hist.length !== n) { saveHist(); renderHist(); }
    });
    q('#mo-hadd').addEventListener('click', () => {
      const id = Date.now();
      addEntry({ id, at: null, opened: '', cleared: '', done: null, total: null, years: null, money: null, note: '', manual: true });
      const card = q(`.mo-wipe[data-id="${id}"]`);
      if (card) { card.scrollIntoView({ block: 'nearest' }); const f = card.querySelector('input'); if (f) f.focus(); }
    });
    const hl = q('#mo-hlist');
    hl.addEventListener('change', e => {
      const t = e.target, f = t.dataset.f;
      const card = t.closest('.mo-wipe');
      if (!f || !card) return;
      const entry = findEntry(card.dataset.id);
      if (!entry) return;
      if (f === 'years') { entry.years = parseYears(t.value); t.value = entry.years == null ? '' : String(entry.years); }
      else if (f === 'money') { entry.money = parseMoney(t.value); t.value = showMoney(entry.money); }
      else if (f === 'note') entry.note = String(t.value).slice(0, 120);
      else if (f === 'opened' || f === 'cleared') entry[f] = /^\d{4}-\d{2}-\d{2}$/.test(t.value) ? t.value : '';
      saveHist();
      renderTotals();
    });
    hl.addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      const card = b && b.closest('.mo-wipe');
      if (!card) return;
      const del = card.querySelector('[data-act="del"]'), cf = card.querySelector('.mo-cf');
      if (b.dataset.act === 'del') { del.hidden = true; cf.hidden = false; cf.querySelector('[data-act="no"]').focus(); }
      else if (b.dataset.act === 'no') { cf.hidden = true; del.hidden = false; del.focus(); }
      else if (b.dataset.act === 'yes') {
        hist = hist.filter(x => String(x.id) !== card.dataset.id);
        saveHist();
        renderHist();
      }
    });
    renderHist();

    // patch notes: load the first time the tab opens (RR.boot emits 'tab' for the start tab too)
    nState = RR.prefs.patchNotes ? 'idle' : 'off';
    renderNotes();
    q('#mo-nref').addEventListener('click', () => loadSafe(true));
    RR.on('tab', n => {
      if (n !== 'more') return;
      updateBack();
      updateAgo();
      loadSafe(false);
    });
    RR.on('prefs', p => {
      const on = !!(p || RR.prefs).patchNotes;
      if (!on) { nState = 'off'; renderNotes(); return; }
      if (nState === 'off') {
        nState = nData ? 'ok' : 'idle';
        renderNotes();
        if (RR.tabs.current === 'more') loadSafe(false);
      }
    });
    if (RR.tabs.current === 'more') loadSafe(false);
  }

  RR.module('more', init);
  RR.tick(() => {
    if (!root || RR.tabs.current !== 'more') return;
    updateBack();
    updateAgo();
  });
  RR.report.more = () => ({
    logoffItems: LOGOFF.length,
    logoffDone: doneCount(),
    history: hist.length,
    notesState: nBusy && !nData ? 'loading' : nState
  });
})();
