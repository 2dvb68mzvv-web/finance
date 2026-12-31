// Les écrans. Chaque fonction renvoie du HTML ; paint() dessine les graphiques ensuite.
import { P, S, isLocked, canLock, saveError, oldFinance2 } from './store.js';
import * as M from './model.js';
import * as D from './dates.js';
import { FREQS } from './model.js';
import { catOf } from './categories.js';
import { CURRENCIES } from './money.js';
import { html, icon, raw, $, field, options, check } from './ui.js';
import { U, eur, short, amt, signedAmt, tile, catIcon } from './state.js';
import { monthLine, monthColumns, balanceLine } from './charts.js';
import { isFinance2 } from './importers.js';

const now = () => D.today();
const monthBar = extra => html`<div class="bar nav"><button class="ib" data-do="month" data-n="-1" aria-label="Mois précédent">${icon('prev')}</button><h1>${D.fmtMonth(U.ym)}</h1><button class="ib" data-do="month" data-n="1" aria-label="Mois suivant">${icon('next')}</button><span class="sp"></span>${extra || ''}<button class="ib" data-do="discret" aria-label="${S.ui.discret ? 'Afficher les montants' : 'Masquer les montants'}">${icon(S.ui.discret ? 'eyeoff' : 'eye')}</button><a class="ib" href="#reglages" style="color:inherit" aria-label="Réglages">${icon('gear')}</a></div>`;
const plural = (n, a, b = a + 's') => `${n} ${n > 1 ? b : a}`;

export const occRow = o => html`<li><button class="row ${o.skip ? 'off' : ''}" data-do="occ" data-key="${o.key}" data-date="${o.date}">${tile(o.item || { cat: o.cat })}<span class="t"><b>${o.name}</b><span>${catOf(P(), o.cat).name}${o.edited ? html`<span class="tag">modifié</span>` : ''}</span></span><span class="a">${signedAmt(o)}</span></button></li>`;
const alertRow = a => html`<button class="alert ${a.level || ''}" data-do="go" data-go="${JSON.stringify(a.go || {})}">${icon(a.icon)}<span style="color:inherit;font-size:16px"><b>${a.title}</b><span class="amt">${a.text}</span></span></button>`;

/* ---------- Mois ---------- */

