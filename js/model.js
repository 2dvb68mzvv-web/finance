// Moteur de calcul. Aucune dépendance à l'écran : tout est testé dans tests/.
// Les montants sont des centimes entiers, les dates des chaînes AAAA-MM-JJ.

import {
  toNum, addDays, diffDays, monthOf, firstDay, lastDay, addMonths, diffMonths,
  shiftMonths, weekday, daysInMonth, today as _today, fmtDay, fmtFull, fmtMonthName, fmtMonth,
} from './dates.js';
import { catOf } from './categories.js';

export const FREQS = {
  monthly: { name: 'Tous les mois', short: 'Mensuel', months: 1, per: 12 },
  yearly: { name: 'Tous les ans', short: 'Annuel', months: 12, per: 1 },
  quarterly: { name: 'Tous les 3 mois', short: 'Trimestriel', months: 3, per: 4 },
  bimonthly: { name: 'Tous les 2 mois', short: 'Tous les 2 mois', months: 2, per: 6 },
  semiannual: { name: 'Tous les 6 mois', short: 'Semestriel', months: 6, per: 2 },
  weekly: { name: 'Toutes les semaines', short: 'Hebdo', days: 7, per: 365 / 7 },
  biweekly: { name: 'Toutes les 2 semaines', short: 'Toutes les 2 sem.', days: 14, per: 365 / 14 },
  daily: { name: 'Tous les jours', short: 'Quotidien', days: 1, per: 365 },
  once: { name: 'Une seule fois', short: 'Ponctuel', per: 0 },
};

export const uid = () => (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 13);
export const sum = (a, f = x => x) => a.reduce((n, x) => n + f(x), 0);

export const newProfile = (name = 'Moi') => ({
  id: uid(), name, currency: 'EUR', items: [], marks: {}, budgets: {}, goals: [], debts: [], cats: [],
  anchors: [], alertUnder: 0, weekendShift: false,
});

/* ---------- Échéances ---------- */

/** n-ième date théorique d'un mouvement (n commence à 0). */
export function nthDate(item, n) {
  const f = FREQS[item.freq];
  if (item.freq === 'once') return n === 0 ? item.start : null;
  return f.months ? shiftMonths(item.start, n * f.months) : addDays(item.start, n * f.days);
}

/** Dates théoriques entre deux bornes incluses, avec leur rang. */
export function nominalDates(item, from, to) {
  const out = [];
  if (!item.start || to < item.start) return out;
  if (item.freq === 'once') return item.start >= from && item.start <= to ? [{ date: item.start, n: 0 }] : out;
  const f = FREQS[item.freq];
  let n = f.months
    ? Math.floor(diffMonths(monthOf(item.start), monthOf(from)) / f.months) - 1
    : Math.floor(diffDays(item.start, from) / f.days) - 1;
  for (n = Math.max(0, n); ; n++) {
    if (item.count && n >= item.count) break;
    const date = nthDate(item, n);
    if (date > to || (item.end && date > item.end)) break;
    if (date < from) continue;
    if ((item.pauses || []).some(p => date >= p.from && (!p.to || date < p.to))) continue;
    out.push({ date, n });
  }
  return out;
}

/** Montant catalogue (devise du mouvement) en vigueur à une date. */
export function priceAt(item, date) {
  let a = item.prices[0].amount;
  for (const p of item.prices) if (!p.from || p.from <= date) a = p.amount;
  return a;
}
/** Ma part, dans la devise du profil. */
export const myShare = (item, amount) => Math.round(amount * (item.rate || 1) / (item.split || 1));

const weekendShift = d => { const w = weekday(d); return w === 5 ? addDays(d, 2) : w === 6 ? addDays(d, 1) : d; };

/**
 * Tous les mouvements d'une période : charges, revenus, ponctuels,
 * remboursements de dettes et versements d'épargne manuels.
 */
