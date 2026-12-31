// Reconstitue les opérations d'un relevé PDF à partir de la position des mots.
// Un PDF ne contient pas de tableau : on retrouve les lignes, puis les colonnes
// Débit et Crédit, puis on contrôle le résultat avec les soldes imprimés.

import { iso, daysInMonth, today as _today, addDays } from './dates.js';
import { sum } from './model.js';
import { cleanLabel } from './importers.js';

const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MONTHS = ['janv', 'fevr', 'mars', 'avri', 'mai', 'juin', 'juil', 'aout', 'sept', 'octo', 'nove', 'dece'];
const monthNum = w => { const p = plain(w).replace(/[.,]/g, ''); return p.length < 3 ? 0 : MONTHS.findIndex(m => m.startsWith(p) || p.startsWith(m.slice(0, Math.max(3, Math.min(m.length, 4))))) + 1; };
const good = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 1999 && y < 2100 ? iso(y, m, Math.min(d, daysInMonth(`${y}-${String(m).padStart(2, '0')}`))) : null);
const year = y => (y.length === 2 ? 2000 + +y : +y);

/* ---------- Mots et lignes ---------- */

export function toLines(items) {
  const lines = [];
  for (const i of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = lines.find(k => Math.abs(k.y - i.y) < Math.max(2, 0.42 * Math.min(k.h, i.h)));
    if (l) l.items.push(i); else lines.push({ y: i.y, h: i.h, items: [i] });
  }
  for (const l of lines) {
    const words = [];
    for (const i of l.items.sort((a, b) => a.x - b.x)) {
      const unit = i.w / (i.s.length || 1);
      for (const m of i.s.matchAll(/[^\s\u00a0\u202f]+/g)) {
        const x0 = i.x + m.index * unit, x1 = x0 + m[0].length * unit, prev = words.at(-1);
        // Certains PDF coupent un mot en plusieurs morceaux collés.
        if (prev && m.index === 0 && prev.item !== i && x0 - prev.x1 < 0.12 * i.h) { prev.s += m[0]; prev.x1 = x1; prev.item = i; } else words.push({ s: m[0], x0, x1, item: i });
      }
    }
    l.words = words;
    l.text = plain(words.map(w => w.s).join(' '));
  }
  return lines.filter(l => l.words.length);
}

/* ---------- Dates ---------- */

/** Date en tête de mots[k…] → { n: mots utilisés, y, m, d } */
function dateAt(words, k) {
  const w = words[k]?.s || '';
  let m = w.match(/^(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{4}|\d{2}))?$/);
  if (m && +m[2] <= 12 && +m[1] <= 31 && +m[1] && +m[2]) return { n: 1, y: m[3] ? year(m[3]) : null, m: +m[2], d: +m[1] };
  m = w.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return { n: 1, y: +m[1], m: +m[2], d: +m[3] };
  if (/^\d{1,2}(er)?$/.test(w) && words[k + 1] && /^[a-zéû]{3,9}\.?$/i.test(words[k + 1].s)) {
    const mo = monthNum(words[k + 1].s), d = parseInt(w, 10);
    if (mo && d >= 1 && d <= 31) { const y = /^20\d{2}$/.test(words[k + 2]?.s || '') ? +words[k + 2].s : null; return { n: y ? 3 : 2, y, m: mo, d }; }
  }
  return null;
}
function datesIn(words) {
  const out = [];
  for (let k = 0; k < words.length; k++) { const d = dateAt(words, k); if (d) { out.push(d); k += d.n - 1; } }
  return out;
}

/* ---------- Montants ---------- */

