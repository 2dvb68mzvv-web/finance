// Les écrans. Chaque fonction renvoie du HTML ; paint() dessine les graphiques ensuite.
import { P, S, isLocked, canLock, saveError, oldFinance2 } from './store.js';
import * as M from './model.js';
import * as D from './dates.js';
import { FREQS } from './model.js';
import { catOf } from './categories.js';
import { CURRENCIES } from './money.js';
import { html, icon, raw, $, field, fr, options, check } from './ui.js';
import { U, eur, short, big, signedAmt, tile, catIcon } from './state.js';
import { monthLine, monthColumns, balanceLine, ring } from './charts.js';
import { isFinance2 } from './importers.js';

const now = () => D.today();
const plural = (n, a, b = a + 's') => `${n} ${n > 1 ? b : a}`;
const capital = s => s.replace(/^./, c => c.toUpperCase());
export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isInstalled = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;

/* ---------- Éléments communs ---------- */

function top(title) {
  const n = M.alerts(P(), eur, now()).length;
  return html`<header class="top"><div class="wrap"><a class="ava" href="#reglages" aria-label="Réglages et profil ${P().name}">${(P().name || 'M').trim().charAt(0).toUpperCase()}</a>
    ${title ? html`<h1>${title}</h1>` : html`<div class="mo"><button class="ib" data-do="month" data-n="-1" aria-label="Mois précédent">${icon('prev')}</button><h1>${D.fmtMonth(U.ym)}</h1><button class="ib" data-do="month" data-n="1" aria-label="Mois suivant">${icon('next')}</button></div>`}
    <div class="r"><button class="ib" data-do="alerts" aria-label="${n ? plural(n, 'alerte') : 'Aucune alerte'}">${icon('belll')}${n ? html`<span class="bdg">${n}</span>` : ''}</button></div></div></header>`;
}
const eye = () => html`<button class="ib eye" data-do="discret" aria-label="${S.ui.discret ? 'Afficher les montants' : 'Masquer les montants'}">${icon(S.ui.discret ? 'eyeoff' : 'eye')}</button>`;
const demoBar = () => (S.demo ? html`<div class="demo"><span>Données d'exemple</span><button class="btn p sm" data-do="enddemo">Utiliser les miennes</button></div>` : '');
const sq = (n, q) => html`<span class="sq" style="--q:${raw(q)}">${icon(n)}</span>`;
const opRow = (o, sub) => html`<li><button class="row ${o.skip ? 'off' : ''}" data-do="occ" data-key="${o.key}" data-date="${o.date}">${tile(o.item || { cat: o.cat })}<span class="t"><b>${o.name}</b><span>${sub}${o.edited ? html`<span class="tag">modifié</span>` : ''}</span></span><span class="a">${signedAmt(o)}</span></button></li>`;
export const occRow = o => opRow(o, catOf(P(), o.cat).name);
export const alertRow = a => html`<button class="note1 press ${a.level || ''}" data-do="go" data-go="${JSON.stringify(a.go || {})}">${icon(a.icon)}<span><b>${a.title}</b><span class="amt">${a.text}</span></span></button>`;
const fan = names => html`<div class="fan">${names.map(n => tile({ name: n, cat: 'autre' }))}</div>`;

/* ---------- Mois ---------- */

function heroText(p, days) {
  const last = days.at(-1), d = U.day ? days.find(x => x.date === U.day) : null, t = d || last;
  if (t.balance == null) return { label: `Reste de ${D.fmtMonthName(U.ym)}`, value: M.monthSummary(p, U.ym).net };
  const label = !M.hasBalance(p) ? (d ? `Bilan du 1er au ${D.fmtDay(d.date)}` : `Bilan de ${D.fmtMonthName(U.ym)}`)
    : t.date < now() ? `Solde le ${D.fmtDay(t.date)}` : t.date === now() ? "Solde aujourd'hui" : `Solde prévu le ${D.fmtDay(t.date)}`;
  return { label, value: t.balance };
}
export const heroValue = () => heroText(P(), M.dailyBalance(P(), D.firstDay(U.ym), D.lastDay(U.ym)).days).value;