export function occurrences(p, from, to, { withSkipped = false } = {}) {
  const res = [];
  const marks = p.marks || {};
  // On élargit la recherche pour récupérer les échéances déplacées dans la période.
  for (const item of p.items) {
    const push = (nominal, n) => {
      const key = item.id + '|' + nominal, m = marks[key] || {};
      const date = m.date || (p.weekendShift && item.freq !== 'once' ? weekendShift(nominal) : nominal);
      if (date < from || date > to || (m.skip && !withSkipped)) return;
      res.push({
        key, item, date, nominal, n, type: item.type, name: item.name, cat: item.cat,
        kind: item.freq === 'once' ? 'once' : 'fixed', skip: !!m.skip, edited: m.amount != null || !!m.date,
        amount: m.amount != null ? m.amount : myShare(item, priceAt(item, nominal)), at: item.at || 0,
      });
    };
    const wide = nominalDates(item, addDays(from, -2), addDays(to, 0));
    const seen = new Set();
    for (const { date, n } of wide) { seen.add(date); push(date, n); }
    for (const k in marks) {
      if (!marks[k].date || !k.startsWith(item.id + '|')) continue;
      const nominal = k.slice(item.id.length + 1);
      if (seen.has(nominal)) continue;
      const hit = nominalDates(item, nominal, nominal)[0];
      if (hit) push(nominal, hit.n);
    }
  }
  for (const d of p.debts || []) for (const pay of d.payments || []) {
    if (pay.date < from || pay.date > to) continue;
    res.push({ key: 'debt|' + pay.id, debt: d, date: pay.date, nominal: pay.date, n: 0, type: d.kind === 'owe' ? 'out' : 'in', name: (d.kind === 'owe' ? 'Remboursé à ' : 'Reçu de ') + d.name, cat: d.kind === 'owe' ? 'credit' : 'remboursement', kind: 'debt', amount: pay.amount, at: pay.at || 0 });
  }
  for (const g of p.goals || []) for (const dep of g.deposits || []) {
    if (dep.date < from || dep.date > to) continue;
    res.push({ key: 'goal|' + dep.id, goal: g, date: dep.date, nominal: dep.date, n: 0, type: dep.amount < 0 ? 'in' : 'out', name: (dep.amount < 0 ? 'Retrait : ' : 'Épargne : ') + g.name, cat: 'epargne', kind: 'goal', amount: Math.abs(dep.amount), at: dep.at || 0 });
  }
  return res.sort((a, b) => a.date.localeCompare(b.date) || (a.type === b.type ? b.amount - a.amount : a.type === 'in' ? -1 : 1));
}

export const signed = o => (o.type === 'in' ? 1 : -1) * (o.skip ? 0 : o.amount);
export const nextOccurrence = (p, item, from = _today()) => {
  const o = occurrences({ ...p, items: [item], debts: [], goals: [] }, from, addDays(from, 400));
  return o[0] || null;
};

/* ---------- Soldes ---------- */

// p.anchors : les soldes relevés à la banque, du plus ancien au plus récent.
// Chaque relevé fait foi à sa date ; avant le premier, le solde est inconnu (null).

export const hasBalance = p => p.anchors.length > 0;
export const lastAnchor = p => p.anchors.at(-1) || null;
/** Un mouvement du jour du relevé est déjà dans le solde, sauf une dépense notée après coup. */
const included = (a, o) => a.includesToday && (o.kind === 'fixed' || !(o.at > a.at));

export function addAnchor(p, a) {
  p.anchors = [...p.anchors.filter(x => x.date !== a.date), a].sort((x, y) => x.date.localeCompare(y.date));
}

/** Solde en début de journée, ou null s'il est inconnu. */
export function openingBalance(p, date) {
  const a = p.anchors.filter(x => x.date <= date).at(-1);
  if (!a) return null;
  if (a.date === date) return a.amount - sum(occurrences(p, date, date).filter(o => included(a, o)), signed);
  return a.amount + sum(occurrences(p, a.date, addDays(date, -1)).filter(o => o.date > a.date || !included(a, o)), signed);
}

