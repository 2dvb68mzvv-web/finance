// État de l'affichage (non enregistré) et raccourcis communs aux écrans.
import { P } from './store.js';
import { money, moneyShort } from './money.js';
import { today, monthOf } from './dates.js';
import { catOf } from './categories.js';
import { html, icon, raw } from './ui.js';
import { ICONS } from './icons.js';
import { domainOf, logoImg } from './logos.js';

export const U = { tab: 'mois', ym: monthOf(today()), day: null, type: 'out', q: '', sort: 'date', cat: '', range: 'next', col: null, catMode: 'mois', sim: new Set(), allMoves: false, usual: true, step: 0, ob: {} };
export const eur = c => money(P().currency)(c);
export const short = c => moneyShort(P().currency)(c);
export const amt = (c, cls = '') => html`<span class="amt num ${cls}">${eur(c)}</span>`;
export const signedAmt = o => html`<span class="amt num ${o.type === 'in' ? 'in' : ''}">${o.type === 'in' ? '+' : '−'}${eur(o.amount)}</span>`;
/** Grand montant : les centimes sont plus petits, comme sur un relevé d'app bancaire. */
export const big = c => { const s = eur(c), i = s.lastIndexOf(','); return i < 0 ? html`${s}` : html`${s.slice(0, i)}<span class="ct">${s.slice(i)}</span>`; };
export const catIcon = c => (ICONS[c.icon] ? c.icon : ICONS[c.id] ? c.id : 'tag');
/** Pastille d'un mouvement : photo choisie, sinon logo de la marque, sinon icône de la catégorie. */
export function tile(item, cls = '') {
  const c = catOf(P(), item.cat);
  return html`<span class="tile ${cls}" style="--q:var(--q${raw(c.hue || 0)})">${item.logo ? html`<img class="ph" src="${item.logo}" alt="">` : html`${icon(catIcon(c))}${logoImg(domainOf(item))}`}</span>`;
}
export const brandTile = (b, cls = '') => tile({ name: b.name, domain: b.domain, cat: b.cat === 'aides' ? 'autre' : b.cat }, cls);
