'use strict';
// Research planner (top of the Info tab): pick something in the Shipments tree and see every step to it, what
// each costs, and the jail years and district level it needs. Steps you've researched can be ticked off.
// A node needing more jail years than you have is most likely one of the "?" boxes in your in-game tree.
// Data: window.RR_RESEARCH (research-data.js). Saved in RR.store 'rs'.
(() => {
  const esc = RR.esc, money = RR.money;
  const L = window.RR_RESEARCH || [];
  const BRANCHES = (window.RR_RESEARCH_BRANCHES || []).filter(b => L.some(n => n.branch === b));
  const byId = Object.fromEntries(L.map(n => [n.id, n]));
  const kids = {};
  for (const n of L) for (const a of n.after) (kids[a] = kids[a] || []).push(n.id);
  const ROMAN = ['', 'I', 'II', 'III'];

  const whole = (v, lo, hi, fb) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fb; };
  const s0 = RR.store.get('rs', {}) || {};
  const S = {
    target: byId[s0.target] ? s0.target : 'police-radio-car',
    jail: whole(s0.jail, 0, 5000, 0),
    lvl: [1, 2, 3].includes(s0.lvl) ? s0.lvl : 1,
    done: Array.isArray(s0.done) ? s0.done.filter(id => byId[id]) : [],
    branch: BRANCHES.includes(s0.branch) ? s0.branch : ''
  };
  const save = () => RR.store.set('rs', S);
  const isDone = id => S.done.includes(id);

  // everything that has to be researched to get id, prerequisites first
  function path(id) {
    const out = [], seen = new Set();
    const visit = x => {
      if (seen.has(x) || !byId[x]) return;
      seen.add(x);
      for (const a of byId[x].after) visit(a);
      out.push(byId[x]);
    };
    visit(id);
    return out;
  }
  const needsJail = n => n.jail > S.jail;
  const needsLvl = n => !!n.lvl && n.lvl > S.lvl;
  const reqChips = n => [
    n.jail ? `<span class="chip rs-req${needsJail(n) ? ' rs-no' : ''}" title="Jail years needed">${n.jail} yrs</span>` : '',
    n.lvl ? `<span class="chip rs-req${needsLvl(n) ? ' rs-no' : ''}" title="District level needed">Lvl ${n.lvl}</span>` : ''
  ].join('');
  const tierChip = n => (n.tier ? `<span class="chip dim rs-tier" title="Tier on the node">${ROMAN[n.tier]}</span>` : '');

  // ---- markup ----
  let root = null;
  const $ = s => root.querySelector(s);
  const options = () => BRANCHES.map(b => `<optgroup label="${esc(b)}">${L.filter(n => n.branch === b)
    .map(n => `<option value="${esc(n.id)}">${esc(n.n)}</option>`).join('')}</optgroup>`).join('');
  const html = () => `
    <div class="tl-head" id="rs-plan"><span class="lab"><span class="pn">Research planner</span></span><span class="pw">Shipments tree</span></div>
    <div class="plate rs-p">
      <label class="rs-f"><span class="cap">I want</span><select id="rs-target" aria-label="What you want to research">${options()}</select></label>
      <div class="rs-g2">
        <label class="rs-f"><span class="cap">Your jail years</span><input type="number" id="rs-jail" min="0" max="5000" step="1" inputmode="numeric" placeholder="0"></label>
        <label class="rs-f"><span class="cap">District level</span><select id="rs-lvl" aria-label="Your district level"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>
      </div>
      <div class="rs-sum" id="rs-sum" role="status" aria-live="polite"></div>
      <div class="rs-lh"><span class="cap">Steps</span><span class="cap rs-hint">Tick what you've researched</span></div>
      <ol class="rs-path" id="rs-path"></ol>
      <details class="rs-tree" id="rs-treebox">
        <summary><span class="rs-ts">Whole tree</span><span class="rs-tc" id="rs-tcount"></span></summary>
        <div class="btnrow rs-brs" id="rs-brs" role="group" aria-label="Branch">${BRANCHES.map(b => `<button type="button" data-br="${esc(b)}" aria-pressed="false">${esc(b)}</button>`).join('')}</div>
        <div id="rs-tree"></div>
      </details>
      <p class="fine rs-src">From fan wiki data (wikily.gg, robrunwiki.net), Dec 2026, not from Kefir; numbers can change with patches. Things that need more jail years than you have most likely show as "?" in your tree until then. Tiers outside cars follow rarity.</p>
    </div>`;

  function renderSummary(steps, t) {
    const left = steps.filter(n => !isDone(n.id));
    const research = left.reduce((s, n) => s + (n.r || 0), 0);
    const buy = t.b;
    const jailNeed = Math.max(0, ...left.map(n => n.jail || 0));
    const lvlNeed = Math.max(0, ...left.map(n => n.lvl || 0));
    const why = [];
    if (jailNeed > S.jail) why.push(`${jailNeed} jail years (you have ${S.jail})`);
    if (lvlNeed > S.lvl) why.push(`a level ${lvlNeed} district`);
    const hidden = left.filter(needsJail);
    const status = !left.length ? `<p class="rs-ok">All researched. ${buy != null ? `Buy it for ${esc(money(buy))} on the Black Market.` : ''}</p>`
      : why.length ? `<p class="rs-bad">Locked: needs ${esc(why.join(' and '))}.${hidden.length ? ` ${hidden.length === 1 ? `${esc(hidden[0].n)} most likely shows as "?"` : `${hidden.length} steps most likely show as "?"`} in your tree until then.` : ''}</p>`
        : '<p class="rs-ok">You can research every step now.</p>';
    $('#rs-sum').innerHTML = `
      <div class="rs-tg"><b class="rs-tn">${esc(t.n)}</b>${tierChip(t)}<span class="rs-tb">${esc(t.branch)}</span></div>
      ${t.what ? `<p class="rs-what">${esc(t.what)}</p>` : ''}
      <div class="rs-nums">
        <div><span class="cap">Research left</span><b>${esc(money(research))}</b><small>${left.length} of ${steps.length} step${steps.length === 1 ? '' : 's'}</small></div>
        <div><span class="cap">Then buy</span><b>${buy != null ? esc(money(buy)) : '–'}</b><small>${buy != null ? 'Black Market' : 'research only'}</small></div>
        <div><span class="cap">Total</span><b class="rs-lime">${esc(money(research + (buy || 0)))}</b><small>to own it</small></div>
      </div>
      ${status}`;
  }

  function renderPath(steps, t) {
    $('#rs-path').innerHTML = steps.map((n, i) => {
      const done = isDone(n.id), lock = !done && (needsJail(n) || needsLvl(n));
      return `<li class="rs-st${done ? ' rs-done' : ''}${lock ? ' rs-lock' : ''}${n.id === t.id ? ' rs-goal' : ''}">
        <input type="checkbox" data-done="${esc(n.id)}"${done ? ' checked' : ''} aria-label="Researched ${esc(n.n)}">
        <span class="rs-i">${i + 1}</span>
        <span class="rs-nm"><b>${esc(n.n)}</b><small>${esc(n.branch)}${n.what ? ' · ' + esc(n.what) : ''}</small></span>
        <span class="rs-c"><b>${esc(money(n.r || 0))}</b><span class="rs-cs">${tierChip(n)}${reqChips(n)}</span></span>
      </li>`;
    }).join('');
  }

  // the whole branch as an indented tree; a node whose parent sits in another branch notes where it hangs from
  function renderTree() {
    const br = S.branch || byId[S.target].branch;
    root.querySelectorAll('#rs-brs [data-br]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.br === br)));
    const inBr = L.filter(n => n.branch === br);
    const roots = inBr.filter(n => !n.after.length || n.after.every(a => !byId[a] || byId[a].branch !== br));
    const onPath = new Set(path(S.target).map(n => n.id));
    const node = n => {
      const ks = (kids[n.id] || []).map(id => byId[id]).filter(c => c.branch === br);
      const hiddenNow = !isDone(n.id) && needsJail(n);
      const from = n.after.filter(a => byId[a] && byId[a].branch !== br).map(a => byId[a].n);
      return `<li><button type="button" class="rs-node${n.id === S.target ? ' rs-cur' : ''}${onPath.has(n.id) ? ' rs-on' : ''}${isDone(n.id) ? ' rs-done' : ''}" data-pick="${esc(n.id)}">
          ${hiddenNow ? '<span class="rs-q" title="Most likely a ? in your tree">?</span>' : tierChip(n)}<span class="rs-nn">${esc(n.n)}</span>
          <span class="rs-nr">${esc(money(n.r || 0))}${n.jail ? ` · ${n.jail} yrs` : ''}</span></button>
        ${from.length ? `<small class="rs-from">after ${esc(from.join(', '))}</small>` : ''}
        ${ks.length ? `<ul>${ks.map(node).join('')}</ul>` : ''}</li>`;
    };
    $('#rs-tree').innerHTML = `<ul class="rs-ul">${roots.map(node).join('')}</ul>`;
    const total = L.length, done = S.done.length, hidden = L.filter(n => !isDone(n.id) && needsJail(n)).length;
    $('#rs-tcount').textContent = `${done} of ${total} researched · ${hidden} still hidden at ${S.jail} yrs`;
  }

  function render() {
    if (!root) return;
    const t = byId[S.target];
    const steps = path(t.id);
    $('#rs-target').value = t.id;
    if (document.activeElement !== $('#rs-jail')) $('#rs-jail').value = S.jail ? String(S.jail) : '';
    $('#rs-lvl').value = String(S.lvl);
    renderSummary(steps, t);
    renderPath(steps, t);
    if ($('#rs-treebox').open) renderTree();
  }

  const jumpHere = () => {
    const el = document.getElementById('rs-plan'), main = document.getElementById('main');
    if (el && main) main.scrollTop = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 16;
  };
  // used by quick search: open the Info tab on this item
  RR.research = {
    show(id) {
      if (!byId[id]) return;
      S.target = id; S.branch = ''; save();
      if (RR.tabs.current !== 'info') RR.tabs.show('info');
      render();
      jumpHere();
    },
    path: id => path(id).map(n => n.id)
  };

  RR.module('research', () => {
    const info = document.getElementById('tab-info');
    if (!info || !L.length) return;
    root = document.createElement('section');
    root.className = 'rs';
    root.id = 'rs';
    root.innerHTML = html();
    const jump = info.querySelector('.tl-jump');
    if (jump) {
      jump.insertAdjacentElement('afterend', root);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.jump = 'rs-plan'; // the Info tab's jump row scrolls to it
      btn.textContent = 'Research';
      const cap = jump.querySelector('.cap');
      if (cap) cap.insertAdjacentElement('afterend', btn); else jump.prepend(btn);
    } else info.prepend(root);

    $('#rs-target').addEventListener('change', e => { if (byId[e.target.value]) { S.target = e.target.value; S.branch = ''; save(); render(); } });
    $('#rs-jail').addEventListener('input', e => { S.jail = e.target.value.trim() === '' ? 0 : whole(e.target.value, 0, 5000, S.jail); save(); render(); });
    $('#rs-lvl').addEventListener('change', e => { S.lvl = whole(e.target.value, 1, 3, 1); save(); render(); });
    root.addEventListener('change', e => {
      const id = e.target.dataset && e.target.dataset.done;
      if (!id || !byId[id]) return;
      // ticking a step also ticks what comes before it (you can't have researched it otherwise)
      if (e.target.checked) { for (const n of path(id)) if (!isDone(n.id)) S.done.push(n.id); }
      else S.done = S.done.filter(x => x !== id && !path(x).some(n => n.id === id)); // unticking clears what depends on it
      save(); render();
    });
    root.addEventListener('click', e => {
      const pick = e.target.closest('[data-pick]');
      if (pick) { S.target = pick.dataset.pick; save(); render(); return; }
      const br = e.target.closest('[data-br]');
      if (br) { S.branch = br.dataset.br; save(); renderTree(); }
    });
    $('#rs-treebox').addEventListener('toggle', e => { if (e.target.open) renderTree(); });
    render();
  });

  RR.report.research = () => {
    const t = byId[S.target], steps = path(t.id);
    return {
      nodes: L.length,
      target: t.n,
      steps: steps.map(n => n.n),
      researchLeft: steps.filter(n => !isDone(n.id)).reduce((s, n) => s + (n.r || 0), 0),
      buy: t.b,
      summary: root ? root.querySelector('#rs-sum').textContent.replace(/\s+/g, ' ').trim() : null,
      orphans: L.filter(n => n.after.some(a => !byId[a])).map(n => n.id)
    };
  };
})();