/** Solde jour par jour (fin de journée). Sans aucun relevé, on part de 0. */
export function dailyBalance(p, from, to) {
  const known = hasBalance(p), opening = known ? openingBalance(p, from) : 0;
  const at = Object.fromEntries(p.anchors.map(a => [a.date, a])), byDay = {};
  for (const o of occurrences(p, from, to)) (byDay[o.date] ||= []).push(o);
  const days = [];
  let b = opening;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const moves = byDay[d] || [], a = at[d];
    if (a) b = a.amount + sum(moves.filter(o => !included(a, o)), signed);
    else if (b != null) b += sum(moves, signed);
    days.push({ date: d, balance: b, moves });
  }
  return { opening, days };
}
export const lowest = days => { const k = days.filter(d => d.balance != null); return k.reduce((m, d) => (d.balance < m.balance ? d : m), k[0]); };

/* ---------- Mois ---------- */

export function monthSummary(p, ym) {
  const occ = occurrences(p, firstDay(ym), lastDay(ym));
  const s = { ym, occ, income: 0, fixed: 0, variable: 0, savings: 0, byCat: {}, varByCat: {} };
  for (const o of occ) {
    if (o.type === 'in') {
      if (o.kind === 'goal') s.savings -= o.amount; else s.income += o.amount;
      continue;
    }
    if (o.cat === 'epargne') s.savings += o.amount;
    else if (o.kind === 'fixed') s.fixed += o.amount;
    else { s.variable += o.amount; s.varByCat[o.cat] = (s.varByCat[o.cat] || 0) + o.amount; }
    s.byCat[o.cat] = (s.byCat[o.cat] || 0) + o.amount;
  }
  s.out = s.fixed + s.variable + s.savings;
  s.net = s.income - s.out;
  s.free = s.income - s.fixed - s.savings; // reste à vivre
  s.left = s.free - s.variable; // ce qu'il en reste
  return s;
}

/** Jours restants dans le mois, aujourd'hui compris (0 si le mois est fini). */
export function daysLeft(ym, now = _today()) {
  const cur = monthOf(now);
  if (ym < cur) return 0;
  if (ym > cur) return daysInMonth(ym);
  return diffDays(now, lastDay(ym)) + 1;
}

/**
 * Ce qu'on peut dépenser d'ici le prochain revenu principal sans passer sous le seuil,
 * prélèvements à venir déduits. null sans solde connu ou sans revenu régulier.
 */
export function safeToSpend(p, now = _today()) {
  if (!hasBalance(p) || p.anchors[0].date > now) return null;
  const main = p.items.filter(i => i.type === 'in' && isRunning(i, now)).sort((a, b) => monthlyCost(b, now) - monthlyCost(a, now))[0];
  const next = main && nextOccurrence(p, main, addDays(now, 1));
  if (!next || diffDays(now, next.date) > 62) return null;
  const { days } = dailyBalance(p, now, addDays(next.date, -1));
  return { amount: lowest(days).balance - (p.alertUnder || 0), until: next.date, days: days.length };
}

/* ---------- Charges ---------- */

export const currentPrice = (item, now = _today()) => myShare(item, priceAt(item, now < item.start ? item.start : now));
export const yearlyCost = (item, now) => Math.round(currentPrice(item, now) * FREQS[item.freq].per);
export const monthlyCost = (item, now) => Math.round(currentPrice(item, now) * FREQS[item.freq].per / 12);
export const isPaused = (item, now = _today()) => (item.pauses || []).some(p => p.from <= now && (!p.to || p.to > now));
export function isEnded(item, now = _today()) {
  const last = lastDate(item);
  return !!last && last < now;
}
export function lastDate(item) {
  if (item.freq === 'once') return item.start;
  const byCount = item.count ? nthDate(item, item.count - 1) : null;
  if (item.end && byCount) return item.end < byCount ? item.end : byCount;
  return item.end || byCount;
}
export const isRunning = (item, now = _today()) => item.freq !== 'once' && !isEnded(item, now) && !isPaused(item, now);

/** Déjà payé depuis le début, et reste dû pour un paiement en plusieurs fois. */
export function progress(p, item, now = _today()) {
  const only = { ...p, items: [item], debts: [], goals: [] };
  const past = item.start <= now ? occurrences(only, item.start, now) : [];
  const end = lastDate(item);
  const future = end && end > now ? occurrences(only, addDays(now, 1), addDays(end, 3)) : [];
  return { paid: sum(past, o => o.amount), times: past.length, left: end ? sum(future, o => o.amount) : null, timesLeft: end ? future.length : null };
}

