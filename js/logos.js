// Logos des marques, demandés au service d'icônes de Google avec le seul nom du site
// (jamais un montant ni un nom de prélèvement), puis gardés sur l'appareil par sw.js.
import { findBrand } from './brands.js';
import { html, raw } from './ui.js';

const URL_ = 'https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=http://';
const KEY = 'reste-logos', RETRY = 14 * 864e5;
let on = true, seen = {};
try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* stockage bloqué */ }
export const enableLogos = v => { on = v; };

export const isDomain = d => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(d || '');
/** Site de la marque d'un mouvement : choisi à la main, sinon reconnu d'après le nom. */
export const domainOf = i => (!i || i.logo || i.domain === 'none' ? null : isDomain(i.domain) ? i.domain : findBrand(i.name)?.domain || null);

export function logoImg(domain) {
  if (!on || !domain) return '';
  const s = seen[domain];
  if (typeof s === 'number' && Date.now() - s < RETRY) return ''; // pas de logo connu pour ce site
  return html`<img class="lg ${s === 'h' ? 'ok hd' : s === 'l' ? 'ok' : ''}" data-d="${domain}" src="${raw(URL_ + domain)}" alt="" decoding="async" referrerpolicy="no-referrer">`;
}
const remember = (d, v) => { if (seen[d] === v) return; seen[d] = v; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* sans importance */ } };
document.addEventListener('load', e => {
  const t = e.target;
  if (!t.classList?.contains('lg')) return;
  // Une marque inconnue renvoie un petit globe de 16 pixels : on garde alors l'icône de la catégorie.
  if (t.naturalWidth < 24) { remember(t.dataset.d, Date.now()); t.remove(); return; }
  const hd = t.naturalWidth >= 96;
  t.classList.add('ok'); t.classList.toggle('hd', hd); remember(t.dataset.d, hd ? 'h' : 'l');
}, true);
document.addEventListener('error', e => { if (e.target.classList?.contains('lg')) e.target.remove(); }, true);
