// Démarrage, navigation et réglages directs.
import { S, P, load, save, update, unlock, replaceAll, onChange } from './store.js';
import * as D from './dates.js';
import { newProfile, uid } from './model.js';
import { parseAmount } from './money.js';
import { html, icon, render, $, on, initSheet, closeSheet } from './ui.js';
import { U, big } from './state.js';
import { VIEWS, hello, lockScreen, chargeList, simText, selectDay, heroValue } from './views.js';
import { demoProfile } from './demo.js';
import { enableLogos } from './logos.js';
import './forms.js';

const view = $('#view'), nav = $('#nav');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let screen = 'app';
/** Lance une action déclarée sans élément à l'écran. */
const run = (name, data = {}) => { const b = document.createElement('button'); b.hidden = true; Object.assign(b.dataset, { do: name, ...data }); document.body.append(b); b.click(); b.remove(); };

function theme() {
  const r = document.documentElement, u = S.ui;
  if (u.theme === 'auto') { if (r.dataset.own) { delete r.dataset.theme; delete r.dataset.own; } } else { r.dataset.theme = u.theme; r.dataset.own = 1; }
  if (u.palette === 'petrole') delete r.dataset.palette; else r.dataset.palette = u.palette;
  document.body.classList.toggle('discret', !!u.discret);
  enableLogos(u.logos !== false);
  $('meta[name=theme-color]').content = getComputedStyle(r).getPropertyValue('--bg').trim() || '#000';
}