function heroText(p, days) {
  const last = days.at(-1), d = U.day ? days.find(x => x.date === U.day) : null, t = d || last;
  if (t.balance == null) return { label: `Reste de ${D.fmtMonthName(U.ym)}`, value: M.monthSummary(p, U.ym).net };
  const label = !M.hasBalance(p) ? (d ? `Bilan du 1er au ${D.fmtDay(d.date)}` : `Bilan de ${D.fmtMonthName(U.ym)}`)
    : t.date < now() ? `Solde le ${D.fmtDay(t.date)}` : `Solde prévu le ${D.fmtDay(t.date)}`;
  return { label, value: t.balance };
}
export function viewMois() {
  const p = P(), s = M.monthSummary(p, U.ym), { days } = M.dailyBalance(p, D.firstDay(U.ym), D.lastDay(U.ym));
  const t = now(), cur = U.ym === D.monthOf(t), h = heroText(p, days), left = M.daysLeft(U.ym, t);
  const al = cur ? M.alerts(p, eur, t) : [];
  const soon = cur ? M.occurrences(p, D.addDays(t, 1), D.addDays(t, 31)).slice(0, 6) : [];
  const empty = !p.items.length, safe = cur ? M.safeToSpend(p, t) : null;
  const under = M.hasBalance(p) && days.some(d => d.balance != null && d.balance < 0), known = days.filter(d => d.balance != null).length;
  return html`<header class="field"><div class="wrap">${monthBar()}
    <p class="cap" id="hl">${h.label}</p><p class="huge amt ${h.value < 0 ? 'neg' : ''}" id="hv">${eur(h.value)}</p>
    ${known >= 5 ? html`<div class="plot" id="line"></div>` : html`<p class="say">${known ? `Tes prévisions commencent le ${D.fmtDay(M.lastAnchor(p).date)}.` : 'Aucun solde connu pour ce mois.'}</p>${known ? html`<button class="btn f w" style="margin-top:10px" data-do="month" data-n="1">Voir ${D.fmtMonth(D.addMonths(U.ym, 1)).toLowerCase()}</button>` : ''}`}
    ${M.hasBalance(p) ? '' : html`<div class="acts" style="margin-top:8px"><button class="btn f w" data-do="anchor">Indiquer le solde de mon compte</button></div>`}
    <dl class="trio"><div><dt>Revenus</dt><dd class="amt">${eur(s.income)}</dd></div><div><dt>Charges fixes</dt><dd class="amt">${eur(s.fixed)}</dd></div><div><dt>Reste à vivre</dt><dd class="amt">${eur(s.free)}</dd></div></dl>
    ${safe ? html`<p class="say">${safe.amount > 0 ? html`Jusqu'à ton prochain revenu, le ${D.fmtDay(safe.until)}, tu peux dépenser <b class="amt">${eur(safe.amount)}</b>, soit <b class="amt">${eur(Math.floor(safe.amount / safe.days))}</b> par jour.` : html`Il te manque <b class="amt">${eur(-safe.amount)}</b> pour tenir jusqu'à ton prochain revenu, le ${D.fmtDay(safe.until)}.`}</p>` : s.income && left ? html`<p class="say">${s.left >= 0 ? left > 1 ? html`Encore <b class="amt">${eur(s.left)}</b> à dépenser, soit <b class="amt">${eur(Math.floor(s.left / left))}</b> par jour pendant ${left} jours.` : html`Encore <b class="amt">${eur(s.left)}</b> à dépenser, et c'est le dernier jour du mois.` : html`Tu as dépassé ton reste à vivre de <b class="amt">${eur(-s.left)}</b>.`}</p>` : ''}
  </div></header>
  <div class="wrap">
    ${saveError ? html`<section class="b"><p class="alert bad">${icon('warn')}<span><b>Enregistrement impossible</b>Le navigateur bloque le stockage. Exporte tes données dans Réglages avant de fermer.</span></p></section>` : ''}
    ${empty ? html`<section class="b"><h2>Ajoute tes prélèvements</h2><p class="muted" style="margin:6px 0 14px">Loyer, assurances, abonnements… Le calendrier et les prévisions se remplissent tout seuls.</p><div class="acts two"><button class="btn p" data-do="bulk">Tout saisir d'un coup</button><button class="btn" data-do="statement">Lire un relevé bancaire</button></div></section>` : ''}
    <div class="cols"><div>
    ${al.length ? html`<section class="b">${al.slice(0, 1).map(alertRow)}${al.length > 1 ? html`<details class="more"><summary>${icon('next')}${plural(al.length - 1, 'autre alerte', 'autres alertes')}</summary>${al.slice(1).map(alertRow)}</details>` : ''}</section>` : ''}
    <section class="b" aria-label="Calendrier">${calendar(p, days)}${under ? html`<p class="muted small" style="margin-top:8px"><span style="display:inline-block;width:18px;height:3px;border-radius:2px;background:var(--bad);vertical-align:4px;margin-right:7px"></span>Solde sous zéro</p>` : ''}</section>
    </div><div>
    <section class="b" id="daybox">${dayBox(days)}</section>
    ${soon.length ? html`<section class="b"><div class="head"><h2>À venir</h2></div><ul class="rows">${soon.map(o => html`<li><button class="row" data-do="occ" data-key="${o.key}" data-date="${o.date}">${tile(o.item || { cat: o.cat })}<span class="t"><b>${o.name}</b><span>${D.fmtWeek(o.date)}, ${D.relative(o.date, t)}</span></span><span class="a">${signedAmt(o)}</span></button></li>`)}</ul></section>` : ''}
    </div></div></div>`;
}
function calendar(p, days) {
  const t = now(), off = D.weekday(days[0].date);
  return html`<div class="cal">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(x => html`<small>${x}</small>`)}${Array(off).fill(raw('<span></span>'))}${days.map(d => {
    const n = D.parts(d.date)[2], tot = M.sum(d.moves, M.signed), has = d.moves.length;
    return html`<button class="day ${has ? 'has' : ''} ${d.date === t ? 'now' : ''} ${d.date === U.day ? 'on' : ''} ${M.hasBalance(p) && d.balance != null && d.balance < 0 ? 'under' : ''}" data-do="day" data-d="${d.date}" aria-pressed="${String(d.date === U.day)}" aria-label="${D.fmtLong(d.date)}${has ? `, ${plural(has, 'mouvement')}, ${eur(tot)}` : ', aucun mouvement'}">${n}${has ? html`<i class="amt ${tot > 0 ? 'in' : ''}">${tot > 0 ? '+' : ''}${short(tot).replace(/\s?€/, '')}</i><span class="dots">${d.moves.slice(0, 4).map(m => html`<u style="--q:var(--q${raw(catOf(p, m.cat).hue || 0)})"></u>`)}</span>` : ''}</button>`;
  })}</div>`;
}
function dayBox(days) {
  const t = now(), date = U.day || (U.ym === D.monthOf(t) ? t : null);
  if (!date) {
    const all = days.flatMap(d => d.moves);
    return html`<div class="head"><h2>${plural(all.length, 'mouvement')} ce mois-ci</h2></div><p class="muted">Touche un jour pour voir le détail.</p>`;
  }
  const d = days.find(x => x.date === date);
  // Les échéances « pas prélevées » restent visibles, barrées, pour pouvoir les rétablir.
  const moves = M.occurrences(P(), date, date, { withSkipped: true });
  return html`<div class="head"><h2>${D.fmtLong(date).replace(/^./, c => c.toUpperCase())}</h2><button class="btn t" data-do="add" data-date="${date}">${icon('plus')}Ajouter</button></div>
    ${moves.length ? html`<ul class="rows">${moves.map(occRow)}</ul>` : html`<p class="muted">Aucun mouvement ce jour-là.</p>`}
    ${M.hasBalance(P()) && d.balance != null ? html`<p class="kv" style="margin-top:6px"><span>Solde en fin de journée</span><b class="amt num ${d.balance < 0 ? 'bad' : ''}">${eur(d.balance)}</b></p>` : ''}`;
}
let line = null;
function paintMois() {
  const p = P(), { days } = M.dailyBalance(p, D.firstDay(U.ym), D.lastDay(U.ym)), box = $('#line');
  if (!box) return;
  const draw = () => { line = monthLine(box, days, { now: now(), short, sel: U.day ? days.findIndex(d => d.date === U.day) : null }); };
  draw();
  const pick = e => { const r = box.getBoundingClientRect(); selectDay(days[line.at(e.clientX - r.left)].date, days); };
  let down = false;
  box.onpointerdown = e => { down = true; pick(e); };
  box.onpointermove = e => { if (down || e.pointerType === 'mouse') pick(e); };
  box.onpointerup = box.onpointercancel = () => { down = false; };
  box.onpointerleave = e => { if (e.pointerType === 'mouse' && !down) down = false; };
}
/** Change de jour sans tout redessiner : la ligne, le calendrier et le détail suivent le doigt. */
export function selectDay(date, days) {
  if (date === U.day) return;
  U.day = date;
  days ||= M.dailyBalance(P(), D.firstDay(U.ym), D.lastDay(U.ym)).days;
  const h = heroText(P(), days);
  $('#hl').textContent = h.label; $('#hv').textContent = eur(h.value); $('#hv').classList.toggle('neg', h.value < 0);
  line?.move(date ? days.findIndex(d => d.date === date) : null);
  document.querySelectorAll('.day').forEach(b => { const on = b.dataset.d === date; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#daybox').innerHTML = String(dayBox(days));
}

/* ---------- Charges ---------- */

const nextText = (p, i) => { const o = M.nextOccurrence(p, i); return o ? `${FREQS[i.freq].short}, prochain le ${D.fmtShort(o.date)}` : FREQS[i.freq].short; };
export function viewCharges() {
  const p = P(), t = now(), out = U.type === 'out';
  const all = p.items.filter(i => i.type === U.type && i.freq !== 'once');
  const run = all.filter(i => M.isRunning(i, t)), monthly = M.sum(run, i => M.monthlyCost(i, t)), yearly = M.sum(run, i => M.yearlyCost(i, t));
  const prov = out ? M.provision(p, t) : { monthly: 0 };
  return html`<header class="field"><div class="wrap"><div class="bar"><h1>Charges et revenus fixes</h1><button class="ib" data-do="discret" aria-label="Masquer ou afficher les montants">${icon(S.ui.discret ? 'eyeoff' : 'eye')}</button><a class="ib" href="#reglages" style="color:inherit" aria-label="Réglages">${icon('gear')}</a></div>
    <div class="seg" role="group" aria-label="Type">${[['out', 'Dépenses'], ['in', 'Revenus']].map(([k, n]) => html`<button data-do="type" data-t="${k}" aria-pressed="${String(U.type === k)}">${n}</button>`)}</div>
    <p class="cap" style="margin-top:16px">En moyenne, par mois</p><p class="huge amt">${eur(monthly)}</p>
    <p class="say"><b class="amt">${eur(yearly)}</b> par an, ${plural(run.length, out ? 'charge active' : 'revenu actif', out ? 'charges actives' : 'revenus actifs')}.${prov.monthly ? html` Dont <b class="amt">${eur(prov.monthly)}</b> par mois à prévoir pour les paiements non mensuels.` : ''}</p>
  </div></header><div class="wrap">
    ${all.length ? html`<section class="b"><div class="find"><label>${icon('search')}<span class="sr">Rechercher</span><input id="q" type="search" placeholder="Rechercher" value="${U.q}" autocomplete="off"></label><label><span class="sr">Trier</span><select id="sort" style="width:auto">${options([['date', 'Prochaine date'], ['amount', 'Montant'], ['name', 'Nom']], U.sort)}</select></label></div>${chips(p, run, t)}</section>` : ''}
    <section class="b" id="list" style="margin-top:12px">${chargeList(p, all, t)}</section>
    <section class="b acts two"><button class="btn" data-do="bulk">${icon('list')}Saisie rapide</button><button class="btn" data-do="statement">${icon('file')}Lire un relevé</button></section>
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
  const dates = new Map(all.map(i => [i.id, M.nextOccurrence(p, i, t)?.date || '9999']));
  const f = all.filter(i => (!q || i.name.toLowerCase().includes(q) || catOf(p, i.cat).name.toLowerCase().includes(q)) && (!U.cat || i.cat === U.cat))
    .sort((a, b) => (U.sort === 'amount' ? M.monthlyCost(b, t) - M.monthlyCost(a, t) : U.sort === 'name' ? a.name.localeCompare(b.name, 'fr') : dates.get(a.id).localeCompare(dates.get(b.id))));
  const run = f.filter(i => M.isRunning(i, t)), paused = f.filter(i => !M.isEnded(i, t) && M.isPaused(i, t)), ended = f.filter(i => M.isEnded(i, t));
  const row = i => html`<li><button class="row" data-do="item" data-id="${i.id}">${tile(i)}<span class="t"><b>${i.name}${i.trial && i.start > t ? html`<span class="tag">essai</span>` : ''}${i.use === 'review' ? html`<span class="tag">à revoir</span>` : ''}</b><span>${nextText(p, i)}</span></span><span class="a"><span class="amt num ${i.type === 'in' ? 'in' : ''}">${eur(M.currentPrice(i, t))}</span>${i.freq !== 'monthly' ? html`<small class="amt num">${eur(M.monthlyCost(i, t))} par mois</small>` : i.split > 1 ? html`<small>ta part, 1/${i.split}</small>` : ''}</span></button></li>`;
  if (!all.length) return html`<div class="empty"><p>${U.type === 'out' ? "Aucune charge fixe pour l'instant. Commence par ton loyer, tes assurances et tes abonnements." : "Aucun revenu régulier. Ajoute ton salaire pour connaître ton reste à vivre."}</p><div class="acts"><button class="btn p" data-do="add" data-freq="monthly">${U.type === 'out' ? 'Ajouter une charge' : 'Ajouter un revenu'}</button></div></div>`;
  if (!f.length) return html`<p class="empty">Rien ne correspond à cette recherche.</p>`;
  const more = (l, n) => (l.length ? html`<details class="more"><summary>${icon('next')}${n} (${l.length})</summary><ul class="rows">${l.map(row)}</ul></details>` : '');
  return html`<ul class="rows">${run.map(row)}</ul>${more(paused, 'En pause')}${more(ended, 'Terminées')}`;
}