export function viewMois() {
  const p = P(), s = M.monthSummary(p, U.ym), { days } = M.dailyBalance(p, D.firstDay(U.ym), D.lastDay(U.ym));
  const t = now(), cur = U.ym === D.monthOf(t), h = heroText(p, days), left = M.daysLeft(U.ym, t);
  const urgent = cur ? M.alerts(p, eur, t).filter(a => a.level === 'bad').slice(0, 1) : [];
  const soon = cur ? M.occurrences(p, D.addDays(t, 1), D.addDays(t, 31)).filter(o => o.type === 'out').slice(0, 10) : [];
  const empty = !p.items.length, safe = cur ? M.safeToSpend(p, t) : null, known = days.filter(d => d.balance != null).length;
  const under = M.hasBalance(p) && days.some(d => d.balance != null && d.balance < 0);
  const sub = safe ? (safe.amount > 0
    ? html`<div class="sub"><span><b>À dépenser</b><small>jusqu'au ${D.fmtDay(safe.until)}</small></span><span class="v amt">${eur(Math.floor(safe.amount / safe.days))}<small>par jour, ${short(safe.amount)} en tout</small></span></div>`
    : html`<div class="sub"><span><b>Il te manque</b><small>pour tenir jusqu'au ${D.fmtDay(safe.until)}</small></span><span class="v amt neg">${eur(-safe.amount)}</span></div>`)
    : s.income && left ? html`<div class="sub"><span><b>${s.left < 0 ? 'Dépassement' : 'Reste à dépenser'}</b><small>${left > 1 ? `sur ${left} jours` : 'dernier jour du mois'}</small></span><span class="v amt ${s.left < 0 ? 'neg' : ''}">${eur(Math.abs(s.left))}${left > 1 && s.left > 0 ? html`<small>${eur(Math.floor(s.left / left))} par jour</small>` : ''}</span></div>` : '';
  return html`${top()}<div class="wrap">${demoBar()}
    ${saveError ? html`<div class="note1 bad" style="margin-bottom:12px">${icon('warn')}<span><b>Enregistrement impossible</b><span>Le navigateur bloque le stockage. Fais une sauvegarde dans Réglages avant de fermer.</span></span></div>` : ''}
    <div class="cols"><div>
    <div class="hero" id="hero">${eye()}<p class="lab" id="hl">${h.label}</p><p class="huge amt ${h.value < 0 ? 'neg' : ''}" id="hv">${big(h.value)}</p>
      ${known >= 5 ? html`<div class="plot" id="line"></div>` : html`<p class="lab" style="margin-top:8px">${known ? `Tes prévisions commencent le ${D.fmtDay(M.lastAnchor(p).date)}.` : 'Aucun solde connu pour ce mois.'}</p>${known ? html`<button class="btn w" style="margin-top:14px" data-do="month" data-n="1">Voir ${D.fmtMonth(D.addMonths(U.ym, 1)).toLowerCase()}</button>` : ''}`}
      ${M.hasBalance(p) ? sub : html`<button class="btn w" style="margin-top:14px" data-do="anchor">Indiquer le solde de mon compte</button>`}</div>
    <dl class="trio"><div>${icon('inn')}<dt>Revenus</dt><dd class="amt">${short(s.income)}</dd></div><div>${icon('charges')}<dt>Charges fixes</dt><dd class="amt">${short(s.fixed)}</dd></div><div>${icon('budget')}<dt>Reste à vivre</dt><dd class="amt ${s.free < 0 ? 'bad' : ''}">${short(s.free)}</dd></div></dl>
    ${urgent.length ? html`<section class="b t">${urgent.map(alertRow)}</section>` : ''}
    ${empty ? html`<section class="b"><div class="card empty">${fan(['Netflix', 'Free', 'EDF', 'Spotify'])}<h2 style="color:var(--ink)">Ajoute tes prélèvements</h2><p style="margin-top:6px">Le calendrier et les prévisions se rempliront tout seuls.</p><div class="acts two"><button class="btn p" data-do="statement">Lire mon relevé</button><button class="btn" data-do="pickbrands">Les choisir</button></div></div></section>` : ''}
    ${soon.length ? html`<section class="b"><div class="head"><h2>À venir</h2></div><div class="car">${soon.map(o => { const n = D.diffDays(t, o.date); return html`<button class="up press" data-do="occ" data-key="${o.key}" data-date="${o.date}"><span class="h">${tile(o.item || { cat: o.cat })}<span class="d ${n <= 1 ? 'now' : ''}">${n === 1 ? 'Demain' : n < 7 ? `${n} j` : D.fmtShort(o.date)}</span></span><b>${o.name}</b><span class="v amt num">${eur(o.amount)}</span></button>`; })}</div></section>` : ''}
    </div><div>
    <section class="b" aria-label="Calendrier"><div class="card" id="calbox">${calendar(p, days)}${under ? html`<p class="leg">Solde sous zéro</p>` : ''}</div></section>
    <section class="b" id="daybox">${dayBox(days)}</section>
    ${installCard()}
    </div></div></div>`;
}
function installCard() {
  if (isInstalled() || S.ui.noInstall || S.demo || window.top !== window) return '';
  return html`<section class="b"><div class="note1">${icon('phone')}<span style="flex:1"><b>Installe Reste sur ton téléphone</b><span>En plein écran, avec son icône et sans la barre du navigateur.</span><span class="acts" style="display:flex;margin-top:10px"><button class="btn p sm" data-do="install">Installer</button><button class="btn sm" data-do="noinstall">Plus tard</button></span></span></div></section>`;
}
function calendar(p, days) {
  const t = now(), off = D.weekday(days[0].date);
  return html`<div class="cal" id="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => html`<small aria-hidden="true">${x}</small>`)}${Array(off).fill(raw('<span></span>'))}${days.map(d => {
    const n = D.parts(d.date)[2], has = d.moves.length, tot = M.sum(d.moves, M.signed);
    // Les plus gros mouvements d'abord : ce sont ceux qu'on cherche du regard.
    const top3 = [...d.moves].sort((a, b) => (a.kind === 'fixed' ? 0 : 1) - (b.kind === 'fixed' ? 0 : 1) || b.amount - a.amount), show = top3.slice(0, has === 2 ? 2 : 1);
    return html`<button class="day ${has ? 'has' : ''} ${d.date === t ? 'now' : ''} ${d.date === U.day ? 'on' : ''} ${M.hasBalance(p) && d.balance != null && d.balance < 0 ? 'under' : ''}" data-do="day" data-d="${d.date}" aria-pressed="${String(d.date === U.day)}" aria-label="${D.fmtLong(d.date)}${has ? `, ${plural(has, 'mouvement')}, ${eur(tot)}` : ', aucun mouvement'}">${n}${has ? html`<span class="g">${show.map(m => tile(m.item || { cat: m.cat }, 's'))}${has > 2 ? html`<em>+${has - 1}</em>` : ''}</span>` : ''}</button>`;
  })}</div>`;
}
function dayBox(days) {
  const t = now(), date = U.day || (U.ym === D.monthOf(t) ? t : null);
  if (!date) {
    const all = days.flatMap(d => d.moves);
    return html`<div class="head"><h2>${plural(all.length, 'mouvement')}</h2></div><div class="card empty">Touche un jour du calendrier pour voir le détail.</div>`;
  }
  const d = days.find(x => x.date === date);
  // Les échéances « pas prélevées » restent visibles, barrées, pour pouvoir les rétablir.
  const moves = M.occurrences(P(), date, date, { withSkipped: true });
  return html`<div class="head"><h2>${date === t ? "Aujourd'hui" : capital(D.fmtLong(date))}</h2><button class="btn sm" data-do="add" data-date="${date}">${icon('plus')}Ajouter</button></div>
    <div class="card">${moves.length ? html`<ul class="rows">${moves.map(occRow)}</ul>` : html`<p class="pad muted" style="text-align:center">Aucun mouvement ce jour-là</p>`}
    ${M.hasBalance(P()) && d.balance != null ? html`<p class="kv" style="border-top:.5px solid var(--line)"><span>Solde en fin de journée</span><b class="amt num ${d.balance < 0 ? 'bad' : ''}" style="font-weight:680">${eur(d.balance)}</b></p>` : ''}</div>`;
}
let line = null;
function paintMois() {
  const p = P(), { days } = M.dailyBalance(p, D.firstDay(U.ym), D.lastDay(U.ym)), box = $('#line');
  swipe($('#calbox'));
  if (!box) return;
  line = monthLine(box, days, { now: now(), short, sel: U.day ? days.findIndex(d => d.date === U.day) : null });
  const pick = e => { const r = box.getBoundingClientRect(); selectDay(days[line.at(e.clientX - r.left)].date, days); };
  let down = false;
  box.onpointerdown = e => { down = true; pick(e); };
  box.onpointermove = e => { if (down || e.pointerType === 'mouse') pick(e); };
  box.onpointerup = box.onpointercancel = () => { down = false; };
}
/** Glisser le calendrier vers la gauche ou la droite change de mois. */
function swipe(el) {
  if (!el) return;
  let x0 = null, y0 = 0;
  el.ontouchstart = e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
  el.ontouchend = e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.8) $(`[data-do=month][data-n="${dx < 0 ? 1 : -1}"]`).click();
  };
}
/** Change de jour sans tout redessiner : la ligne, le calendrier et le détail suivent le doigt. */
export function selectDay(date, days) {
  if (date === U.day) return;
  U.day = date;
  days ||= M.dailyBalance(P(), D.firstDay(U.ym), D.lastDay(U.ym)).days;
  const h = heroText(P(), days);
  $('#hl').textContent = h.label; $('#hv').innerHTML = String(big(h.value)); $('#hv').classList.toggle('neg', h.value < 0);
  line?.move(date ? days.findIndex(d => d.date === date) : null);
  document.querySelectorAll('.day').forEach(b => { const on = b.dataset.d === date; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#daybox').innerHTML = String(dayBox(days));
}

/* ---------- Charges ---------- */

export function viewCharges() {
  const p = P(), t = now(), out = U.type === 'out';
  const all = p.items.filter(i => i.type === U.type && i.freq !== 'once');
  const run = all.filter(i => M.isRunning(i, t)), monthly = M.sum(run, i => M.monthlyCost(i, t)), yearly = M.sum(run, i => M.yearlyCost(i, t));
  const prov = out ? M.provision(p, t) : { monthly: 0 };
  return html`${top('Charges et revenus')}<div class="wrap">${demoBar()}
    <div class="seg" role="group" aria-label="Type">${[['out', 'Dépenses'], ['in', 'Revenus']].map(([k, n]) => html`<button data-do="type" data-t="${k}" aria-pressed="${String(U.type === k)}">${n}</button>`)}</div>
    <div class="hero" style="margin-top:12px">${eye()}<p class="lab">En moyenne, par mois</p><p class="huge amt">${big(monthly)}</p>
      <div class="sub"><span><b class="amt">${eur(yearly)}</b><small>par an</small></span><span class="v" style="font-size:17px">${run.length}<small>${out ? (run.length > 1 ? 'charges actives' : 'charge active') : run.length > 1 ? 'revenus actifs' : 'revenu actif'}</small></span></div>
      ${prov.monthly ? html`<p class="lab" style="margin-top:11px;font-size:14px">Dont <b class="amt">${eur(prov.monthly)}</b> à mettre de côté chaque mois pour les paiements non mensuels.</p>` : ''}</div>
    ${all.length ? html`<section class="b"><div class="find"><label>${icon('search')}<span class="sr">Rechercher</span><input id="q" type="search" placeholder="Rechercher" value="${U.q}" autocomplete="off"></label><label><span class="sr">Trier</span><select id="sort">${options([['date', 'Date'], ['amount', 'Montant'], ['name', 'Nom']], U.sort)}</select></label></div>${chips(p, run, t)}</section>` : ''}
    <div id="list">${chargeList(p, all, t)}</div>
    <section class="b acts two"><button class="btn" data-do="pickbrands">${icon('plus')}Abonnements</button><button class="btn" data-do="statement">${icon('scan')}Lire un relevé</button></section>
  </div>`;
}
function chips(p, run, t) {
  const by = {}; run.forEach(i => { by[i.cat] = (by[i.cat] || 0) + M.monthlyCost(i, t); });
  const list = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (list.length < 2) return '';
  return html`<div class="chips"><button class="chip" data-do="cat" data-c="" aria-pressed="${String(!U.cat)}">Toutes</button>${list.map(([c, v]) => html`<button class="chip" data-do="cat" data-c="${c}" aria-pressed="${String(U.cat === c)}">${icon(catIcon(catOf(p, c)))}${catOf(p, c).name}<span class="amt num">${short(v)}</span></button>`)}</div>`;
}
export function chargeList(p = P(), all = P().items.filter(i => i.type === U.type && i.freq !== 'once'), t = now()) {
  const q = U.q.trim().toLowerCase();
  const dates = new Map(all.map(i => [i.id, M.nextOccurrence(p, i, t)?.date || null]));
  const f = all.filter(i => (!q || i.name.toLowerCase().includes(q) || catOf(p, i.cat).name.toLowerCase().includes(q)) && (!U.cat || i.cat === U.cat))
    .sort((a, b) => (U.sort === 'amount' ? M.monthlyCost(b, t) - M.monthlyCost(a, t) : U.sort === 'name' ? a.name.localeCompare(b.name, 'fr') : (dates.get(a.id) || '9').localeCompare(dates.get(b.id) || '9')));
  const run = f.filter(i => M.isRunning(i, t)), paused = f.filter(i => !M.isEnded(i, t) && M.isPaused(i, t)), ended = f.filter(i => M.isEnded(i, t));
  const when = i => { const d = dates.get(i.id); return !d ? FREQS[i.freq].short : `${capital(D.relative(d, t))}${i.freq === 'monthly' ? '' : `, ${FREQS[i.freq].short.toLowerCase()}`}`; };
  const row = i => html`<li><button class="row" data-do="item" data-id="${i.id}">${tile(i)}<span class="t"><b>${i.name}${i.trial && i.start > t ? html`<span class="tag w">essai</span>` : ''}${i.use === 'review' ? html`<span class="tag">à revoir</span>` : ''}</b><span>${when(i)}</span></span><span class="a"><span class="amt num ${i.type === 'in' ? 'in' : ''}">${eur(M.currentPrice(i, t))}</span>${i.freq !== 'monthly' ? html`<small class="amt num">${eur(M.monthlyCost(i, t))} par mois</small>` : i.split > 1 ? html`<small>ta part, 1/${i.split}</small>` : ''}</span></button></li>`;
  if (!all.length) return html`<section class="b"><div class="card empty">${U.type === 'out' ? fan(['Netflix', 'Free', 'EDF', 'Spotify']) : ''}<p>${U.type === 'out' ? "Aucune charge pour l'instant. Commence par ton loyer, tes assurances et tes abonnements." : 'Ajoute ton salaire pour connaître ton reste à vivre.'}</p><button class="btn p" data-do="add" data-freq="monthly">${U.type === 'out' ? 'Ajouter une charge' : 'Ajouter un revenu'}</button></div></section>`;
  if (!f.length) return html`<section class="b t"><div class="card empty">Rien ne correspond à cette recherche.</div></section>`;
  const group = (name, l) => (l.length ? html`<p class="grp"><span>${name}</span><span class="amt num">${eur(M.sum(l, i => M.currentPrice(i, t)))}</span></p><div class="card"><ul class="rows">${l.map(row)}</ul></div>` : '');
  const more = (l, n) => (l.length ? html`<details class="more" style="margin-top:10px"><summary>${icon('next')}${n} (${l.length})</summary><div class="card"><ul class="rows">${l.map(row)}</ul></div></details>` : '');
  if (U.sort !== 'date') return html`<section class="b t"><div class="card"><ul class="rows">${run.map(row)}</ul></div></section>${more(paused, 'En pause')}${more(ended, 'Terminées')}`;
  const gap = i => (dates.get(i.id) ? D.diffDays(t, dates.get(i.id)) : 999);
  return html`${group('Dans les 7 jours', run.filter(i => gap(i) <= 7))}${group('Dans le mois', run.filter(i => gap(i) > 7 && gap(i) <= 31))}${group('Plus tard', run.filter(i => gap(i) > 31))}${more(paused, 'En pause')}${more(ended, 'Terminées')}`;
}

/* ---------- Budget ---------- */

export function viewBudget() {
  const p = P(), t = now(), s = M.monthSummary(p, U.ym), left = s.left;
  const parts = [['--k1', 'Charges', s.fixed], ['--k3', 'Épargne', Math.max(0, s.savings)], ['--k2', 'Dépenses', s.variable]];
  const tot = Math.max(s.income, M.sum(parts, x => x[2])) || 1;
  const envs = Object.entries(p.budgets), planned = M.sum(envs, e => e[1]);
  const outside = M.sum(Object.entries(s.varByCat).filter(([c]) => !p.budgets[c]), x => x[1]), free = s.free - planned - outside;
  const once = s.occ.filter(o => o.kind !== 'fixed').reverse();
  const owe = M.sum(p.debts.filter(d => d.kind === 'owe'), M.debtLeft), owed = M.sum(p.debts.filter(d => d.kind === 'owed'), M.debtLeft);
  const vr = k => raw(`var(${k})`);
  return html`${top()}<div class="wrap">${demoBar()}<div class="cols"><div>
    <div class="card pad"><div class="whole"><div class="rg">${raw(ring(148, 15, parts.map(x => [`var(${x[0]})`, x[2]]), tot))}<span><small class="muted">${left < 0 ? 'Il manque' : 'Reste'}</small><b class="amt num ${left < 0 ? 'bad' : ''}">${short(Math.abs(left))}</b></span></div>
      <ul>${parts.map(([k, n, v]) => html`<li class="key"><i style="--k:${vr(k)}"></i><span>${n}</span><b class="amt num">${short(v)}</b></li>`)}<li class="key" style="border-top:.5px solid var(--line);margin-top:4px;padding-top:9px"><span>Revenus</span><b class="amt num">${short(s.income)}</b></li></ul></div></div>
    <section class="b"><div class="head"><h2>Enveloppes</h2>${envs.length ? html`<button class="btn sm" data-do="env">${icon('plus')}Ajouter</button>` : ''}</div>
      ${envs.length ? html`<div class="duo">${envs.map(([c, limit]) => { const v = s.varByCat[c] || 0, k = catOf(p, c), over = v > limit; return html`<button class="env press" data-do="env" data-c="${c}"><span class="h"><span class="ringi" style="color:var(--q${raw(k.hue || 0)})">${raw(ring(46, 5, [[over ? 'var(--bad)' : `var(--q${k.hue || 0})`, v]], limit))}${icon(catIcon(k))}</span><small class="amt num">${short(v)} / ${short(limit)}</small></span><span><b>${k.name}</b><span class="v amt ${over ? 'bad' : ''}" style="display:block">${short(Math.abs(limit - v))}</span><small>${over ? 'de trop' : 'restants'}</small></span></button>`; })}</div><p class="muted small" style="margin:12px 6px 0">${s.income ? html`Il reste <b class="amt ${free < 0 ? 'bad' : ''}">${eur(free)}</b> hors enveloppes. ` : ''}Les charges fixes n'y comptent pas.</p>`
      : html`<div class="card empty">Fixe une limite pour les courses, l'essence ou les sorties. Reste te prévient si tu la dépasses.<br><button class="btn p" data-do="env">Créer une enveloppe</button></div>`}</section>
    <section class="b"><div class="head"><h2>Dépenses du mois</h2><button class="btn sm" data-do="add" data-freq="once">${icon('plus')}Ajouter</button></div><div class="card">${once.length ? html`<ul class="rows">${(U.allMoves ? once : once.slice(0, 5)).map(o => opRow(o, capital(D.fmtWeek(o.date))))}</ul>${once.length > 5 && !U.allMoves ? html`<button class="btn t w" style="border-top:.5px solid var(--line);border-radius:0;min-height:50px" data-do="allmoves">Voir les ${once.length} mouvements</button>` : ''}` : html`<p class="pad muted" style="text-align:center">Aucune dépense ponctuelle ce mois-ci</p>`}</div></section>
  </div><div>
    <section class="b"><div class="head"><h2>Objectifs d'épargne</h2>${p.goals.length ? html`<button class="btn sm" data-do="goal">${icon('plus')}Ajouter</button>` : ''}</div>${p.goals.length ? html`<div class="card"><ul class="rows">${p.goals.map(g => { const x = M.goalState(p, g, t); return html`<li><button class="row" data-do="goalview" data-id="${g.id}"><span class="env" style="padding:0;background:none;box-shadow:none"><span class="ringi" style="color:var(--k3)">${raw(ring(46, 5, [['var(--k3)', x.saved]], g.target))}${icon(x.missing ? 'target' : 'trophy')}</span></span><span class="t"><b>${g.name}</b><span class="amt">${x.missing ? (x.eta ? `Atteint vers ${D.fmtMonth(x.eta).toLowerCase()}` : x.needed ? `${eur(x.needed)} par mois à prévoir` : `Encore ${eur(x.missing)}`) : 'Objectif atteint'}</span></span><span class="a"><span class="amt num">${short(x.saved)}</span><small class="amt num">sur ${short(g.target)}</small></span></button></li>`; })}</ul></div>` : html`<div class="card empty">Vacances, voiture, matelas de sécurité : fixe un montant, Reste calcule la date.<br><button class="btn" data-do="goal">Créer un objectif</button></div>`}</section>
    <section class="b"><div class="head"><h2>Dettes et prêts</h2>${p.debts.length ? html`<button class="btn sm" data-do="debt">${icon('plus')}Ajouter</button>` : ''}</div>${p.debts.length ? html`<div class="card"><p class="kv"><span>Tu dois <b class="amt num" style="color:var(--ink)">${eur(owe)}</b></span><span>On te doit <b class="amt num" style="color:var(--ink)">${eur(owed)}</b></span></p><ul class="rows" style="border-top:.5px solid var(--line)">${[...p.debts].sort((a, b) => !M.debtLeft(a) - !M.debtLeft(b)).map(d => { const l = M.debtLeft(d); return html`<li><button class="row" data-do="debtview" data-id="${d.id}"><span class="ava" style="width:44px;height:44px">${d.name.charAt(0).toUpperCase()}</span><span class="t"><b>${d.kind === 'owe' ? `À rendre à ${d.name}` : `${d.name} te doit`}</b><span>${!l ? 'Soldé' : d.date ? `Pour le ${D.fmtDay(d.date)}` : d.note || 'Sans date'}</span></span><span class="a"><span class="amt num">${eur(l)}</span>${l && l < d.amount ? html`<small class="amt num">sur ${short(d.amount)}</small>` : ''}</span></button></li>`; })}</ul></div>` : html`<div class="card empty">Note ce que tu dois et ce qu'on te doit, remboursements compris.<br><button class="btn" data-do="debt">Ajouter</button></div>`}</section>
  </div></div></div>`;
}

/* ---------- Analyse ---------- */

export const analyseSeries = (p, t = now()) => (U.range === 'next' ? M.series(p, D.monthOf(t), 12) : M.series(p, D.addMonths(D.monthOf(t), -5), 6));
export function viewAnalyse() {
  const p = P(), t = now(), s = M.monthSummary(p, U.ym);
  if (!p.items.length) return html`${top()}<div class="wrap"><div class="card empty">${fan(['Netflix', 'Free', 'EDF', 'Spotify'])}<h2 style="color:var(--ink)">Rien à analyser pour l'instant</h2><p style="margin-top:6px">Ajoute tes charges : les tendances et les pistes d'économie apparaîtront ici.</p><div class="acts two"><button class="btn p" data-do="statement">Lire mon relevé</button><button class="btn" data-do="pickbrands">Les choisir</button></div></div></div>`;
  const ratio = s.income ? s.fixed / s.income : null, pct = ratio == null ? 0 : Math.round(ratio * 100);
  const f = M.findings(p, eur, t), need = M.needsSplit(p, s), data = analyseSeries(p, t), usual = M.usualSpending(p, t);
  const subs = p.items.filter(i => i.type === 'out' && M.isRunning(i, t) && i.freq !== 'once' && catOf(p, i.cat).need === 'envie').sort((a, b) => M.yearlyCost(b, t) - M.yearlyCost(a, t));
  const cats = catData(p, s, t), topv = cats[0]?.[1] || 1, catTotal = M.sum(cats, x => x[1]);
  const cbar = ([c, v]) => { const k = catOf(p, c); return html`<button class="cb" style="--q:var(--q${raw(k.hue || 0)})" data-do="catview" data-c="${c}"><span class="sq">${icon(catIcon(k))}</span><span>${k.name}</span><b class="amt num">${eur(v)}</b><span class="bar2"><u><i style="width:${raw(Math.max(1.5, (v / topv) * 100))}%"></i></u><span>${Math.round((v / catTotal) * 100) || '< 1'} %</span></span></button>`; };
  return html`${top()}<div class="wrap">${demoBar()}<div class="cols"><div>
    <div class="hero">${eye()}${ratio == null ? html`<h2>Ajoute tes revenus pour mesurer le poids de tes charges</h2>` : html`<p class="lab">Tes charges fixes prennent</p><p class="huge">${pct} %</p><p class="lab">de tes revenus de ${D.fmtMonthName(U.ym)}</p><div class="gauge" role="img" aria-label="${pct} % pour un repère de 50 %"><i style="width:${raw(Math.min(100, pct))}%"></i><u style="left:50%"></u><small style="left:50%">repère 50 %</small></div><p class="lab" style="font-size:14.5px">${pct <= 50 ? 'Tu restes dans le repère courant de 50 %.' : pct <= 65 ? 'Au-dessus du repère courant. Regarde les pistes plus bas.' : "C'est lourd : chaque charge supprimée compte."}</p>`}</div>
    ${f.length ? html`<section class="b"><div class="head"><h2>À savoir</h2></div><div class="car">${f.map(a => html`<button class="ins press" data-do="go" data-go="${JSON.stringify(a.go || {})}">${icon(a.icon)}<b>${a.title}</b><span class="amt">${a.text}</span></button>`)}</div></section>` : ''}
    <section class="b"><div class="head"><h2>Mois par mois</h2></div><div class="card pad"><div class="seg" role="group" aria-label="Période">${[['past', '6 derniers mois'], ['next', '12 prochains']].map(([k, n]) => html`<button data-do="range" data-r="${k}" aria-pressed="${String(U.range === k)}">${n}</button>`)}</div>
      <p class="read" id="colread"></p><div class="plot" id="cols" style="cursor:default"></div>
      <div class="legend"><span><i style="--k:var(--k1)"></i>Charges fixes</span><span><i style="--k:var(--k2)"></i>Dépenses</span><span><i style="--k:var(--k3)"></i>Épargne</span><span><i class="ln" style="--k:var(--ink)"></i>Revenus</span></div>
      <details class="more"><summary>${icon('next')}Voir les chiffres</summary><div class="tbl"><table><thead><tr><th>Mois</th><th>Revenus</th><th>Fixes</th><th>Dépenses</th><th>Épargne</th><th>Reste</th></tr></thead><tbody>${data.map(m => html`<tr class="amt"><td>${D.fmtMonthShort(m.ym)} ${m.ym.slice(2, 4)}</td><td>${eur(m.income)}</td><td>${eur(m.fixed)}</td><td>${eur(m.variable)}</td><td>${eur(m.savings)}</td><td class="${m.left < 0 ? 'bad' : ''}">${eur(m.left)}</td></tr>`)}</tbody></table></div></details></div></section>
    ${M.hasBalance(p) ? html`<section class="b"><div class="head"><h2>Ton solde sur 12 mois</h2></div><div class="card"><div class="pad" style="padding-bottom:6px"><p class="read" id="balread" style="margin-top:0"></p><div class="plot" id="bal"></div></div>${usual ? check('usual', html`Compter mes dépenses courantes`, U.usual, html`<span class="amt">${eur(usual)}</span> par mois, ${M.usualIsAverage(p, t) ? 'ta moyenne récente' : 'le total de tes enveloppes'}`) : html`<p class="muted small" style="padding:4px 16px 16px">Seuls tes mouvements enregistrés sont comptés. Note tes dépenses pour une prévision plus réaliste.</p>`}</div></section>` : ''}
  </div><div>
    <section class="b"><div class="head"><h2>Par catégorie</h2><span class="muted amt num">${eur(catTotal)}</span></div><div class="card" style="padding-bottom:6px"><div class="pad" style="padding-bottom:6px"><div class="seg" role="group" aria-label="Période des catégories">${[['mois', capital(D.fmtMonthName(U.ym))], ['moy', 'Moyenne 12 mois']].map(([k, n]) => html`<button data-do="catmode" data-m="${k}" aria-pressed="${String(U.catMode === k)}">${n}</button>`)}</div></div>${cats.length ? html`${cats.slice(0, 6).map(cbar)}${cats.length > 6 ? html`<details class="more"><summary style="padding:0 16px">${icon('next')}${plural(cats.length - 6, 'autre catégorie', 'autres catégories')}</summary>${cats.slice(6).map(cbar)}</details>` : ''}` : html`<p class="pad muted">Aucune dépense ce mois-ci.</p>`}</div></section>
    ${s.income ? html`<section class="b"><div class="head"><h2>Règle 50/30/20</h2></div><div class="card pad">${[['besoin', 'Besoins', 50, '--k1'], ['envie', 'Envies', 30, '--k2'], ['epargne', 'Épargne', 20, '--k3']].map(([k, n, goal, col], j) => { const v = Math.round((need[k] / s.income) * 100); return html`<div style="${raw(j ? 'margin-top:16px' : '')}"><div style="display:flex;justify-content:space-between"><b style="font-weight:600">${n}</b><span class="num"><b>${v} %</b> <span class="muted">sur ${goal} %</span></span></div><div class="meter" style="--k:var(${raw(col)})"><i style="width:${raw(Math.max(0, Math.min(100, v)))}%"></i></div></div>`; })}<p class="muted small" style="margin-top:14px">Un repère courant : la moitié pour les besoins, 30 % pour les envies, 20 % de côté.</p></div></section>` : ''}
    ${subs.length ? html`<section class="b" id="sim"><div class="head"><h2>Et si tu arrêtais ?</h2></div><div class="card">${subs.map(i => html`<label class="fr" style="min-height:62px">${tile(i)}<span style="flex:1;max-width:none"><b style="font-weight:600">${i.name}</b><small class="amt">${eur(M.yearlyCost(i, t))} par an</small></span><input type="checkbox" data-sim="${i.id}" ${U.sim.has(i.id) ? raw('checked') : ''}></label>`)}</div><p class="out" id="simout" role="status" style="margin-top:10px">${simText(subs.filter(i => U.sim.has(i.id)), t)}</p><p class="muted small" style="margin:10px 6px 0">Coche pour simuler. Rien n'est supprimé.</p></section>` : ''}
  </div></div></div>`;
}
export const simText = (sel, t = now()) => (sel.length ? html`Tu gagnerais <b class="amt">${eur(M.sum(sel, i => M.monthlyCost(i, t)))} par mois</b>, soit <b class="amt">${eur(M.sum(sel, i => M.yearlyCost(i, t)))} par an</b>.` : '');
function catData(p, s, t) {
  let by = s.byCat;
  if (U.catMode === 'moy') { by = {}; M.series(p, D.addMonths(D.monthOf(t), 1), 12).forEach(m => Object.entries(m.byCat).forEach(([c, v]) => { by[c] = (by[c] || 0) + v / 12; })); }
  return Object.entries(by).map(([c, v]) => [c, Math.round(v)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
}
export function paintAnalyse() {
  const p = P(), t = now(), box = $('#cols');
  if (box) {
    const data = analyseSeries(p, t);
    if (U.col == null || U.col >= data.length) U.col = U.range === 'next' ? data.reduce((m, d, i) => (d.out > data[m].out ? i : m), 0) : data.length - 1;
    const read = () => { const m = data[U.col]; $('#colread').innerHTML = String(html`<b>${D.fmtMonth(m.ym)}</b><br><span class="muted amt">${eur(m.out)} de sorties, ${m.left < 0 ? `il manque ${eur(-m.left)}` : `il reste ${eur(m.left)}${m.ym > D.monthOf(t) && !m.variable ? ' avant tes dépenses courantes' : ''}`}</span>`); };
    const draw = () => { monthColumns(box, data, { sel: U.col, short, onPick: i => { U.col = i; draw(); } }); read(); };
    draw();
  }
  const b = $('#bal');
  if (b) {
    const { days } = M.dailyBalance(p, t, D.addDays(t, 365)), perDay = U.usual ? (M.usualSpending(p, t) * 12) / 365 : 0;
    days.forEach((d, i) => { d.balance -= Math.round(perDay * i); });
    const low = M.lowest(days);
    const say = d => { $('#balread').innerHTML = String(html`<b class="amt ${d.balance < 0 ? 'bad' : ''}">${eur(d.balance)}</b><br><span class="muted">le ${D.fmtFull(d.date)}${d === low ? ', ton point le plus bas' : ''}</span>`); };
    balanceLine(b, days, { short, onRead: say }); say(low);
  }
}

/* ---------- Réglages ---------- */

const PALETTES = [['petrole', 'Pétrole', '#1b7d88', '#0a3942'], ['encre', 'Encre', '#4a5ccb', '#1a235f'], ['prune', 'Prune', '#a34a79', '#441a37'], ['foret', 'Forêt', '#348a61', '#10392a'], ['graphite', 'Graphite', '#6a6a72', '#1f1f23']];
export function viewReglages() {
  const p = P(), a = M.lastAnchor(p);
  const link = (d, i, q, l, s) => html`<li><button class="row" data-do="${d}">${sq(i, q)}<span class="t"><b style="font-weight:560">${l}</b>${s ? html`<span>${s}</span>` : ''}</span>${icon('next')}</button></li>`;
  return html`${top('Réglages')}<div class="wrap"><div class="cols"><div>
    <div class="card"><ul class="rows">${S.profiles.map(x => html`<li><div class="row"><button style="display:flex;align-items:center;gap:12px;flex:1;text-align:left" data-do="profile" data-id="${x.id}"><span class="ava" style="width:46px;height:46px;font-size:19px">${(x.name || 'M').charAt(0).toUpperCase()}</span><span class="t"><b>${x.name}</b><span>${x.id === S.active ? 'Profil affiché' : 'Toucher pour afficher'}</span></span></button><button class="ib" data-do="profedit" data-id="${x.id}" aria-label="Modifier ${x.name}">${icon('edit')}</button></div></li>`)}</ul><button class="btn t w" style="border-top:.5px solid var(--line);border-radius:0;min-height:50px" data-do="profedit">Ajouter un profil</button></div>
    <p class="grp"><span>Mon compte</span></p><div class="card"><ul class="rows ic">${link('anchor', 'budget', '#0a84a5', 'Solde du compte', a ? html`<span class="amt">${eur(a.amount)}</span> le ${D.fmtDay(a.date)}` : 'Non renseigné')}${link('statement', 'scan', '#5b5bd6', 'Lire un relevé bancaire', 'PDF, CSV ou OFX')}${link('pickbrands', 'layers', '#d1478c', 'Ajouter des abonnements', 'Avec leurs logos')}${link('bulk', 'list', '#e0762b', 'Saisie rapide', 'Une ligne par prélèvement')}${isFinance2(oldFinance2()) ? link('oldfinance', 'remboursement', '#2f9e5b', 'Reprendre Finance2', 'Données trouvées dans ce navigateur') : ''}</ul></div>
    <p class="grp"><span>Rappels et sauvegarde</span></p><div class="card"><ul class="rows ic">${link('ics', 'belll', '#e5453b', 'Rappels avant prélèvement', 'Dans le calendrier du téléphone')}${link('export', 'download', '#2f9e5b', 'Sauvegarder mes données', S.lastExport ? `Dernière : ${D.fmtDay(S.lastExport)}` : 'Aucune pour le moment')}${link('restore', 'upload', '#3478f6', 'Restaurer une sauvegarde')}${link('csv', 'file', '#7a7a85', 'Exporter en tableur')}</ul></div>
  </div><div>
    <p class="grp"><span>Apparence</span></p><div class="card"><div class="pad" style="padding-bottom:8px"><div class="seg" role="group" aria-label="Thème">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, n]) => html`<button data-do="theme" data-t="${k}" aria-pressed="${String(S.ui.theme === k)}">${n}</button>`)}</div></div><div class="sw">${PALETTES.map(([k, n, x, y]) => html`<button data-do="palette" data-p="${k}" aria-pressed="${String(S.ui.palette === k)}" aria-label="${n}" title="${n}" style="--x:${raw(x)};--y:${raw(y)}"></button>`)}</div>
      <div style="border-top:.5px solid var(--line)">${check('logos', 'Logos des marques', S.ui.logos !== false, 'Demandés à Google avec le seul nom du site, puis gardés ici')}</div></div>
    <p class="grp"><span>Préférences</span></p><div class="card">${fr('Devise', html`<select id="currency">${options(Object.entries(CURRENCIES).map(([k, n]) => [k, `${n} (${k})`]), p.currency)}</select>`)}${fr("M'alerter sous", html`<input id="under" inputmode="decimal" value="${p.alertUnder ? p.alertUnder / 100 : ''}" placeholder="0 €">`)}${check('weekend', 'Reporter le week-end au lundi', p.weekendShift, 'Comme la plupart des banques')}<ul class="rows ic" style="border-top:.5px solid var(--line)">${link('cats', 'tag', '#8a5cd6', 'Mes catégories', p.cats.length ? plural(p.cats.length, 'catégorie personnelle', 'catégories personnelles') : null)}${canLock() ? link('lock', 'lock', '#2c2c30', isLocked() ? 'Changer ou retirer le code' : 'Protéger par un code', isLocked() ? 'Tes données sont chiffrées' : null) : ''}${isInstalled() ? '' : link('install', 'phone', '#0a84a5', "Installer l'app")}</ul></div>
    <p class="grp"><span>Données</span></p><div class="card"><p class="pad muted" style="font-size:15px">Tes montants et tes prélèvements restent sur cet appareil. Pas de compte, pas de publicité, pas de connexion à ta banque.</p><button class="btn t d w" style="border-top:.5px solid var(--line);border-radius:0;min-height:50px" data-do="wipe">Effacer toutes les données</button></div>
    <p class="muted small" style="text-align:center;margin-top:18px">Reste 2.0</p>
  </div></div></div>`;
}

/* ---------- Premier lancement ---------- */

const welcomeArt = () => html`<div class="show" aria-hidden="true"><div class="hero"><p class="lab">Solde prévu le 31</p><p class="huge">1 284<span class="ct">,50 €</span></p><svg viewBox="0 0 320 120" style="display:block;margin:6px -18px 0;width:calc(100% + 36px)"><defs><linearGradient id="wf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M0 22H44V34H88V62H140V70H192V88H240V14H320V120H0Z" fill="url(#wf)"/><path d="M0 22H44V34H88V62H140V70H192V88H240V14H320" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/></svg></div>
  <div class="fl" style="left:18px;bottom:78px">${tile({ name: 'Netflix', cat: 'streaming' })}<span>Netflix<small>Dans 3 jours</small></span></div><div class="fl" style="right:16px;bottom:18px">${tile({ name: 'EDF', cat: 'energie' })}<span>EDF<small>Le 11 janvier</small></span></div></div>`;
export function hello() {
  const old = isFinance2(oldFinance2()), n = U.step, o = U.ob, web = !isInstalled() && window.top === window;
  if (!n) return html`<div class="hello">${welcomeArt()}<h1>Ce qu'il te reste vraiment</h1><p class="lead">Tes prélèvements, ton solde jour par jour et ce que tu peux dépenser jusqu'au prochain salaire.</p>
    <div class="btns">${old ? html`<button class="btn p w" data-do="oldfinance">Reprendre mes données Finance2</button>` : ''}${web && isIos() ? html`<button class="btn p w" data-do="install">Installer sur mon iPhone</button><button class="btn w" data-do="obnext">Continuer dans le navigateur</button>` : html`<button class="btn ${old ? '' : 'p'} w" data-do="obnext">Commencer</button>`}<div class="acts" style="justify-content:center;gap:4px 18px"><button class="btn t" data-do="demo">Voir un exemple</button><button class="btn t" data-do="restore">J'ai une sauvegarde</button></div></div></div>`;
  const head = html`<div class="bar"><button class="ib" data-do="obback" aria-label="Retour">${icon('prev')}</button><div class="prog" role="img" aria-label="Étape ${n} sur 3">${[1, 2, 3].map(k => html`<i class="${k <= n ? 'on' : ''}"></i>`)}</div><span></span></div>`;
  const cta = html`<p class="err" role="alert" style="text-align:left;margin-top:12px"></p><div class="btns"><button class="btn p w">Continuer</button><button type="button" class="btn t" data-do="obskip">Passer cette étape</button></div>`;
  if (n === 1) return html`<div class="hello">${head}<form id="start" novalidate><h1 style="margin-top:22px">Combien reçois‑tu par mois ?</h1><p class="lead">Ton salaire net, ou ton revenu principal.</p><div class="am"><input name="income" inputmode="decimal" placeholder="1 900" value="${o.income || ''}" autocomplete="off" aria-label="Revenu du mois"><span>€</span></div><div class="fg">${fr('Reçu le', html`<input name="day" inputmode="numeric" maxlength="2" placeholder="28" value="${o.day || ''}">`)}${fr('Ton prénom', html`<input name="name" autocomplete="given-name" placeholder="Facultatif" value="${o.name || ''}">`)}</div>${cta}</form></div>`;
  if (n === 2) return html`<div class="hello">${head}<form id="start" novalidate><h1 style="margin-top:22px">Combien as‑tu sur ton compte ?</h1><p class="lead">Le solde affiché par ta banque aujourd'hui. Mets un signe moins si tu es à découvert.</p><div class="am"><input name="balance" inputmode="text" placeholder="450" value="${o.balance || ''}" autocomplete="off" aria-label="Solde du compte"><span>€</span></div>${cta}</form></div>`;
  const opt = (d, i, a, b) => html`<button class="opt press" data-do="obdone" data-then="${d}"><span class="sq">${icon(i)}</span><span><b>${a}</b><span>${b}</span></span></button>`;
  return html`<div class="hello">${head}<h1 style="margin-top:22px">Ajoute tes prélèvements</h1><p class="lead" style="margin-bottom:22px">Choisis le plus simple pour toi. Tu pourras compléter ensuite.</p>${opt('statement', 'scan', 'Lire mon relevé bancaire', 'Le plus rapide : Reste repère les prélèvements dans le PDF')}${opt('pickbrands', 'layers', 'Choisir mes abonnements', 'Dans une liste, avec leurs logos')}${opt('bulk', 'list', 'Tout taper à la suite', 'Une ligne par prélèvement')}<div class="btns"><button class="btn t" data-do="obdone">Plus tard</button></div></div>`;
}
export const lockScreen = () => html`<div class="hello"><div style="margin:auto 0"><span class="opt" style="background:none;box-shadow:none;padding:0;margin-bottom:22px"><span class="sq" style="width:64px;height:64px;border-radius:20px">${icon('lock')}</span></span><h1>Entre ton code</h1><p class="lead">Tes données sont chiffrées sur cet appareil.</p><form id="unlock" novalidate style="display:block">${field('Code', html`<input name="pass" type="password" autocomplete="current-password" required style="background:var(--card)">`)}<p class="err" role="alert" style="margin-top:12px"></p><button class="btn p w" style="margin-top:18px">Ouvrir</button></form><div class="acts" style="margin-top:12px;justify-content:center"><button class="btn t" data-do="forgot">Code oublié</button></div></div></div>`;

export const VIEWS = { mois: [viewMois, paintMois], charges: [viewCharges], budget: [viewBudget], analyse: [viewAnalyse, paintAnalyse], reglages: [viewReglages] };