/** Montant à mettre de côté chaque mois pour absorber les charges non mensuelles. */
export function provision(p, now = _today()) {
  const items = p.items.filter(i => i.type === 'out' && isRunning(i, now) && FREQS[i.freq].months > 1);
  return { items, monthly: sum(items, i => monthlyCost(i, now)) };
}

/* ---------- Épargne et dettes ---------- */

export function goalState(p, g, now = _today()) {
  const linked = p.items.filter(i => i.goal === g.id);
  const auto = sum(linked, i => progress(p, i, now).paid);
  const saved = (g.initial || 0) + sum(g.deposits || [], d => d.amount) + auto;
  const monthly = sum(linked.filter(i => isRunning(i, now)), i => monthlyCost(i, now));
  const missing = Math.max(0, g.target - saved);
  const eta = missing && monthly ? addMonths(monthOf(now), Math.ceil(missing / monthly)) : null;
  const months = g.deadline ? Math.max(1, diffMonths(monthOf(now), monthOf(g.deadline))) : null;
  return { saved, monthly, missing, eta, needed: months && missing ? Math.ceil(missing / months) : null, ratio: g.target ? Math.min(1, saved / g.target) : 0 };
}
export const debtLeft = d => Math.max(0, d.amount - sum(d.payments || [], x => x.amount));

/* ---------- Analyse ---------- */

export function series(p, fromYm, count) {
  return Array.from({ length: count }, (_, i) => monthSummary(p, addMonths(fromYm, i)));
}

/** Dépenses courantes d'un mois type : moyenne des 3 derniers mois complets, sinon les enveloppes. */
const pastMonths = (p, now) => series(p, addMonths(monthOf(now), -3), 3).filter(s => s.occ.some(o => o.kind === 'once' && o.type === 'out'));
export const usualIsAverage = (p, now = _today()) => pastMonths(p, now).length > 0;
export function usualSpending(p, now = _today()) {
  const m = pastMonths(p, now);
  if (!m.length) return sum(Object.values(p.budgets || {}));
  return Math.round(sum(m, s => sum(s.occ.filter(o => o.kind === 'once' && o.type === 'out' && o.cat !== 'epargne'), o => o.amount)) / m.length);
}

/** Répartition 50/30/20 d'un mois. */
export function needsSplit(p, s) {
  const r = { besoin: 0, envie: 0, epargne: 0 };
  for (const [c, a] of Object.entries(s.byCat)) r[catOf(p, c).need || 'envie'] += a;
  return r;
}

export function priceRises(p, now = _today()) {
  const out = [];
  for (const i of p.items) {
    if (i.type !== 'out' || !isRunning(i, now) || i.prices.length < 2) continue;
    const past = i.prices.filter(x => !x.from || x.from <= addDays(now, 31));
    const last = past.at(-1), before = past.at(-2);
    if (before && last.from && last.amount > before.amount && diffDays(last.from, now) < 365)
      out.push({ item: i, from: myShare(i, before.amount), to: myShare(i, last.amount), since: last.from, yearly: Math.round(myShare(i, last.amount - before.amount) * FREQS[i.freq].per) });
  }
  return out;
}

/**
 * Alertes, de la plus urgente à la moins urgente.
 * Chaque alerte : { level: 'bad'|'warn'|'info', icon, title, text, go }
 */
