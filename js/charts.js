// Graphiques SVG dessinés à la largeur réelle de l'écran.
import { fmtMonthShort, parts, monthOf } from './dates.js';

const el = (w, h, s, label) => `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="${label}">${s}</svg>`;
function ticks(min, max, n = 3) {
  const span = max - min || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => span / s <= n) || mag * 10;
  const out = []; for (let v = Math.ceil(min / step) * step; v <= max + 1e-6; v += step) out.push(v);
  return out;
}

/** Ligne du mois : un palier par jour, sous zéro en rouge. */
export function monthLine(box, all, { now, sel, short }) {
  // Les jours sans solde connu restent vides.
  const skip = all.findIndex(d => d.balance != null), days = all.slice(skip);
  const W = box.clientWidth, H = 132, top = 16, bot = 20, n = all.length;
  const vals = days.map(d => d.balance);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min > 0 && min < (max - min) * 0.6) min = 0;
  if (max < 0) max = 0;
  if (max === min) { max += 100; min -= 100; }
  const x = i => ((i + skip) * W) / n, y = v => top + ((max - v) * (H - top - bot)) / (max - min);
  let path = `M${x(0)} ${y(vals[0])}`;
  vals.forEach((v, i) => { path += `V${y(v).toFixed(1)}H${x(i + 1).toFixed(1)}`; });
  const base = Math.min(H - bot, Math.max(top, y(Math.max(min, 0)))), area = path + `V${base}H${x(0)}Z`;
  const zero = min < 0 && max > 0 ? y(0) : null;
  const cut = days.findIndex(d => d.date > now), split = cut < 0 ? W : x(cut);
  const lowI = vals.indexOf(Math.min(...vals)), low = vals[lowI], flat = Math.max(...vals) === low;
  const marks = [1, 8, 15, 22, n].map(d => `<text x="${Math.min(W - 2, Math.max(2, x(d - 0.5 - skip)))}" y="${H - 3}" fill="var(--fink2)" text-anchor="${d === 1 ? 'start' : d === n ? 'end' : 'middle'}">${d}</text>`).join('');
  const clip = zero == null ? (max <= 0 ? H : 0) : null;
  const up = zero != null ? zero : clip === 0 ? H : 0;
  const lx = x(lowI + 0.5), anchor = lx < 70 ? 'start' : lx > W - 70 ? 'end' : 'middle';
  box.innerHTML = el(W, H, `
    <defs><clipPath id="up"><rect width="${W}" height="${up}"/></clipPath><clipPath id="dn"><rect y="${up}" width="${W}" height="${H - up}"/></clipPath><clipPath id="past"><rect width="${split}" height="${H}"/></clipPath><clipPath id="next"><rect x="${split}" width="${W - split}" height="${H}"/></clipPath></defs>
    ${zero != null ? `<line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="var(--fink2)" stroke-dasharray="6 4" stroke-width="1"/>` : ''}
    <g clip-path="url(#up)"><path d="${area}" fill="var(--fink)" opacity=".1"/></g><g clip-path="url(#dn)"><path d="${area}" fill="oklch(.72 .17 25)" opacity=".28"/></g>
    ${['past', 'next'].map(p => `<g clip-path="url(#${p})" ${p === 'next' && split > 0 ? 'opacity=".72"' : ''}><g clip-path="url(#up)"><path d="${path}" fill="none" stroke="var(--fink)" stroke-width="2.2" stroke-linejoin="round"/></g><g clip-path="url(#dn)"><path d="${path}" fill="none" stroke="oklch(.8 .13 25)" stroke-width="2.2" stroke-linejoin="round"/></g></g>`).join('')}
    ${split > 0 && split < W ? `<line x1="${split}" x2="${split}" y1="${top - 6}" y2="${H - bot}" stroke="var(--fink2)" stroke-width="1"/>` : ''}
    ${flat ? '' : `<circle cx="${lx}" cy="${y(low)}" r="4.5" fill="var(--act)" stroke="var(--field)" stroke-width="2"/><text class="amt" x="${Math.min(W - 2, Math.max(2, lx))}" y="${y(low) > H - bot - 16 ? y(low) - 11 : y(low) + 18}" text-anchor="${anchor}" fill="var(--fink)" paint-order="stroke" stroke="var(--field)" stroke-width="4">Plus bas ${short(low)}</text>`}
    ${marks}
    <g id="cross" style="display:none"><line y1="${top - 8}" y2="${H - bot}" stroke="var(--act)" stroke-width="2"/><circle r="6" fill="var(--act)" stroke="var(--field)" stroke-width="2"/></g>`, `Solde jour par jour, au plus bas ${short(low)} le ${lowI + 1 + skip}`);
  const move = k => {
    const c = box.querySelector('#cross'), i = k == null ? -1 : k - skip;
    if (!(i >= 0)) { c.style.display = 'none'; return; }
    c.style.display = '';
    c.querySelector('line').setAttribute('x1', x(i + 0.5)); c.querySelector('line').setAttribute('x2', x(i + 0.5));
    c.querySelector('circle').setAttribute('cx', x(i + 0.5)); c.querySelector('circle').setAttribute('cy', y(vals[i]));
  };
  if (skip) box.querySelector('svg').insertAdjacentHTML('beforeend', x(0) > 170 ? `<text x="2" y="${H / 2}" fill="var(--fink2)">Solde connu dès le ${skip + 1}</text>` : '');
  move(sel);
  return { move, at: px => Math.max(0, Math.min(n - 1, Math.floor((px / W) * n))) };
}