const NUM = { ',': /^([-+−–])?\(?(?:€|eur)?(\d{1,3}(?:[. ]?\d{3})*),(\d{2})\)?(€|eur)?([-+−–])?$/i, '.': /^([-+−–])?\(?(?:€|eur)?(\d{1,3}(?:[, ]?\d{3})*)\.(\d{2})\)?(€|eur)?([-+−–])?$/i };
// Largeur d'un caractère : sert à reconnaître une simple espace, quelle que soit la police.
const charW = w => (w.x1 - w.x0) / w.s.length;
/** Montants d'une ligne, espaces de milliers recollés → [{ v, sign, x0, x1, from, to }] */
function amountsIn(line, dec) {
  const out = [], w = line.words;
  for (let k = 0; k < w.length; k++) {
    const m = w[k].s.match(NUM[dec]);
    if (!m || dateAt(w, k)?.y) continue;
    let digits = m[2].replace(/\D/g, ''), sign = m[1] || m[5] || (/^\(/.test(w[k].s) ? '-' : ''), from = k, to = k;
    while (!sign && from > 0 && /^[-+−–]?(€|eur)?\d{1,3}$/i.test(w[from - 1].s) && m[2].replace(/\D/g, '').length === 3 && w[from].x0 - w[from - 1].x1 < 1.3 * charW(w[k])) {
      const p = w[--from].s; digits = p.replace(/\D/g, '') + digits;
      if (/^[-+−–]/.test(p)) sign = p[0];
      if (p.replace(/\D/g, '').length < 3) break;
    }
    if (!sign && from > 0 && /^[-+−–]$/.test(w[from - 1].s) && w[from].x0 - w[from - 1].x1 < 1.5 * line.h) sign = w[--from].s;
    if (/^(€|eur)$/i.test(w[to + 1]?.s || '')) to++;
    if (!sign && /^[-+−–]$/.test(w[to + 1]?.s || '') && w[to + 1].x0 - w[to].x1 < 0.8 * line.h) sign = w[++to].s;
    out.push({ v: parseInt(digits, 10) * 100 + +m[3], sign: !sign ? 0 : sign === '+' ? 1 : -1, x0: w[from].x0, x1: w[k].x1, from, to });
    k = to;
  }
  return out;
}

/* ---------- Colonnes ---------- */

const COLS = [['out', /^(debits?|sorties?|sortant|retraits?|depenses?)\b/], ['in', /^(credits?|entrees?|entrant|versements?|recettes?)\b/], ['bal', /^(solde|balance)\b/]];
function headerOf(line) {
  if (line.words.length > 16) return null;
  const c = {};
  for (const w of line.words) for (const [k, re] of COLS) if (!c[k] && re.test(plain(w.s))) c[k] = { x0: w.x0, x1: w.x1 };
  return c.out && c.in && Math.abs(c.out.x0 - c.in.x0) > 25 ? c : null;
}
/**
 * Les montants d'une colonne sont alignés à droite : on regroupe leurs bords droits
 * et on attribue chaque groupe entier à une colonne, plus sûr que montant par montant.
 */
function learnColumns(doc, dec) {
  const groups = [];
  let cols = null;
  for (const lines of doc) for (const l of lines) {
    const h = headerOf(l);
    if (h) { cols = h; continue; }
    if (!cols) continue;
    for (const a of amountsIn(l, dec)) {
      if (!nearest(a, cols)) continue;
      let g = groups.find(q => Math.abs(q.x1 - a.x1) < 3 && sameCols(q.cols, cols));
      if (!g) groups.push((g = { x1: a.x1, cols, list: [] }));
      g.list.push(a);
    }
  }
  const sets = [];
  for (const g of groups) (sets.find(s => sameCols(s[0].cols, g.cols)) || (sets.push([]), sets.at(-1))).push(g);
  for (const set of sets) {
    const total = sum(set, g => g.list.length), order = Object.entries(set[0].cols).sort((a, b) => a[1].x0 - b[1].x0).map(c => c[0]);
    const main = set.filter(g => g.list.length >= 2 && g.list.length >= total * 0.04).sort((a, b) => a.x1 - b.x1);
    if (main.length === order.length) main.forEach((g, i) => { g.col = order[i]; });
    else for (const g of main) g.col = order.map(k => [k, sum(g.list, a => gapTo(a, g.cols[k])) / g.list.length]).sort((a, b) => a[1] - b[1])[0][0];
  }
  return (a, c) => groups.find(g => g.col && c[g.col] && Math.abs(g.x1 - a.x1) < 3 && Math.abs(g.cols[g.col].x0 - c[g.col].x0) < 4)?.col || nearest(a, c);
}
const sameCols = (a, b) => ['out', 'in', 'bal'].every(k => !a[k] === !b[k] && (!a[k] || Math.abs(a[k].x0 - b[k].x0) < 4));
const gapTo = (a, c) => Math.min(Math.abs(a.x1 - c.x1), Math.abs(a.x0 - c.x0), Math.abs((a.x0 + a.x1 - c.x0 - c.x1) / 2));
function nearest(a, cols) {
  let best = null, dist = 75;
  for (const k in cols) {
    const d = gapTo(a, cols[k]);
    if (d < dist) { dist = d; best = k; }
  }
  return best;
}

/* ---------- Relevé ---------- */

const SKIP = /^(report\b|a reporter|total\b|sous-total|totaux|montant total|solde intermediaire|suite )/;
const SOLDE = /^(?:(?:ancien|nouveau|votre|precedent|dernier) )*(?:nouveau |ancien )?solde\b(?! (?:de )?tout compte)/;
const HINT_IN = /\b(vir(ement)?s? (sepa |inst(antane)? )*(recu|de |en votre faveur)|salaire|remise|avoir|remboursement|versement|recu de|interets)/;

/**
 * pages : sortie de pdfItems().
 * → [{ title, opening, closing, txs: [{ date, amount, label }], check: 'ok'|'ko'|'none', gap }]
 */
export function parsePdf(pages, now = _today()) {
  const doc = pages.map(toLines), all = doc.flat();
  const count = re => all.reduce((n, l) => n + l.words.filter(w => re.test(w.s)).length, 0);
  const dec = count(/\d\.\d{2}(€|EUR)?$/) > count(/\d,\d{2}(€|EUR)?$/) && !count(/\d,\d{2}(€|EUR)?$/) ? '.' : ',';

  // Date de fin du relevé, pour les lignes qui n'indiquent que le jour et le mois.
  const limit = addDays(now, 40), full = [], ends = [];
  for (const l of all) for (let k = 0; k < l.words.length; k++) {
    const d = dateAt(l.words, k), v = d?.y && good(d.y, d.m, d.d);
    if (!v || v > limit) continue;
    full.push(v); if (k && /^(au|le)$/.test(plain(l.words[k - 1].s))) ends.push(v);
  }
  const ref = (ends.length ? ends : full).sort().at(-1) || now;
  const resolve = d => {
    if (d.y) return good(d.y, d.m, d.d);
    const y = +ref.slice(0, 4), v = good(y, d.m, d.d);
    return v && v > addDays(ref, 6) ? good(y - 1, d.m, d.d) : v;
  };

  const columnOf = learnColumns(doc, dec);
  const sections = [];
  let sec = null, title = '', cols = null, cur = null, last = null, totals = null;
  const start = () => { sec = { title, opening: null, closing: null, txs: [], totals: null }; cur = null; last = null; };
  const end = () => { if (sec?.txs.length) sections.push(sec); start(); };
  start();

  doc.forEach(lines => {
    cur = null;
    for (const l of lines) {
      const h = headerOf(l);
      if (h) { cols = h; cur = null; continue; }
      let k = 0; const lead = [];
      for (let d; lead.length < 2 && (d = dateAt(l.words, k)); k += d.n) lead.push(d);
      const amounts = amountsIn(l, dec), body = plain(l.words.slice(k).map(w => w.s).join(' '));

      if (SOLDE.test(body) && amounts.length) {
        cur = null;
        if (/intermediaire/.test(body)) continue;
        const a = amounts.at(-1), side = a.sign || (/debiteur/.test(body) ? -1 : /crediteur/.test(body) ? 1 : cols && columnOf(a, { out: cols.out, in: cols.in }) === 'out' ? -1 : 1);
        const d = [...lead, ...datesIn(l.words.slice(k))].at(-1), mark = { amount: side * a.v, date: d ? resolve(d) : null };
        const before = /\b(ancien|precedent|initial|ouverture|depart)\b/.test(body);
        if (before && sec.txs.length && !sec.opening) sec.opening = mark; // imprimé après les opérations
        else if (!sec.txs.length || before) { if (sec.txs.length) end(); sec.opening = mark; sec.title = title; }
        else { sec.closing = mark; end(); }
        continue;
      }
      if (SKIP.test(body)) {
        if (/^(total|totaux|montant total)/.test(body) && cols && sec.txs.length) {
          const o = amounts.find(a => columnOf(a, cols) === 'out'), i = amounts.find(a => columnOf(a, cols) === 'in');
          if (o || i) sec.totals = { out: o?.v || 0, in: i?.v || 0 };
        }
        cur = null; continue;
      }
      if (!lead.length && !amounts.length && l.words.length <= 16 && /\b(compte|livret|c\/c|cc|pel|cel|ldds?|carte)\b/.test(body) && /\d|cheque|courant|livret|depot/.test(body) && !cur) { title = l.words.map(w => w.s).join(' '); if (!sec.txs.length && !sec.opening) sec.title = title; }

      // Le montant de l'opération est celui qui tombe dans une colonne connue.
      let pick = null;
      if (cols) {
        const placed = amounts.map(a => ({ ...a, col: columnOf(a, cols) })).filter(a => a.col);
        const op = placed.filter(a => a.col !== 'bal').at(-1), bal = placed.filter(a => a.col === 'bal').at(-1);
        if (op) pick = { ...op, amount: (op.col === 'out' ? -1 : 1) * op.v, bal: bal ? (bal.sign || 1) * bal.v : null };
      } else if (amounts.length) {
        const a = amounts.length > 1 ? amounts.at(-2) : amounts[0], b = amounts.length > 1 ? amounts.at(-1) : null;
        pick = { ...a, amount: a.sign ? a.sign * a.v : null, bal: b ? (b.sign || 1) * b.v : null };
      }

      const labelWords = () => {
        let e = pick ? Math.min(pick.from, ...amounts.filter(a => a.from >= pick.from).map(a => a.from)) : l.words.length;
        // Date de valeur imprimée entre le libellé et le montant.
        for (let q = e - 1; q >= Math.max(k, e - 3); q--) { const d = dateAt(l.words, q); if (d && q + d.n === e) { e = q; break; } }
        return l.words.slice(k, e);
      };
      if (lead.length) {
        const words = labelWords();
        last = resolve(lead[0]);
        cur = { date: last, label: words.map(w => w.s).join(' '), more: [], x: words[0]?.x0 ?? l.words[0].x1, y: l.y, h: l.h, amount: null, guess: false, bal: null };
        // Une date seule sur sa ligne n'annonce pas une opération (fin de phrase, pied de page).
        if (!cur.date || (!words.length && !pick)) { cur = null; continue; }
        if (pick) commit(pick);
      } else if (cur && cur.y - l.y < 2.6 * Math.max(cur.h, l.h) && l.words[0].x0 > cur.x - 6 - (pick ? 400 : 0)) {
        // Suite de l'opération du dessus : détail, ou montant imprimé plus bas.
        if (pick && !cur.done) { const t = labelWords().map(w => w.s).join(' '); if (t) cur.more.push(t); commit(pick); }
        else if (pick && cols && /[a-z]{3}/.test(body) && l.words[0].x0 < pick.x0 - 60 && !/^(dont|frais|taux|cours|soit|montant)\b/.test(body)) fresh(l, pick, labelWords);
        else if (!pick && cur.more.length < 4) cur.more.push(l.words.map(w => w.s).join(' '));
        if (cur) cur.y = l.y;
      } else if (pick && cols && last && sec.txs.length && /[a-z]{3}/.test(body) && l.words[0].x0 < pick.x0 - 60 && /^(prlv|prel|vir|carte|cb|achat|retrait|cheque|chq|paiement|frais|cotis)/.test(body)) fresh(l, pick, labelWords);
      else if (!pick) cur = null;
    }
  });
  end();

  /** Certaines banques n'impriment la date qu'une fois pour plusieurs opérations. */
  function fresh(l, pick, labelWords) {
    const words = labelWords();
    cur = { date: last, label: words.map(w => w.s).join(' '), more: [], x: words[0].x0, y: l.y, h: l.h };
    commit(pick);
  }
  function commit(pick) {
    cur.done = true; cur.amount = pick.amount; cur.v = pick.v; cur.bal = pick.bal;
    sec.txs.push(cur);
  }
  return sections.map(finish).filter(s => s.txs.length);
}

function finish(s) {
  // Montant sans signe ni colonne : le solde courant donne le sens, sinon le libellé.
  let prev = s.opening?.amount ?? null, unsure = false;
  for (const t of s.txs) {
    if (t.amount == null) {
      if (prev != null && t.bal != null && Math.abs(t.bal - prev) === t.v) t.amount = t.bal - prev;
      else { t.amount = HINT_IN.test(plain(t.label)) ? t.v : -t.v; unsure = true; }
    }
    if (t.bal != null) prev = t.bal;
  }
  const txs = s.txs.filter(t => t.amount).map(t => {
    // Première ligne trop pauvre (« PRELEVEMENT 123 ») : le créancier est en dessous.
    const poor = !/[a-z]{3}/i.test(cleanLabel(t.label).replace(/prelev\w*|virem\w*|carte|sepa|europe\w*/gi, ''));
    const extra = t.more.map(m => m.replace(/^(de|pour|motif|chez|beneficiaire|creancier|emetteur)\s*:?\s*/i, ''));
    return { date: t.date, amount: t.amount, label: [t.label, ...(poor ? extra.slice(0, 1) : [])].join(' ').replace(/\s+/g, ' ').trim() || 'Sans libellé' };
  }).sort((a, b) => a.date.localeCompare(b.date));
  const total = sum(txs, t => t.amount);
  let check = 'none', gap = 0;
  // Un solde imprimé à chaque ligne permet de tout contrôler, dans un ordre ou dans l'autre.
  const b = s.txs, n = b.length;
  if (!(s.opening && s.closing) && n > 1 && b.every(t => t.bal != null)) {
    const down = b.every((t, i) => !i || t.bal === b[i - 1].bal + t.amount), up = b.every((t, i) => !i || b[i - 1].bal === t.bal + b[i - 1].amount);
    if (down || up) {
      const first = down ? b[0] : b[n - 1], end = down ? b[n - 1] : b[0];
      return { title: s.title.slice(0, 60), opening: { amount: first.bal - first.amount, date: null }, closing: { amount: end.bal, date: end.date }, txs, check: 'ok', gap: 0 };
    }
  }
  if (s.opening && s.closing) { gap = s.closing.amount - s.opening.amount - total; check = gap ? 'ko' : 'ok'; }
  else if (s.totals) { gap = (s.totals.in - s.totals.out) - total; check = gap ? 'ko' : 'ok'; }
  else if (unsure) check = 'unsure';
  const mark = (m, d) => (m ? { amount: m.amount, date: m.date || d } : null);
  return { title: s.title.replace(/\s+/g, ' ').slice(0, 60), opening: mark(s.opening, null), closing: mark(s.closing, txs.at(-1)?.date), txs, check, gap };
}