export function alerts(p, money, now = _today()) {
  const out = [];
  if (hasBalance(p)) {
    const { days } = dailyBalance(p, now, addDays(now, 45));
    const low = days.find(d => d.balance != null && d.balance < (p.alertUnder || 0));
    if (low) {
      const under = low.balance < 0;
      const cause = low.moves.filter(m => m.type === 'out').sort((a, b) => b.amount - a.amount)[0];
      out.push({ level: 'bad', icon: 'warn', title: under ? `Compte à découvert le ${fmtDay(low.date)}` : `Solde sous ton seuil le ${fmtDay(low.date)}`, text: `Il resterait ${money(low.balance)}${cause ? ` après « ${cause.name} »` : ''}.`, go: { day: low.date } });
    }
  }
  for (const i of p.items) {
    if (i.trial && i.start >= now && diffDays(now, i.start) <= 7 && !isPaused(i, now))
      out.push({ level: 'warn', icon: 'bell', title: `Essai ${i.name} bientôt payant`, text: `Premier prélèvement de ${money(currentPrice(i))} le ${fmtDay(i.start)}. Pense à résilier avant si tu n'en veux plus.`, go: { item: i.id } });
    if (i.commit && isRunning(i, now)) {
      const d = diffDays(now, i.commit);
      if (d >= 0 && d <= 60) out.push({ level: 'info', icon: 'calplus', title: `Fin d'engagement ${i.name}`, text: `Tu seras libre de partir le ${fmtFull(i.commit)}.`, go: { item: i.id } });
    }
  }
  const s = monthSummary(p, monthOf(now));
  for (const [c, limit] of Object.entries(p.budgets || {})) {
    const spent = s.varByCat[c] || 0;
    if (limit && spent > limit) out.push({ level: 'warn', icon: 'budget', title: `Enveloppe ${catOf(p, c).name} dépassée`, text: `${money(spent)} dépensés sur ${money(limit)} en ${fmtMonthName(monthOf(now))}.`, go: { tab: 'budget' } });
  }
  for (const d of p.debts || []) {
    if (!d.date || !debtLeft(d)) continue;
    const n = diffDays(now, d.date);
    if (n <= 7) out.push({ level: n < 0 ? 'bad' : 'warn', icon: 'coins', title: d.kind === 'owe' ? `${n < 0 ? 'En retard' : 'À rembourser'} : ${d.name}` : `${d.name} te doit ${money(debtLeft(d))}`, text: `${d.kind === 'owe' ? money(debtLeft(d)) + ' à rendre' : 'Échéance'} pour le ${fmtDay(d.date)}.`, go: { tab: 'budget' } });
  }
  const rank = { bad: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

/** Constats de l'écran Analyse. */
export function findings(p, money, now = _today()) {
  const out = [];
  const ym = monthOf(now);
  const run = p.items.filter(i => i.type === 'out' && isRunning(i, now) && i.cat !== 'epargne');
  const year = series(p, addMonths(ym, 1), 12);
  if (run.length) {
    const avg = sum(year, s => s.fixed) / 12;
    const peak = year.reduce((m, s) => (s.fixed > m.fixed ? s : m), year[0]);
    if (peak.fixed > avg * 1.15 && peak.fixed - avg > 2000)
      out.push({ icon: 'calplus', title: `${fmtMonth(peak.ym)} sera ton mois le plus chargé`, text: `${money(peak.fixed)} de charges, soit ${money(peak.fixed - Math.round(avg))} de plus que la moyenne.` });
  }
  const prov = provision(p, now);
  if (prov.monthly) out.push({ icon: 'epargne', title: `Mets ${money(prov.monthly)} de côté par mois`, text: `C'est ce qu'il faut pour absorber sans à-coup ${prov.items.length > 1 ? `tes ${prov.items.length} charges non mensuelles` : `« ${prov.items[0].name} »`}.` });
  for (const r of priceRises(p, now).slice(0, 3))
    out.push({ icon: 'trend', title: `${r.item.name} a augmenté`, text: `De ${money(r.from)} à ${money(r.to)} : ${money(r.yearly)} de plus par an.`, go: { item: r.item.id } });
  for (const c of ['streaming', 'musique', 'telecom', 'assurance', 'tech', 'sport']) {
    const same = run.filter(i => i.cat === c);
    if (same.length >= 3 || (same.length === 2 && ['musique', 'sport'].includes(c)))
      out.push({ icon: c, title: `${same.length} abonnements ${catOf(p, c).name.toLowerCase()}`, text: `${same.map(i => i.name).join(', ')} : ${money(sum(same, i => yearlyCost(i, now)))} par an.` });
  }
  const review = run.filter(i => i.use === 'review');
  if (review.length) out.push({ icon: 'search', title: `${money(sum(review, i => yearlyCost(i, now)))} par an à remettre en question`, text: `Tu as marqué « à revoir » : ${review.map(i => i.name).join(', ')}.` });
  return out;
}

/* ---------- Modifications ---------- */

/** Change un prix à partir d'une date sans réécrire le passé. */
export function changePrice(item, amount, from) {
  if (!from || from <= item.start) return { ...item, prices: [{ from: null, amount }] };
  const kept = item.prices.filter(x => !x.from || x.from < from);
  if (kept.at(-1)?.amount === amount) return { ...item, prices: kept };
  return { ...item, prices: [...kept, { from, amount }] };
}

/** Remet d'équerre des données importées ou d'une ancienne version. */
export function cleanProfile(raw) {
  const p = { ...newProfile(), ...raw };
  const date = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : null);
  const int = v => (Number.isFinite(+v) ? Math.round(+v) : 0);
  p.name = String(p.name || 'Moi').slice(0, 40);
  p.items = (Array.isArray(p.items) ? p.items : []).filter(i => i && i.name && date(i.start)).map(i => ({
    ...i, id: String(i.id || uid()).replace(/\|/g, ''), name: String(i.name).slice(0, 80), type: i.type === 'in' ? 'in' : 'out',
    freq: FREQS[i.freq] ? i.freq : 'monthly', cat: String(i.cat || 'autre'), end: date(i.end), count: int(i.count) || null, commit: date(i.commit),
    split: Math.max(1, int(i.split) || 1), rate: +i.rate > 0 ? +i.rate : 1,
    domain: i.domain === 'none' || /^[a-z0-9.-]{1,80}\.[a-z]{2,}$/.test(i.domain || '') ? i.domain : '',
    logo: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(i.logo || '') ? i.logo : null,
    pauses: (Array.isArray(i.pauses) ? i.pauses : []).filter(x => date(x?.from)).map(x => ({ from: x.from, to: date(x.to) })),
    prices: (Array.isArray(i.prices) && i.prices.length ? i.prices : [{ from: null, amount: i.amount }]).map(x => ({ from: date(x.from), amount: Math.abs(int(x.amount)) })),
  }));
  p.marks = Object.fromEntries(Object.entries(p.marks && typeof p.marks === 'object' ? p.marks : {}).filter(([, m]) => m && typeof m === 'object').map(([k, m]) => [k, {
    ...(m.skip ? { skip: true } : {}), ...(date(m.date) ? { date: m.date } : {}), ...(m.amount != null ? { amount: Math.abs(int(m.amount)) } : {}),
  }]));
  p.budgets = p.budgets && typeof p.budgets === 'object' && !Array.isArray(p.budgets) ? Object.fromEntries(Object.entries(p.budgets).map(([k, v]) => [k, int(v)]).filter(([, v]) => v > 0)) : {};
  const lines = a => (Array.isArray(a) ? a : []).filter(x => x && date(x.date)).map(x => ({ ...x, id: String(x.id || uid()), amount: int(x.amount) }));
  p.goals = (Array.isArray(p.goals) ? p.goals : []).filter(g => g?.name).map(g => ({ ...g, id: String(g.id || uid()), name: String(g.name), target: int(g.target), initial: int(g.initial), deadline: date(g.deadline), deposits: lines(g.deposits) }));
  p.debts = (Array.isArray(p.debts) ? p.debts : []).filter(d => d?.name).map(d => ({ ...d, id: String(d.id || uid()), name: String(d.name), kind: d.kind === 'owed' ? 'owed' : 'owe', amount: int(d.amount), date: date(d.date), note: String(d.note || ''), payments: lines(d.payments) }));
  p.cats = (Array.isArray(p.cats) ? p.cats : []).filter(c => c?.id && c?.name).map(c => ({ id: String(c.id), name: String(c.name).slice(0, 30), need: ['besoin', 'envie'].includes(c.need) ? c.need : 'envie', hue: int(c.hue) % 9, icon: String(c.icon || 'tag') }));
  p.anchors = (Array.isArray(p.anchors) ? p.anchors : []).filter(a => date(a?.date)).map(a => ({ amount: int(a.amount), date: a.date, at: int(a.at), includesToday: a.includesToday !== false })).sort((a, b) => a.date.localeCompare(b.date));
  p.alertUnder = int(p.alertUnder);
  p.weekendShift = !!p.weekendShift;
  return p;
}
