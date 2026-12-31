// État de l'affichage (non enregistré) et raccourcis communs aux écrans.
import { P } from './store.js';
import { money, moneyShort } from './money.js';
import { today, monthOf } from './dates.js';
import { catOf } from './categories.js';
import { html, icon, raw } from './ui.js';
import { ICONS } from './icons.js';

export const U = { tab: 'mois', ym: monthOf(today()), day: null, type: 'out', q: '', sort: 'date', cat: '', range: 'next', col: null, catMode: 'mois', sim: new Set(), allMoves: false, usual: true };
export const eur = c => money(P().currency)(c);
export const short = c => moneyShort(P().currency)(c);
export const amt = (c, cls = '') => html`<span class="amt num ${cls}">${eur(c)}</span>`;
export const signedAmt = (o) => html`<span class="amt num ${o.type === 'in' ? 'in' : ''}">${o.type === 'in' ? '+' : '−'}${eur(o.amount)}</span>`;
export const catIcon = c => (ICONS[c.icon] ? c.icon : ICONS[c.id] ? c.id : 'tag');
export function tile(item, cls = '') {
  const c = catOf(P(), item.cat);
  return html`<span class="tile ${cls}" style="--q:var(--q${raw(c.hue || 0)})">${item.logo ? html`<img src="${item.logo}" alt="">` : icon(catIcon(c))}</span>`;
}