function draw(keep) {
  theme();
  const y = scrollY;
  nav.style.display = screen === 'app' ? '' : 'none';
  if (screen === 'lock') { render(view, lockScreen()); $('#unlock input').focus(); return; }
  if (screen === 'hello') { render(view, hello()); scrollTo(0, 0); return; }
  const [tpl, paint] = VIEWS[U.tab];
  render(view, tpl());
  paint?.();
  nav.querySelectorAll('a').forEach(a => (a.hash === '#' + U.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  scrollTo(0, keep ? y : 0);
}
const animate = name => { if (calm.matches) return; view.classList.remove('go'); void view.offsetWidth; view.classList.add(name); setTimeout(() => view.classList.remove(name), 320); };
/** Le montant principal défile de l'ancienne valeur à la nouvelle. */
function count(from, to) {
  const el = $('#hv');
  if (!el || from === to || calm.matches) return;
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 420), e = 1 - (1 - k) ** 3; if (!el.isConnected || U.day) return; el.innerHTML = String(big(Math.round(from + (to - from) * e))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function route() {
  const t = location.hash.slice(1), before = U.tab;
  U.tab = VIEWS[t] ? t : 'mois';
  if (U.tab !== 'mois') U.day = null;
  if (U.tab === 'reglages' || U.tab === 'charges') U.ym = D.monthOf(D.today());
  closeSheet();
  draw(false);
  if (before !== U.tab && screen === 'app') animate('go');
}

/* ---------- Actions directes ---------- */
on('month', el => {
  const n = +el.dataset.n, from = U.tab === 'mois' && $('#hv') ? heroValue() : null;
  U.ym = D.addMonths(U.ym, n); U.day = null; U.allMoves = false; draw(true);
  if (from != null) count(from, heroValue());
  $('#cal')?.classList.add(n > 0 ? 'slide-l' : 'slide-r');
});
on('day', el => selectDay(U.day === el.dataset.d ? null : el.dataset.d));
on('discret', () => { S.ui.discret = !S.ui.discret; save(); draw(true); });
on('type', el => { U.type = el.dataset.t; U.cat = ''; U.q = ''; draw(true); });
on('cat', el => { U.cat = el.dataset.c; const x = $('.chips').scrollLeft; draw(true); $('.chips').scrollLeft = x; });
on('range', el => { U.range = el.dataset.r; U.col = null; draw(true); });
on('catmode', el => { U.catMode = el.dataset.m; draw(true); });
on('allmoves', () => { U.allMoves = true; draw(true); });
on('theme', el => { S.ui.theme = el.dataset.t; save(); draw(true); });
on('palette', el => { S.ui.palette = el.dataset.p; save(); draw(true); });
on('noinstall', () => { S.ui.noInstall = true; save(); draw(true); });
on('go', el => {
  const g = JSON.parse(el.dataset.go);
  if (g.day) { closeSheet(); if (U.tab !== 'mois') { location.hash = '#mois'; setTimeout(() => run('go', { go: el.dataset.go }), 60); return; } U.ym = D.monthOf(g.day); draw(false); selectDay(g.day); $('#daybox')?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' }); }
  else if (g.tab) { closeSheet(); location.hash = '#' + g.tab; }
  else if (g.item) run('item', { id: g.item });
});

/* ---------- Premier lancement ---------- */
on('demo', () => { const p = demoProfile(); replaceAll({ ...S, profiles: [p], active: p.id, demo: true }); animate('go'); });
on('enddemo', () => { const p = newProfile(); replaceAll({ ...S, profiles: [p], active: p.id, demo: false, lastExport: null }); S.started = false; save(); U.step = 0; U.ob = {}; screen = 'hello'; location.hash = '#mois'; draw(false); });
const goStep = n => { U.step = n; draw(false); if (!calm.matches) $('.hello')?.classList.add('slide-l'); };
on('obnext', () => goStep(U.step + 1));
on('obback', () => { U.step--; draw(false); if (!calm.matches) $('.hello')?.classList.add('slide-r'); });
on('obskip', () => { if (U.step === 1) { U.ob.income = U.ob.day = ''; } else U.ob.balance = ''; goStep(U.step + 1); });
on('obdone', el => {
  const o = U.ob, income = parseAmount(o.income || '') || 0, balance = o.balance ? parseAmount(o.balance) : null, day = parseInt(o.day, 10) || 1;
  const p = newProfile((o.name || '').trim() || 'Moi'), t = D.today();
  let ym = D.monthOf(t); while (D.daysInMonth(ym) < day) ym = D.addMonths(ym, -1);
  if (income) p.items.push({ id: uid(), type: 'in', name: 'Salaire', cat: 'salaire', freq: 'monthly', start: `${ym}-${String(day).padStart(2, '0')}`, end: null, count: null, prices: [{ from: null, amount: income }], split: 1, rate: 1, at: 0 });
  if (balance != null) p.anchors = [{ amount: balance, date: t, at: Date.now(), includesToday: true }];
  U.step = 0; U.ob = {};
  replaceAll({ ...S, profiles: [p], active: p.id, demo: false });
  animate('go');
  if (el.dataset.then) setTimeout(() => run(el.dataset.then), calm.matches ? 0 : 260);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { U.q = t.value; $('#list').innerHTML = String(chargeList()); }
  if (t.dataset.sim) { t.checked ? U.sim.add(t.dataset.sim) : U.sim.delete(t.dataset.sim); $('#simout').innerHTML = String(simText(P().items.filter(i => U.sim.has(i.id)))); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sort') { U.sort = t.value; $('#list').innerHTML = String(chargeList()); }
  if (t.id === 'currency') update(p => { p.currency = t.value; });
  if (t.id === 'under') update(p => { p.alertUnder = parseAmount(t.value) || 0; });
  if (t.name === 'usual') { U.usual = t.checked; draw(true); }
  if (t.name === 'weekend') update(p => { p.weekendShift = t.checked; });
  if (t.name === 'logos') { S.ui.logos = t.checked; save(); draw(true); }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'start') {
    e.preventDefault();
    const v = n => f.elements[n]?.value.trim() ?? '', bad = m => { $('.err', f).textContent = m; };
    if (U.step === 1) {
      if (v('income') && !(parseAmount(v('income')) >= 0)) return bad('Le revenu doit être un nombre, par exemple 1900.');
      if (v('day') && !(+v('day') >= 1 && +v('day') <= 31)) return bad('Le jour doit être entre 1 et 31.');
      Object.assign(U.ob, { income: v('income'), day: v('day'), name: v('name') });
    } else {
      if (v('balance') && parseAmount(v('balance')) == null) return bad('Le solde doit être un nombre, par exemple 450.');
      U.ob.balance = v('balance');
    }
    goStep(U.step + 1);
  }
  if (f.id === 'unlock') {
    e.preventDefault();
    const btn = $('button', f); btn.disabled = true;
    const ok = await unlock(f.elements.pass.value);
    btn.disabled = false;
    if (!ok) { $('.err', f).textContent = 'Code incorrect.'; f.elements.pass.select(); return; }
    screen = 'app'; draw(false); animate('go');
  }
});

/* ---------- Démarrage ---------- */
render(nav, html`<div class="pill"><a href="#mois">${icon('mois')}Mois</a><a href="#charges">${icon('charges')}Charges</a><a href="#budget">${icon('pie')}Budget</a><a href="#analyse">${icon('analyse')}Analyse</a></div><button data-do="add" aria-label="Ajouter un mouvement">${icon('plus')}</button>`);
initSheet();
const state = load();
screen = state === 'locked' ? 'lock' : state === 'new' ? 'hello' : 'app';
if (state === 'new' && document.documentElement.hasAttribute('data-demo')) { const p = demoProfile(); replaceAll({ ...S, profiles: [p], active: p.id, demo: true }); screen = 'app'; }
onChange(() => { screen = S.started ? 'app' : 'hello'; draw(true); });
addEventListener('hashchange', route);
route();

let width = innerWidth, seen = D.today();
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; if (!$('#sheet').open) draw(true); } });
// Rouverte le lendemain, l'app doit parler du bon jour.
document.addEventListener('visibilitychange', () => { if (!document.hidden && seen !== D.today()) { if (U.ym === D.monthOf(seen)) U.ym = D.monthOf(D.today()); seen = D.today(); if (!$('#sheet').open) draw(true); } });
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', theme);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__install = e; });

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && isSecureContext && window.top === window) navigator.serviceWorker.register('./sw.js').catch(() => {});
