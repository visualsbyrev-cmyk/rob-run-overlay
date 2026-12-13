'use strict';
// Download page helpers. Without JavaScript every download link still goes to the latest release page.
// With it: point the button straight at the Setup .exe of the latest release, show its version and size,
// link the portable .exe and show the total download count. Anything from the API goes in as textContent
// or a checked https://github.com/... URL, never as HTML. Any failure (offline, rate limit) keeps the
// fallback links and hides the numbers.
(() => {
  const REPO = 'visualsbyrev-cmyk/rob-run-overlay';
  const API = 'https://api.github.com/repos/' + REPO;
  const DL_PREFIX = 'https://github.com/' + REPO + '/releases/download/';
  const SETUP_RE = /^Rob-Run-Overlay-Setup-.*\.exe$/;
  const PORTABLE_RE = /Portable.*\.exe$/i;
  const CACHE_KEY = 'rro-site-v1';
  const CACHE_MS = 15 * 60 * 1000; // GitHub allows 60 API calls an hour per visitor: don't spend them on reloads

  const $ = id => document.getElementById(id);
  const show = (el, text) => { if (el) { el.textContent = text; el.hidden = false; } };

  // ---------- GitHub API ----------
  async function getJSON(url) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json' }, signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  const dlUrl = u => (typeof u === 'string' && u.startsWith(DL_PREFIX) && !/[\s"'<>]/.test(u) ? u : null);
  const asset = (rel, re) => {
    const a = Array.isArray(rel && rel.assets) ? rel.assets.find(x => x && typeof x.name === 'string' && re.test(x.name) && dlUrl(x.browser_download_url)) : null;
    return a ? { name: a.name.slice(0, 120), url: a.browser_download_url, size: Number(a.size) || 0 } : null;
  };
  function readLatest(rel) {
    const setup = asset(rel, SETUP_RE);
    if (!setup) return null;
    const tag = typeof rel.tag_name === 'string' ? rel.tag_name.trim().slice(0, 32) : '';
    return { tag, setup, portable: asset(rel, PORTABLE_RE) };
  }
  function countDownloads(list) {
    if (!Array.isArray(list)) return null;
    let n = 0;
    for (const rel of list) {
      for (const a of (rel && Array.isArray(rel.assets) ? rel.assets : [])) {
        if (a && typeof a.name === 'string' && /\.exe$/i.test(a.name) && Number.isFinite(a.download_count)) n += a.download_count;
      }
    }
    return n;
  }

  // ---------- small cache, so reloads don't eat the rate limit ----------
  function cacheGet() {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      return c && Date.now() - c.t < CACHE_MS && Date.now() >= c.t ? c : null;
    } catch { return null; }
  }
  function cachePut(c) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...c, t: Date.now() })); } catch { /* private mode: fine */ }
  }

  // ---------- page ----------
  const mb = bytes => {
    const m = bytes / 1048576;
    return (m >= 10 ? Math.round(m) : Math.round(m * 10) / 10) + ' MB';
  };
  function applyLatest(L) {
    if (!L || !L.setup || !dlUrl(L.setup.url)) return; // checked again: the cache is shared with other pages on github.io
    for (const id of ['dl', 'dl2']) { const b = $(id); if (b) b.href = L.setup.url; }
    if (L.tag) show($('fp-ver'), L.tag);
    if (L.setup.size) show($('fp-size'), mb(L.setup.size));
    show($('setup-name'), L.setup.name);
    const p = $('dl-portable');
    if (p && L.portable && dlUrl(L.portable.url)) {
      p.href = L.portable.url;
      if (L.portable.size) show($('dl-portable-size'), '(' + mb(L.portable.size) + ', no install)');
    }
  }
  function applyCount(n) {
    if (!Number.isFinite(n) || n < 1) return;
    show($('fp-count'), n.toLocaleString('en-US') + (n === 1 ? ' download' : ' downloads'));
  }

  async function release() {
    const c = cacheGet();
    if (c) { applyLatest(c.latest); applyCount(c.count); return; }
    const [latest, list] = await Promise.allSettled([getJSON(API + '/releases/latest'), getJSON(API + '/releases?per_page=100')]);
    const L = latest.status === 'fulfilled' ? readLatest(latest.value) : null;
    const n = list.status === 'fulfilled' ? countDownloads(list.value) : null;
    applyLatest(L);
    applyCount(n);
    if (L && n != null) cachePut({ latest: L, count: n }); // only cache a full answer
  }

  // ---------- screenshot viewer: links open the image itself without JS ----------
  function lightbox() {
    const dlg = $('lb'), img = $('lb-img'), x = $('lb-x');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a.zoom');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      const src = a.querySelector('img');
      img.src = a.getAttribute('href');
      img.alt = src ? src.alt : '';
      dlg.showModal();
    });
    const close = () => { if (dlg.open) dlg.close(); };
    x.addEventListener('click', close);
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target === img) close(); });
    dlg.addEventListener('close', () => { img.removeAttribute('src'); });
  }

  const start = () => { lightbox(); release().catch(() => { /* keep the fallback links */ }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
