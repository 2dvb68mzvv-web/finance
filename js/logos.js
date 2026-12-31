// Logos des marques, demandés au service d'icônes de Google avec le seul nom du site
// (jamais un montant ni un nom de prélèvement), puis gardés sur l'appareil par sw.js.
import { findBrand, MOVED } from './brands.js';
import { html, raw } from './ui.js';

const URL_ = 'https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=';
// Selon les marques, le logo se trouve avec ou sans « www » : on essaie les deux.
const source = (d, n) => URL_ + (n ? 'http://' : d.split('.').length === 2 ? 'https://www.' : 'https://') + d;
const KEY = 'reste-logos2', RETRY = 14 * 864e5;
let on = true, seen = {};
try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* stockage bloqué */ }
export const enableLogos = v => { on = v; };

export const isDomain = d => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(d || '');
/** Site de la marque d'un mouvement : choisi à la main, sinon reconnu d'après le nom. */
export const domainOf = i => (!i || i.logo || i.domain === 'none' ? null : isDomain(i.domain) ? MOVED[i.domain] || i.domain : findBrand(i.name)?.domain || null);

export function logoImg(domain) {
  if (!on || !domain) return '';
  const s = seen[domain];
  if (typeof s === 'number' && Date.now() - s < RETRY) return ''; // pas de logo connu pour ce site
  const known = /^[hl][01]$/.test(s || '') ? s : '', n = known ? +known[1] : 0;
  return html`<img class="lg ${known ? (known[0] === 'h' ? 'ok hd' : 'ok') : ''}" data-d="${domain}" data-n="${n}" src="${raw(source(domain, n))}" alt="" decoding="async" loading="lazy" referrerpolicy="no-referrer">`;
}
const remember = (d, v) => { if (seen[d] === v) return; seen[d] = v; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* sans importance */ } };
document.addEventListener('load', e => {
  const t = e.target;
  if (!t.classList?.contains('lg')) return;
  const { d, n } = t.dataset;
  // Une marque inconnue renvoie un petit globe de 16 pixels : on tente l'autre adresse, puis on garde l'icône.
  if (t.naturalWidth < 24) { retry(t, true); return; }
  const hd = t.naturalWidth >= 96;
  t.classList.add('ok'); t.classList.toggle('hd', hd); remember(d, (hd ? 'h' : 'l') + n);
}, true);
document.addEventListener('error', e => { if (e.target.classList?.contains('lg')) retry(e.target, navigator.onLine); }, true);
function retry(t, sure) {
  const { src } = t;
  if (sure) globalThis.caches?.open('logos-reste2').then(c => c.delete(src)).catch(() => {}); // ne pas garder le globe
  if (t.dataset.n === '0') { t.dataset.n = '1'; t.classList.remove('ok', 'hd'); t.src = source(t.dataset.d, 1); return; }
  if (sure) remember(t.dataset.d, Date.now()); // hors connexion, on réessaiera la prochaine fois
  t.remove();
}
