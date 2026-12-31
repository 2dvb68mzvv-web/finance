// Démarrage, navigation et réglages directs.
import { S, P, load, save, update, unlock, replaceAll, onChange } from './store.js';
import * as D from './dates.js';
import { newProfile, uid } from './model.js';
import { parseAmount } from './money.js';
import { html, icon, render, $, on, initSheet, closeSheet } from './ui.js';
import { U } from './state.js';
import { VIEWS, hello, lockScreen, chargeList, simText, selectDay } from './views.js';
import { demoProfile } from './demo.js';
import './forms.js';

const view = $('#view'), nav = $('#nav');
let screen = 'app';

function theme() {
  const r = document.documentElement, u = S.ui;
  if (u.theme === 'auto') { if (r.dataset.own) { delete r.dataset.theme; delete r.dataset.own; } } else { r.dataset.theme = u.theme; r.dataset.own = 1; }
  if (u.palette === 'petrole') delete r.dataset.palette; else r.dataset.palette = u.palette;
  document.body.classList.toggle('discret', !!u.discret);
  // La barre d'état du téléphone prend la couleur du bandeau.
  const c = document.createElement('canvas').getContext('2d');
  c.fillStyle = getComputedStyle(r).getPropertyValue('--field').trim() || '#17454f';
  c.fillRect(0, 0, 1, 1);
  const [a, b, d] = c.getImageData(0, 0, 1, 1).data;
  $('meta[name=theme-color]').content = `rgb(${a},${b},${d})`;
}

function draw(keep) {
  theme();
  const y = scrollY;
  nav.hidden = screen !== 'app'; nav.style.display = screen === 'app' ? '' : 'none';
  if (screen === 'lock') { render(view, lockScreen()); $('#unlock input').focus(); return; }
  if (screen === 'hello') { render(view, hello()); return; }
  const [tpl, paint] = VIEWS[U.tab];
  render(view, html`${S.demo ? html`<div class="demo"><div class="wrap"><span>Données d'exemple</span><button data-do="enddemo">Commencer avec les miennes</button></div></div>` : ''}${tpl()}`);
  paint?.();
  nav.querySelectorAll('a').forEach(a => (a.hash === '#' + U.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  scrollTo(0, keep ? y : 0);
}

function route() {
  const t = location.hash.slice(1);
  U.tab = VIEWS[t] ? t : 'mois';
  if (U.tab !== 'mois') U.day = null;
  if (U.tab === 'reglages' || U.tab === 'charges') U.ym = D.monthOf(D.today());
  closeSheet();
  draw(false);
}

/* ---------- Actions directes ---------- */
on('month', el => { U.ym = D.addMonths(U.ym, +el.dataset.n); U.day = null; U.allMoves = false; draw(true); });
on('day', el => selectDay(U.day === el.dataset.d ? null : el.dataset.d));
on('discret', () => { S.ui.discret = !S.ui.discret; save(); draw(true); });
on('type', el => { U.type = el.dataset.t; U.cat = ''; U.q = ''; draw(true); });
on('cat', el => { U.cat = el.dataset.c; const x = $('.chips').scrollLeft; draw(true); $('.chips').scrollLeft = x; });
on('range', el => { U.range = el.dataset.r; U.col = null; draw(true); });
on('catmode', el => { U.catMode = el.dataset.m; draw(true); });
on('allmoves', () => { U.allMoves = true; draw(true); });
on('theme', el => { S.ui.theme = el.dataset.t; save(); draw(true); });
on('palette', el => { S.ui.palette = el.dataset.p; save(); draw(true); });
on('go', el => {
  const g = JSON.parse(el.dataset.go);
  if (g.day) { U.ym = D.monthOf(g.day); draw(false); selectDay(g.day); }
  else if (g.tab) location.hash = '#' + g.tab;
  else if (g.item) { const b = document.createElement('button'); b.dataset.do = 'item'; b.dataset.id = g.item; document.body.append(b); b.click(); b.remove(); }
});
on('demo', () => { const p = demoProfile(); replaceAll({ ...S, profiles: [p], active: p.id, demo: true }); });
on('enddemo', () => { const p = newProfile(); replaceAll({ ...S, profiles: [p], active: p.id, demo: false, lastExport: null }); S.started = false; save(); screen = 'hello'; location.hash = '#mois'; draw(false); });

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
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'start') {
    e.preventDefault();
    const v = n => f.elements[n].value.trim(), bad = m => { $('.err', f).textContent = m; };
    const income = v('income') ? parseAmount(v('income')) : 0, balance = v('balance') ? parseAmount(v('balance')) : null, day = parseInt(v('day'), 10) || 1;
    if (income == null || income < 0) return bad('Le revenu doit être un nombre, par exemple 1900.');
    if (v('balance') && balance == null) return bad('Le solde doit être un nombre, par exemple 450.');
    if (day < 1 || day > 31) return bad('Le jour doit être entre 1 et 31.');
    const p = newProfile(v('name') || 'Moi'), t = D.today();
    let ym = D.monthOf(t); while (D.daysInMonth(ym) < day) ym = D.addMonths(ym, -1);
    if (income) p.items.push({ id: uid(), type: 'in', name: 'Salaire', cat: 'salaire', freq: 'monthly', start: `${ym}-${String(day).padStart(2, '0')}`, end: null, count: null, prices: [{ from: null, amount: income }], split: 1, rate: 1, at: 0 });
    if (balance != null) p.anchors = [{ amount: balance, date: t, at: Date.now(), includesToday: true }];
    replaceAll({ ...S, profiles: [p], active: p.id, demo: false });
    const b = document.createElement('button'); b.dataset.do = 'bulk'; document.body.append(b); b.click(); b.remove();
  }
  if (f.id === 'unlock') {
    e.preventDefault();
    const btn = $('button', f); btn.disabled = true;
    const ok = await unlock(f.elements.pass.value);
    btn.disabled = false;
    if (!ok) { $('.err', f).textContent = 'Code incorrect.'; f.elements.pass.select(); return; }
    screen = 'app'; draw(false);
  }
});

/* ---------- Démarrage ---------- */
render(nav, html`<a href="#mois">${icon('mois')}Mois</a><a href="#charges">${icon('charges')}Charges</a><button data-do="add" aria-label="Ajouter un mouvement">${icon('plus')}</button><a href="#budget">${icon('budget')}Budget</a><a href="#analyse">${icon('analyse')}Analyse</a>`);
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
document.fonts?.ready.then(() => { if (screen === 'app' && !$('#sheet').open) draw(true); });

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && isSecureContext && window.top === window) navigator.serviceWorker.register('./sw.js').catch(() => {});