/** Colonnes empilées par mois, avec le revenu en repère. */
export function monthColumns(box, data, { sel, short, onPick, now }) {
  const W = box.clientWidth, H = 212, left = 46, top = 10, bot = 24, n = data.length;
  const max = Math.max(100, ...data.map(d => Math.max(d.income, d.fixed + d.variable + Math.max(0, d.savings))));
  const tk = ticks(0, max), hi = Math.max(max, tk.at(-1));
  const y = v => top + ((hi - v) * (H - top - bot)) / hi, bw = (W - left) / n, w = Math.min(24, bw * 0.62);
  const cols = data.map((d, i) => {
    const cx = left + bw * (i + 0.5); let acc = 0, s = '';
    const segs = [['--k1', d.fixed], ['--k2', d.variable], ['--k3', Math.max(0, d.savings)]].filter(a => a[1] > 0);
    segs.forEach(([k, v], j) => {
      const y1 = y(acc), y2 = y(acc + v), h = Math.max(1, y1 - y2 - (j < segs.length - 1 ? 2 : 0)), r = j === segs.length - 1 ? Math.min(4, h) : 0, x0 = cx - w / 2, t = y1 - h;
      s += `<path fill="var(${k})" d="M${x0} ${y1}V${t + r}q0 ${-r} ${r} ${-r}H${x0 + w - r}q${r} 0 ${r} ${r}V${y1}Z"/>`; acc += v;
    });
    const lab = n <= 6 || i % 2 === (n - 1) % 2 ? `<text x="${cx}" y="${H - 6}" text-anchor="middle" fill="${i === sel ? 'var(--ink)' : 'var(--ink2)'}" font-weight="${i === sel ? 650 : 450}">${fmtMonthShort(d.ym).replace('.', '')}</text>` : '';
    return `<g opacity="${sel == null || i === sel ? 1 : 0.55}">${s}${d.income ? `<line x1="${cx - w / 2 - 3}" x2="${cx + w / 2 + 3}" y1="${y(d.income)}" y2="${y(d.income)}" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>` : ''}</g>${lab}<rect data-i="${i}" x="${left + bw * i}" width="${bw}" height="${H}" fill="transparent" style="cursor:pointer"/>`;
  }).join('');
  box.innerHTML = el(W, H, tk.map(t => `<line x1="${left}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="var(--grid)"/><text class="amt" x="${left - 8}" y="${y(t) + 4}" text-anchor="end" fill="var(--ink2)">${short(t)}</text>`).join('') + cols, 'Dépenses et revenus par mois');
  box.onclick = e => { const i = e.target.dataset?.i; if (i != null) onPick(+i); };
}

/** Solde prévu sur plusieurs mois. */
export function balanceLine(box, days, { short, onRead }) {
  const W = box.clientWidth, H = 176, left = 50, top = 12, bot = 24, n = days.length;
  const vals = days.map(d => d.balance);
  let min = Math.min(0, ...vals), max = Math.max(0, ...vals); if (min === max) max = 100;
  const tk = ticks(min, max), x = i => left + (i * (W - left - 6)) / (n - 1), y = v => top + ((max - v) * (H - top - bot)) / (max - min);
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  let lab = '', last = -99;
  days.forEach((q, i) => { if (parts(q.date)[2] === 1 && x(i) - last > 44 && x(i) < W - 18) { last = x(i); lab += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" fill="var(--ink2)">${fmtMonthShort(monthOf(q.date)).replace('.', '')}</text>`; } });
  box.innerHTML = el(W, H, tk.map(t => `<line x1="${left}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? 'var(--ink2)' : 'var(--grid)'}"/><text class="amt" x="${left - 8}" y="${y(t) + 4}" text-anchor="end" fill="var(--ink2)">${short(t)}</text>`).join('') +
    `<path d="${d}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z" fill="var(--k2)" opacity=".1"/><path d="${d}" fill="none" stroke="var(--k2)" stroke-width="2" stroke-linejoin="round"/>${lab}<g id="bx" style="display:none"><line y1="${top}" y2="${H - bot}" stroke="var(--ink2)"/><circle r="5" fill="var(--k2)" stroke="var(--bg)" stroke-width="2"/></g>`, 'Solde prévu sur 12 mois');
  const read = e => {
    const r = box.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - left) / (W - left - 6)) * (n - 1)))), g = box.querySelector('#bx');
    g.style.display = ''; g.children[0].setAttribute('x1', x(i)); g.children[0].setAttribute('x2', x(i)); g.children[1].setAttribute('cx', x(i)); g.children[1].setAttribute('cy', y(vals[i]));
    onRead(days[i]);
  };
  box.onpointerdown = read; box.onpointermove = read;
}
