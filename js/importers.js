// Lecture de relevés bancaires (CSV, OFX), saisie en rafale et reprise de Finance2.
// Tout se passe sur l'appareil : aucun relevé n'est envoyé où que ce soit.

import { iso, diffDays, monthOf, addMonths, lastDay, today as _today, daysInMonth, parts, toNum } from './dates.js';
import { parseAmount } from './money.js';
import { guessCategory } from './categories.js';
import { uid, FREQS, nthDate, sum, newProfile } from './model.js';

/* ---------- Relevé CSV / OFX ---------- */

export function decode(buffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch { return new TextDecoder('windows-1252').decode(buffer); }
}

export function parseDate(v) {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(?!\d)/);
  if (m) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}
const valid = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 1990 && y < 2100 ? iso(y, m, Math.min(d, daysInMonth(`${y}-${String(m).padStart(2, '0')}`))) : null);

function splitCsv(text, sep) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { q = true; cell = ''; }
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
}

const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Texte d'un relevé → [{ date, label, amount }] (montant négatif = dépense). */
export function parseStatement(text) {
  if (/<STMTTRN>/i.test(text)) return parseOfx(text);
  text = text.replace(/^\ufeff/, '');
  const head = text.split('\n').slice(0, 15).join('\n');
  const sep = [';', '\t', ','].map(s => [s, head.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = splitCsv(text, sep);
  let col = null, start = 0;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const h = rows[i].map(plain);
    const find = re => h.findIndex(c => re.test(c) && c.length < 45);
    const date = find(/^date( d.?)?( ?op| ?compta| ?de l)|^date$/) >= 0 ? find(/^date( d.?)?( ?op| ?compta| ?de l)|^date$/) : find(/date/);
    const amount = find(/montant|amount|^valeur$/), debit = find(/debit/), credit = find(/credit/);
    if (date < 0 || (amount < 0 && debit < 0 && credit < 0)) continue;
    const labels = h.map((c, j) => (/libell|description|label|intitul|detail|^nom|payee|beneficiaire|contrepartie|marchand|communication/.test(c) && ![date, amount, debit, credit].includes(j) ? j : -1)).filter(j => j >= 0);
    col = { date, amount: debit >= 0 || credit >= 0 ? -1 : amount, debit, credit, labels };
    start = i + 1;
    break;
  }
  if (!col) col = inferColumns(rows);
  if (!col) return [];
  const body = rows.slice(start);
  if (!col.labels.length) {
    const used = [col.date, col.amount, col.debit, col.credit];
    const width = Math.max(...body.map(r => r.length));
    const best = Array.from({ length: width }, (_, j) => [j, used.includes(j) ? -1 : sum(body.slice(0, 40), r => ((r[j] || '').match(/[a-z]/gi) || []).length)]).sort((a, b) => b[1] - a[1])[0];
    col.labels = best ? [best[0]] : [];
  }
  const out = [];
  for (const r of body) {
    const date = parseDate(r[col.date]);
    if (!date) continue;
    let amount;
    if (col.amount >= 0) amount = parseAmount(r[col.amount]);
    else {
      const d = col.debit >= 0 ? parseAmount(r[col.debit]) : null, c = col.credit >= 0 ? parseAmount(r[col.credit]) : null;
      amount = d ? -Math.abs(d) : c ? Math.abs(c) : null;
    }
    if (!amount) continue;
    const label = col.labels.map(j => r[j] || '').sort((a, b) => b.length - a.length)[0] || '';
    out.push({ date, amount, label: label.replace(/\s+/g, ' ').trim() || 'Sans libellé' });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function inferColumns(rows) {
  const sample = rows.slice(0, 30), width = Math.max(0, ...sample.map(r => r.length));
  const score = (j, fn) => sample.filter(r => fn(r[j] || '')).length / (sample.length || 1);
  let date = -1, amount = -1;
  for (let j = 0; j < width; j++) {
    if (date < 0 && score(j, v => !!parseDate(v)) > 0.6) date = j;
    else if (amount < 0 && score(j, v => parseAmount(v) != null && !parseDate(v)) > 0.6) amount = j;
  }
  return date >= 0 && amount >= 0 ? { date, amount, debit: -1, credit: -1, labels: [] } : null;
}

function parseOfx(text) {
  const tag = (b, t) => (b.match(new RegExp(`<${t}>([^<\\r\\n]*)`, 'i')) || [])[1]?.trim() || '';
  return text.split(/<STMTTRN>/i).slice(1).map(b => {
    const d = tag(b, 'DTPOSTED'), n = tag(b, 'NAME'), m = tag(b, 'MEMO');
    return { date: parseDate(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`), amount: parseAmount(tag(b, 'TRNAMT')), label: (m.length > n.length ? m : n) || 'Sans libellé' };
  }).filter(t => t.date && t.amount).sort((a, b) => a.date.localeCompare(b.date));
}

/** Nettoie un libellé bancaire : « PRLV SEPA FREE MOBILE 1234 » → « Free Mobile ». */
export function cleanLabel(label) {
  let s = ' ' + label.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ';
  s = s.replace(/\b(PRLV|PRELEVEMENT|PRELVT|PRLVT|SEPA|VIREMENT|VIRT?|INSTANTANE|INST|ACHAT|PAIEMENT|FACTURE|CARTE|CB|PSC|TPE|RECU|EMIS|EUROPEEN|PERMANENT|DE|DU|EN FAVEUR|FAVEUR|ECH|ECHEANCE|REF|MANDAT|MDT|ICS|RUM|ID|NUM|NO|EUR)\b/g, ' ')
    .replace(/\*+/g, ' ').replace(/\b[A-Z]{0,4}-?\d[\dA-Z/.\-:]*\b/g, ' ').replace(/[^A-Z&'+. ]/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.split(' ').slice(0, 4).join(' ');
  return s ? s.toLowerCase().replace(/(^|[ .'&+])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : label.slice(0, 40);
}

const PERIODS = [['weekly', 7, 1.5], ['biweekly', 14, 2], ['monthly', 30.4, 5], ['bimonthly', 61, 7], ['quarterly', 91, 10], ['semiannual', 182, 14], ['yearly', 365, 20]];
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// Catégories presque toujours payées tous les mois.
const MONTHLY = ['logement', 'energie', 'telecom', 'assurance', 'credit', 'streaming', 'musique', 'tech', 'sport', 'sante', 'salaire', 'aides', 'locatif'];
const SHORT = 62; // jours : en dessous, un paiement mensuel peut n'apparaître qu'une fois

/**
 * Repère les prélèvements et revenus qui reviennent.
 * maybe : vus une seule fois sur un relevé court, mais qui ressemblent à du mensuel
 * (prélèvement SEPA, loyer, salaire, abonnement connu). À confirmer par la personne.
 * → { recurring: [{ name, type, freq, amount, txs, cat, sure }], maybe: [idem], others: [tx] }
 */
export function detectRecurring(txs) {
  const groups = {};
  txs.forEach((t, i) => {
    const name = cleanLabel(t.label);
    const key = (t.amount < 0 ? '-' : '+') + plain(name).split(' ').slice(0, 2).join(' ');
    (groups[key] ||= { name, txs: [] }).txs.push({ ...t, i });
  });
  const recurring = [], used = new Set();
  for (const g of Object.values(groups)) {
    if (g.txs.length < 2) continue;
    // Un même créancier peut prélever plusieurs contrats : on sépare par montant si besoin.
    for (const list of splitByAmount(g.txs)) {
      if (list.length < 2) continue;
      const gaps = list.slice(1).map((t, i) => diffDays(list[i].date, t.date)).filter(n => n > 0);
      if (!gaps.length) continue;
      const mid = median(gaps);
      const hit = PERIODS.find(([, d, tol]) => Math.abs(mid - d) <= tol);
      if (!hit) continue;
      const [freq, len, tol] = hit;
      const regular = gaps.filter(n => Math.abs(n - len) <= tol * 1.4).length / gaps.length;
      const amounts = list.map(t => Math.abs(t.amount)), mean = sum(amounts) / amounts.length;
      const spread = Math.max(...amounts.map(a => Math.abs(a - mean))) / mean;
      const debit = /prlv|prel|sepa|abonn|echeance|ech\b|mensu/i.test(plain(list[0].label));
      if (regular < 0.6 || (spread > 0.35 && !debit)) continue;
      if (list.length === 2 && !debit && spread > 0.02) continue;
      if (['weekly', 'biweekly'].includes(freq) && (list.length < 4 || spread > 0.1)) continue;
      list.forEach(t => used.add(t.i));
      const type = list[0].amount < 0 ? 'out' : 'in';
      recurring.push({ id: uid(), name: g.name, type, freq, amount: amounts.at(-1), txs: list, cat: guessCategory(g.name + ' ' + list[0].label, type), sure: list.length >= 3 && regular >= 0.8 && (spread < 0.005 || (debit && spread < 0.3) || (type === 'in' && spread < 0.15)) });
    }
  }
  recurring.sort((a, b) => (a.type === b.type ? b.amount - a.amount : a.type === 'in' ? -1 : 1));
  const maybe = [];
  if (txs.length && diffDays(txs[0].date, txs.at(-1).date) <= SHORT) {
    for (const g of Object.values(groups)) {
      if (g.txs.length !== 1 || used.has(g.txs[0].i)) continue;
      const t = g.txs[0], type = t.amount < 0 ? 'out' : 'in', label = plain(t.label), cat = guessCategory(g.name + ' ' + t.label, type);
      const debit = type === 'out' && /prlv|prelev|\bprel\b|mandat|abonn|mensualit/.test(label), usual = MONTHLY.includes(cat);
      if (!debit && !usual) continue;
      // Une pharmacie payée par carte n'est pas une mutuelle.
      if (cat === 'sante' && !debit) continue;
      used.add(t.i);
      maybe.push({ id: uid(), name: g.name, type, freq: 'monthly', amount: Math.abs(t.amount), txs: [t], cat, sure: usual });
    }
    maybe.sort((a, b) => (a.type === b.type ? b.amount - a.amount : a.type === 'in' ? -1 : 1));
  }
  return { recurring, maybe, others: txs.filter((_, i) => !used.has(i)) };
}

function splitByAmount(list) {
  const perMonth = {};
  list.forEach(t => { perMonth[monthOf(t.date)] = (perMonth[monthOf(t.date)] || 0) + 1; });
  const many = Object.values(perMonth).filter(n => n > 1).length;
  if (many < Object.keys(perMonth).length / 2) return [list];
  const by = {};
  list.forEach(t => (by[t.amount] ||= []).push(t));
  const groups = Object.values(by).filter(g => g.length > 1);
  return groups.length ? groups : [list];
}

/** Série détectée → mouvement régulier, avec l'historique des changements de prix. */
export function toItem(r, now = _today()) {
  const f = FREQS[r.freq], last = r.txs.at(-1);
  const day = median(r.txs.map(t => parts(t.date)[2]));
  let start = r.txs[0].date;
  if (f.months) { const ym = monthOf(start); start = ym + '-' + String(Math.min(day, daysInMonth(ym))).padStart(2, '0'); }
  const prices = [{ from: null, amount: Math.abs(r.txs[0].amount) }];
  const changes = r.txs.slice(1).filter((t, i) => t.amount !== r.txs[i].amount).length;
  if (changes <= Math.max(2, r.txs.length / 4)) {
    for (const t of r.txs.slice(1)) { const a = Math.abs(t.amount); if (a !== prices.at(-1).amount) prices.push({ from: f.months ? monthOf(t.date) + '-01' : t.date, amount: a }); }
  } else prices[0].amount = Math.abs(last.amount);
  return { id: uid(), type: r.type, name: r.name, cat: r.cat, freq: r.freq, start, end: null, count: null, prices, split: 1, rate: 1, at: Date.now() };
}

export const toOnce = t => ({ id: uid(), type: t.amount < 0 ? 'out' : 'in', name: cleanLabel(t.label), cat: guessCategory(t.label, t.amount < 0 ? 'out' : 'in'), freq: 'once', start: t.date, end: null, count: null, prices: [{ from: null, amount: Math.abs(t.amount) }], split: 1, rate: 1, at: Date.now(), src: `${t.date}|${t.amount}|${t.label}`.slice(0, 160) });

/* ---------- Saisie en rafale ---------- */

/**
 * Une ligne par mouvement : « Forfait 12,99 9 », « Loyer 650 le 5 », « + Salaire 1900 le 28 »,
 * « Assurance auto 420 annuel le 16 ». → [{ ok, line, item?, error? }]
 */
export function parseBulk(text, now = _today()) {
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    let s = ' ' + line.replace(/^[-•*]\s*/, '').replace(/[\t;|]+/g, ' ') + ' ';
    let type = 'out', freq = 'monthly', day = null;
    if (/^\s*\+/.test(s)) { type = 'in'; s = s.replace('+', ' '); }
    const take = (re, fn) => { const m = s.match(re); if (m) { fn(m); s = s.replace(m[0], ' '); } };
    take(/\s(annuel(le)?|par an|\/ ?an|tous les ans)(?=\s)/i, () => { freq = 'yearly'; });
    take(/\s(trimestriel(le)?|par trimestre)(?=\s)/i, () => { freq = 'quarterly'; });
    take(/\s(semestriel(le)?)(?=\s)/i, () => { freq = 'semiannual'; });
    take(/\s(hebdo(madaire)?|par semaine)(?=\s)/i, () => { freq = 'weekly'; });
    take(/\s(mensuel(le)?|par mois|\/ ?mois)(?=\s)/i, () => {});
    take(/\sle (\d{1,2})(er)?(?=\s)/i, m => { day = +m[1]; });
    let amount = null;
    take(/\s(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)([.,]\d{1,2})? ?(€|euros?|eur)(?=\s)/i, m => { amount = parseAmount(m[1] + (m[2] || '')); });
    if (amount == null) take(/\s(\d+[.,]\d{1,2})(?=\s)/, m => { amount = parseAmount(m[1]); });
    if (amount == null) take(/\s(\d+)(?=\s)/, m => { amount = parseAmount(m[1]); });
    if (day == null) take(/\s(\d{1,2})(er)?(?=\s*$)/, m => { day = +m[1]; });
    const name = s.replace(/\s+/g, ' ').trim().replace(/[:,\-–=]+$/, '').trim();
    if (type === 'out' && ['salaire', 'aides'].includes(guessCategory(name, 'in'))) type = 'in';
    if (!name) return { ok: false, line, error: 'nom manquant' };
    if (!amount) return { ok: false, line, error: 'montant manquant' };
    if (day != null && (day < 1 || day > 31)) return { ok: false, line, error: 'jour invalide' };
    const ym = monthOf(now), d = day || 1;
    // Un 31 se note sur un mois long, sinon le jour d'origine serait perdu.
    let m = ym; while (daysInMonth(m) < d) m = addMonths(m, -1);
    return { ok: true, line, noDay: day == null, item: { id: uid(), type, name, cat: guessCategory(name, type), freq, start: `${m}-${String(d).padStart(2, '0')}`, end: null, count: null, prices: [{ from: null, amount }], split: 1, rate: 1, at: Date.now() } };
  });
}

/* ---------- Reprise de l'ancienne app Finance2 ---------- */

export const isFinance2 = d => !!d && Array.isArray(d.rec) && Array.isArray(d.moves) && Array.isArray(d.debts);
export function fromFinance2(d, name = 'Moi') {
  const p = newProfile(name);
  const day = (ym, n) => `${ym}-${String(Math.min(n, daysInMonth(ym))).padStart(2, '0')}`;
  for (const r of d.rec) {
    const type = r.kind === 'in' ? 'in' : 'out';
    // Garder le jour d'origine (29-31) en partant d'un mois assez long.
    let m = r.start, step = r.freq === 'yearly' ? 12 : 1, back = 0;
    while (step === 1 && daysInMonth(m) < r.day && back++ < 2) m = addMonths(m, -1);
    const item = { id: String(r.id), type, name: r.name, cat: guessCategory(r.name, type), freq: r.freq === 'yearly' ? 'yearly' : 'monthly', start: day(m, r.day), end: r.end ? lastDay(r.end) : null, count: null, prices: [{ from: null, amount: r.amount }], split: 1, rate: 1, at: 0 };
    if (m !== r.start) item.pauses = [{ from: m + '-01', to: r.start + '-01' }];
    p.items.push(item);
  }
  for (const m of d.moves) {
    if (m.debt) continue; // les remboursements sont repris avec la dette
    const type = m.kind === 'in' ? 'in' : 'out';
    p.items.push({ id: String(m.id), type, name: m.name, cat: guessCategory(m.name, type), freq: 'once', start: m.date, end: null, count: null, prices: [{ from: null, amount: m.amount }], split: 1, rate: 1, at: 0 });
  }
  for (const x of d.debts) p.debts.push({ id: String(x.id), kind: x.kind === 'in' ? 'owed' : 'owe', name: x.name, amount: x.amount, date: x.date || null, note: x.note || '', payments: (x.payments || []).map(y => ({ id: String(y.id), amount: y.amount, date: y.date, at: 0 })) });
  p.anchors = Object.entries(d.opening || {}).filter(([, v]) => v).sort((a, b) => a[0].localeCompare(b[0])).map(([m, amount]) => ({ amount, date: m + '-01', at: 0, includesToday: false }));
  return p;
}