/* ---------- Budget ---------- */

export function viewBudget() {
  const p = P(), t = now(), s = M.monthSummary(p, U.ym), left = s.left;
  const parts = [['--k1', 'Charges fixes', s.fixed], ['--k3', 'Épargne', Math.max(0, s.savings)], ['--k2', 'Dépenses du mois', s.variable]];
  const tot = Math.max(s.income, M.sum(parts, x => x[2])) || 1;
  const envs = Object.entries(p.budgets), planned = M.sum(envs, e => e[1]);
  const outside = M.sum(Object.entries(s.varByCat).filter(([c]) => !p.budgets[c]), x => x[1]);
  const free = s.free - planned - outside;
  const once = s.occ.filter(o => o.kind !== 'fixed').reverse();
  const owe = M.sum(p.debts.filter(d => d.kind === 'owe'), M.debtLeft), owed = M.sum(p.debts.filter(d => d.kind === 'owed'), M.debtLeft);
  return html`<header class="field"><div class="wrap">${monthBar()}
    <p class="cap">${left < 0 ? 'Dépassement du mois' : 'Reste du mois'}</p><p class="huge amt ${left < 0 ? 'neg' : ''}">${eur(left)}</p>
    <p class="say">${s.income ? html`Sur <b class="amt">${eur(s.income)}</b> de revenus en ${D.fmtMonthName(U.ym)}.` : 'Ajoute tes revenus pour connaître ton vrai reste à vivre.'}</p></div></header>
  <div class="wrap"><div class="cols"><div>
    <section class="b"><h2 style="margin-bottom:12px">Où va ton argent</h2>${s.income || s.out ? html`<div class="split" aria-hidden="true">${parts.filter(x => x[2] > 0).map(([k, , v]) => html`<i style="--k:var(${raw(k)});flex:${raw(v / tot)} 1 0"></i>`)}${left > 0 ? html`<i style="--k:var(--s2);flex:${raw(left / tot)} 1 0"></i>` : ''}</div>` : ''}
      ${parts.map(([k, n, v]) => html`<div class="key"><i style="--k:var(${raw(k)})"></i><span>${n}</span><b class="amt num">${eur(v)}</b></div>`)}<div class="key"><i style="--k:var(--s2)"></i><span>${left < 0 ? 'Il manque' : 'Disponible'}</span><b class="amt num ${left < 0 ? 'bad' : ''}">${eur(Math.abs(left))}</b></div></section>
    <section class="b"><div class="head"><h2>Enveloppes</h2><button class="btn t" data-do="env">${icon('plus')}Ajouter</button></div>
      ${envs.length ? html`${envs.map(([c, limit]) => { const v = s.varByCat[c] || 0, k = catOf(p, c), over = v > limit; return html`<button class="env" data-do="env" data-c="${c}"><span class="l">${icon(catIcon(k))}<b>${k.name}</b><span class="num amt">${eur(v)}</span></span><span class="meter ${over ? 'over' : ''}" style="display:block"><i style="width:${raw(Math.min(100, (v / limit) * 100))}%"></i></span><small class="amt">${over ? `Dépassée de ${eur(v - limit)}` : `Encore ${eur(limit - v)}`} sur ${eur(limit)}</small></button>`; })}<p class="muted small" style="margin-top:12px">${s.income ? html`Une fois les enveloppes réservées, il reste <b class="amt ${free < 0 ? 'bad' : ''}">${eur(free)}</b> non affectés. ` : ''}Les charges fixes ne comptent pas dans les enveloppes.</p>` : html`<p class="muted">Fixe une limite par mois pour les courses, l'essence ou les sorties. L'app te prévient si tu la dépasses.</p>`}</section>
    <section class="b"><div class="head"><h2>Dépenses du mois</h2><button class="btn t" data-do="add" data-freq="once">${icon('plus')}Ajouter</button></div>${once.length ? html`<ul class="rows">${(U.allMoves ? once : once.slice(0, 6)).map(o => html`<li><button class="row" data-do="occ" data-key="${o.key}" data-date="${o.date}">${tile(o.item || { cat: o.cat })}<span class="t"><b>${o.name}</b><span>${D.fmtWeek(o.date)}</span></span><span class="a">${signedAmt(o)}</span></button></li>`)}</ul>${once.length > 6 && !U.allMoves ? html`<button class="btn t" data-do="allmoves">Voir les ${once.length} mouvements</button>` : ''}` : html`<p class="muted">Aucune dépense ponctuelle ce mois-ci.</p>`}</section>
  </div><div>
    <section class="b"><div class="head"><h2>Objectifs d'épargne</h2><button class="btn t" data-do="goal">${icon('plus')}Ajouter</button></div>${p.goals.length ? p.goals.map(g => { const x = M.goalState(p, g, t); return html`<button class="env" data-do="goalview" data-id="${g.id}"><span class="l">${icon('target')}<b>${g.name}</b><span class="num amt">${eur(x.saved)}</span></span><span class="meter" style="display:block;--k:var(--k3)"><i style="width:${raw(x.ratio * 100)}%"></i></span><small class="amt">${x.missing ? `Encore ${eur(x.missing)}${x.eta ? `, atteint vers ${D.fmtMonth(x.eta).toLowerCase()}` : x.needed ? `, soit ${eur(x.needed)} par mois` : ''}` : 'Objectif atteint'}</small></button>`; }) : html`<p class="muted">Vacances, voiture, matelas de sécurité : fixe un montant, l'app calcule la date.</p>`}</section>
    <section class="b"><div class="head"><h2>Dettes et prêts</h2><button class="btn t" data-do="debt">${icon('plus')}Ajouter</button></div>${p.debts.length ? html`<p class="muted" style="margin-bottom:6px">Tu dois <b class="amt num" style="color:var(--ink)">${eur(owe)}</b>. On te doit <b class="amt num" style="color:var(--ink)">${eur(owed)}</b>.</p>${[...p.debts].sort((a, b) => !M.debtLeft(a) - !M.debtLeft(b)).map(d => { const l = M.debtLeft(d); return html`<button class="env" data-do="debtview" data-id="${d.id}"><span class="l">${icon('coins')}<b>${d.kind === 'owe' ? `À rendre à ${d.name}` : `${d.name} te doit`}</b><span class="num amt">${l ? eur(l) : 'Soldé'}</span></span><span class="meter" style="display:block;--k:var(--k3)"><i style="width:${raw(d.amount ? (1 - l / d.amount) * 100 : 0)}%"></i></span>${d.date && l ? html`<small>Pour le ${D.fmtFull(d.date)}</small>` : ''}</button>`; })}` : html`<p class="muted">Note ce que tu dois et ce qu'on te doit, avec les remboursements partiels.</p>`}</section>
  </div></div></div>`;
}

/* ---------- Analyse ---------- */

export const analyseSeries = (p, t = now()) => (U.range === 'next' ? M.series(p, D.monthOf(t), 12) : M.series(p, D.addMonths(D.monthOf(t), -5), 6));
export function viewAnalyse() {
  const p = P(), t = now(), s = M.monthSummary(p, U.ym);
  const ratio = s.income ? s.fixed / s.income : null, pct = ratio == null ? 0 : Math.round(ratio * 100);
  const f = M.findings(p, eur, t), need = M.needsSplit(p, s), data = analyseSeries(p, t);
  const subs = p.items.filter(i => i.type === 'out' && M.isRunning(i, t) && i.freq !== 'once' && catOf(p, i.cat).need === 'envie').sort((a, b) => M.yearlyCost(b, t) - M.yearlyCost(a, t));
  const cats = catData(p, s, t), top = cats[0]?.[1] || 1, catTotal = M.sum(cats, x => x[1]);
  if (!p.items.length) return html`<header class="field"><div class="wrap">${monthBar()}<h2 style="font-size:28px">Rien à analyser pour l'instant</h2><p class="say">Ajoute tes charges et tes revenus : les tendances et les pistes d'économie apparaîtront ici.</p></div></header><div class="wrap"><section class="b acts two"><button class="btn p" data-do="bulk">Tout saisir d'un coup</button><button class="btn" data-do="statement">Lire un relevé</button></section></div>`;
  const usual = M.usualSpending(p, t);
  const simSel = subs.filter(i => U.sim.has(i.id));
  return html`<header class="field"><div class="wrap">${monthBar()}
    <h2 style="font-size:28px;font-weight:640;font-stretch:88%;line-height:1.1">${ratio == null ? 'Ajoute tes revenus pour mesurer le poids de tes charges' : html`Tes charges fixes prennent ${pct} % de tes revenus`}</h2>
    ${ratio == null ? '' : html`<div class="scale" role="img" aria-label="${pct} % pour un repère de 50 %"><i style="width:${raw(Math.min(100, pct))}%"></i><u style="left:50%"></u><small style="left:50%">repère 50 %</small></div><p class="say">${pct <= 50 ? 'Tu restes dans le repère courant de 50 %.' : pct <= 65 ? "C'est au-dessus du repère courant de 50 %. Regarde les pistes plus bas." : "C'est lourd : chaque charge supprimée compte."}</p>`}
  </div></header><div class="wrap"><div class="cols"><div>
    ${f.length ? html`<section class="b"><h2 style="margin-bottom:12px">Ce qu'il faut savoir</h2>${f.map(alertRow)}</section>` : ''}
    <section class="b"><div class="head"><h2>Mois par mois</h2></div><div class="seg" role="group" aria-label="Période">${[['past', '6 derniers mois'], ['next', '12 prochains']].map(([k, n]) => html`<button data-do="range" data-r="${k}" aria-pressed="${String(U.range === k)}">${n}</button>`)}</div>
      <p class="read" id="colread" style="margin-top:14px"></p><div class="plot" id="cols" style="cursor:default"></div>
      <div class="legend"><span><i style="--k:var(--k1)"></i>Charges fixes</span><span><i style="--k:var(--k2)"></i>Dépenses</span><span><i style="--k:var(--k3)"></i>Épargne</span><span><i class="ln" style="--k:var(--ink)"></i>Revenus</span></div>
      <details class="more"><summary>${icon('next')}Voir les chiffres</summary><div class="tbl"><table><thead><tr><th>Mois</th><th>Revenus</th><th>Fixes</th><th>Dépenses</th><th>Épargne</th><th>Reste</th></tr></thead><tbody>${data.map(m => html`<tr class="amt"><td>${D.fmtMonthShort(m.ym)} ${m.ym.slice(2, 4)}</td><td>${eur(m.income)}</td><td>${eur(m.fixed)}</td><td>${eur(m.variable)}</td><td>${eur(m.savings)}</td><td class="${m.left < 0 ? 'bad' : ''}">${eur(m.left)}</td></tr>`)}</tbody></table></div></details></section>
    ${M.hasBalance(p) ? html`<section class="b"><h2>Ton solde sur 12 mois</h2><p class="read" id="balread" style="margin-top:6px"></p><div class="plot" id="bal"></div>${usual ? check('usual', html`Compter mes dépenses courantes, <span class="amt">${eur(usual)}</span> par mois`, U.usual, M.usualIsAverage(p, t) ? 'Moyenne de tes derniers mois complets' : 'Total de tes enveloppes') : html`<p class="muted small" style="margin-top:8px">Seuls tes mouvements enregistrés sont comptés. Note tes dépenses ou crée des enveloppes pour une prévision plus réaliste.</p>`}</section>` : ''}
  </div><div>
    <section class="b"><div class="head"><h2>Par catégorie</h2><span class="muted amt num">${eur(catTotal)}</span></div><div class="seg" role="group" aria-label="Période des catégories">${[['mois', D.fmtMonthName(U.ym).replace(/^./, c => c.toUpperCase())], ['moy', 'Moyenne sur 12 mois']].map(([k, n]) => html`<button data-do="catmode" data-m="${k}" aria-pressed="${String(U.catMode === k)}">${n}</button>`)}</div><div style="margin-top:12px">${cats.length ? [cats.slice(0, 7), cats.slice(7)].map((g, k) => { const rows = g.map(([c, v]) => html`<button class="cb" data-do="catview" data-c="${c}">${icon(catIcon(catOf(p, c)))}<span>${catOf(p, c).name}</span><b class="amt num" style="font-weight:620">${eur(v)}</b><span class="bar2"><i style="width:${raw(Math.max(1, (v / top) * 82))}%"></i><span class="muted" style="font-size:13px">${Math.round((v / catTotal) * 100) || '< 1'} %</span></span></button>`); return !k ? rows : g.length ? html`<details class="more"><summary>${icon('next')}${plural(g.length, 'autre catégorie', 'autres catégories')}</summary>${rows}</details>` : ''; }) : html`<p class="muted">Aucune dépense ce mois-ci.</p>`}</div></section>
    ${s.income ? html`<section class="b"><h2>Règle 50/30/20</h2><p class="muted" style="margin:4px 0 8px">Un repère courant : la moitié pour les besoins, 30 % pour les envies, 20 % de côté.</p>${[['besoin', 'Besoins', 50], ['envie', 'Envies', 30], ['epargne', 'Épargne', 20]].map(([k, n, goal]) => { const v = Math.round((need[k] / s.income) * 100); return html`<div class="env" style="border:0;padding:7px 0"><span class="l"><b>${n}</b><span class="num">${v} % <span class="muted">pour ${goal} %</span></span></span><span class="meter" style="display:block"><i style="width:${raw(Math.max(0, Math.min(100, v)))}%"></i></span></div>`; })}</section>` : ''}
    ${subs.length ? html`<section class="b" id="sim"><h2>Et si tu arrêtais ?</h2><p class="muted" style="margin:4px 0 6px">Coche des abonnements pour voir l'économie. Rien n'est supprimé.</p>${subs.map(i => html`<label class="ck" style="margin:0;border-bottom:1px solid var(--line);min-height:54px"><input type="checkbox" data-sim="${i.id}" ${U.sim.has(i.id) ? raw('checked') : ''}><span style="flex:1">${i.name}</span><span class="amt num muted">${eur(M.yearlyCost(i, t))} par an</span></label>`)}<p class="note" id="simout" style="margin-top:14px" role="status">${simText(simSel, t)}</p></section>` : ''}
  </div></div></div>`;
}
export const simText = (sel, t = now()) => (sel.length ? html`Tu gagnerais <b class="amt">${eur(M.sum(sel, i => M.monthlyCost(i, t)))} par mois</b>, soit <b class="amt">${eur(M.sum(sel, i => M.yearlyCost(i, t)))} par an</b>.` : 'Aucun abonnement coché.');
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

const PALETTES = [['petrole', 'Pétrole', '#2c5a63', '#ff8a6b'], ['prune', 'Prune', '#6b3a4f', '#f0a040'], ['foret', 'Forêt', '#2f5a44', '#d8b23c'], ['encre', 'Encre', '#38488f', '#ff8a6b'], ['graphite', 'Graphite', '#4a4d50', '#ff8a6b']];
export function viewReglages() {
  const p = P(), t = now(), a = M.lastAnchor(p), link = (d, i, l, s) => html`<li><button class="row" data-do="${d}">${icon(i)}<span class="t"><b>${l}</b>${s ? html`<span>${s}</span>` : ''}</span>${icon('next')}</button></li>`;
  const ios = /iPhone|iPad/.test(navigator.userAgent), alone = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  return html`<header class="field"><div class="wrap"><div class="bar"><a class="ib" href="#mois" style="color:inherit;margin-right:-6px" aria-label="Retour">${icon('prev')}</a><h1>Réglages</h1></div>
    <p class="cap">Solde de référence</p><p class="big amt">${a ? eur(a.amount) : 'Non renseigné'}</p><p class="say">${a ? `Relevé le ${D.fmtFull(a.date)}. Mets-le à jour quand il s'écarte de ta banque.` : 'Il permet de prévoir ton solde jour par jour.'}</p><button class="btn f" style="margin-top:12px" data-do="anchor">${a ? 'Mettre à jour le solde' : 'Indiquer mon solde'}</button></div></header>
  <div class="wrap"><div class="cols"><div>
    <section class="b"><h2>Profils</h2><ul class="rows">${S.profiles.map(x => html`<li><div class="row"><button class="t" data-do="profile" data-id="${x.id}" style="text-align:left;min-height:44px;display:flex;align-items:center;gap:12px">${icon(x.id === S.active ? 'check' : 'user')}<b>${x.name}</b>${x.id === S.active ? html`<span class="muted small">affiché</span>` : ''}</button><button class="ib" data-do="profedit" data-id="${x.id}" aria-label="Modifier ${x.name}">${icon('edit')}</button></div></li>`)}</ul><button class="btn t" data-do="profedit">${icon('plus')}Ajouter un profil</button><p class="muted small">Un profil par budget : perso, couple, activité. Rien n'est mélangé.</p></section>
    <section class="b"><h2>Importer</h2><ul class="rows">${link('statement', 'file', 'Lire un relevé bancaire', 'CSV ou OFX : les prélèvements sont repérés tout seuls')}${link('bulk', 'list', 'Saisir plusieurs charges', 'Une ligne par prélèvement')}${isFinance2(oldFinance2()) ? link('oldfinance', 'remboursement', 'Reprendre Finance2', 'Données trouvées dans ce navigateur') : ''}${link('restore', 'upload', 'Restaurer une sauvegarde', 'Fichier de cette app ou de Finance2')}</ul></section>
    <section class="b"><h2>Rappels et sauvegarde</h2><ul class="rows">${link('ics', 'bell', 'Rappels avant prélèvement', 'Dans le calendrier du téléphone')}${link('export', 'download', 'Sauvegarder mes données', S.lastExport ? `Dernière sauvegarde : ${D.fmtFull(S.lastExport)}` : 'Aucune sauvegarde pour le moment')}${link('csv', 'file', 'Exporter en tableur', 'Tous les mouvements sur 24 mois, en CSV')}</ul></section>
  </div><div>
    <section class="b"><h2 style="margin-bottom:12px">Apparence</h2><div class="seg" role="group" aria-label="Thème">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, n]) => html`<button data-do="theme" data-t="${k}" aria-pressed="${String(S.ui.theme === k)}">${n}</button>`)}</div><div class="sw" style="margin-top:16px">${PALETTES.map(([k, n, x, y]) => html`<button data-do="palette" data-p="${k}" aria-pressed="${String(S.ui.palette === k)}" aria-label="${n}" title="${n}" style="--x:${raw(x)};--y:${raw(y)}"></button>`)}</div></section>
    <section class="b"><h2>Préférences</h2>
      ${field('Devise du profil', html`<select id="currency">${options(Object.entries(CURRENCIES).map(([k, n]) => [k, `${n} (${k})`]), p.currency)}</select>`)}
      ${field("M'alerter si le solde passe sous", html`<input id="under" inputmode="decimal" value="${p.alertUnder ? p.alertUnder / 100 : ''}" placeholder="0">`)}
      ${check('weekend', 'Reporter au lundi les prélèvements du week-end', p.weekendShift, 'Comme le font la plupart des banques')}
      <ul class="rows" style="margin-top:6px">${link('cats', 'tag', 'Mes catégories', p.cats.length ? plural(p.cats.length, 'catégorie personnelle', 'catégories personnelles') : 'Ajoute les tiennes')}</ul></section>
    ${canLock() ? html`<section class="b"><h2>Sécurité</h2><ul class="rows">${link('lock', 'lock', isLocked() ? 'Changer ou retirer le code' : 'Protéger par un code', isLocked() ? 'Tes données sont chiffrées sur ce téléphone' : 'Chiffre les données et demande un code à l’ouverture')}</ul></section>` : ''}
    ${alone ? '' : html`<section class="b"><h2>Installer sur l'écran d'accueil</h2><p class="muted" style="margin-top:6px">${ios ? 'Dans Safari : bouton Partager, puis « Sur l’écran d’accueil ». Fais-le avant de saisir tes données, car l’app installée a son propre stockage.' : 'Dans le menu du navigateur, choisis « Installer » ou « Ajouter à l’écran d’accueil ».'}</p></section>`}
    <section class="b"><h2>Données</h2><p class="muted" style="margin:6px 0 8px">Tout reste sur cet appareil. Pas de compte, pas de publicité, pas de connexion à ta banque.</p><button class="btn t d" data-do="wipe" style="padding:0">${icon('trash')}Effacer toutes les données</button></section>
  </div></div></div>`;
}

export function hello() {
  const old = isFinance2(oldFinance2());
  return html`<div class="hello"><div><h1>Reste</h1><p>Ce qu'il te reste vraiment, chaque jour du mois, une fois les prélèvements passés.</p>
    <svg class="st" viewBox="0 0 400 92" aria-hidden="true"><path d="M0 14H52V26H104V52H168V60H232V78H300V8H400" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M0 14H52V26H104V52H168V60H232V78H300V8H400V92H0Z" fill="currentColor" opacity=".09"/><circle cx="266" cy="78" r="7" fill="var(--act)"/></svg>
    <form id="start" novalidate>${old ? html`<button type="button" class="btn p w" style="margin-top:22px" data-do="oldfinance">Reprendre mes données Finance2</button>` : ''}
    ${field('Ton prénom', html`<input name="name" autocomplete="given-name" placeholder="Facultatif">`)}
    <div class="g3">${field('Revenu du mois', html`<input name="income" inputmode="decimal" placeholder="1 900 €">`)}${field('Reçu le', html`<input name="day" inputmode="numeric" placeholder="28" maxlength="2">`)}</div>
    ${field('Solde de ton compte aujourd’hui', html`<input name="balance" inputmode="decimal" placeholder="450 €">`, 'Tu pourras compléter ou corriger plus tard.')}
    <p class="err" role="alert" style="color:oklch(.85 .11 25)"></p><button class="btn p w" style="margin-top:22px">Commencer</button></form>
    <div class="acts" style="margin-top:10px;justify-content:center"><button class="btn t" data-do="demo">Voir un exemple</button><button class="btn t" data-do="restore">J'ai une sauvegarde</button></div></div></div>`;
}
export const lockScreen = () => html`<div class="hello"><div><h1>Reste</h1><p>Tes données sont chiffrées. Entre ton code pour les ouvrir.</p><form id="unlock" novalidate>${field('Code', html`<input name="pass" type="password" autocomplete="current-password" required>`)}<p class="err" role="alert" style="color:oklch(.85 .11 25)"></p><button class="btn p w" style="margin-top:18px">Ouvrir</button></form><div class="acts" style="margin-top:14px;justify-content:center"><button class="btn t" data-do="forgot">Code oublié</button></div></div></div>`;

export const VIEWS = { mois: [viewMois, paintMois], charges: [viewCharges], budget: [viewBudget], analyse: [viewAnalyse, paintAnalyse], reglages: [viewReglages] };
