// Petits outils d'affichage : gabarits échappés, feuille, message, fichiers.
import { ICONS } from './icons.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Safe(s);
const put = v => (v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : esc(v));
/** Gabarit HTML : toute valeur insérée est échappée, sauf un autre html`` ou raw(). */
export const html = (st, ...v) => new Safe(st.reduce((o, s, i) => o + s + (i < v.length ? put(v[i]) : ''), ''));

export const icon = (n, label) => raw(`<svg class="i" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${ICONS[n] || ICONS.autre}</svg>`);
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Espaces insécables avant la ponctuation double, comme en typographie française.
const typo = s => s.replace(/ ([:?!;»€%])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
export function render(el, tpl) { el.innerHTML = typo(String(tpl)); }

/* ---------- Actions déclarées dans le HTML : data-do="nom" ---------- */
const actions = {};
export const on = (name, fn) => { actions[name] = fn; };
document.addEventListener('click', e => {
  const el = e.target.closest('[data-do]');
  if (el && actions[el.dataset.do]) { if (el.tagName === 'A') e.preventDefault(); actions[el.dataset.do](el, e); }
});

/* ---------- Feuille ---------- */
const dlg = () => $('#sheet');
let submit = null, dirty = false, lastFocus = null;
export function sheet(title, body, { onSubmit, onReady } = {}) {
  const d = dlg();
  if (!d.open) lastFocus = document.activeElement;
  render(d, html`<form method="dialog" novalidate><div class="sh"><h2 id="sheet-title">${title}</h2><button type="button" class="ib" data-do="close" aria-label="Fermer">${icon('x')}</button></div><div class="sb">${body}</div></form>`);
  drag(d);
  submit = onSubmit || null; dirty = false;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  onReady?.($('form', d));
  return $('form', d);
}
/** La feuille se ferme en la tirant vers le bas, comme dans une app. */
function drag(d) {
  const h = $('.sh', d);
  let y0 = null, dy = 0;
  h.onpointerdown = e => { if (e.target.closest('button')) return; y0 = e.clientY; h.setPointerCapture(e.pointerId); d.style.transition = 'none'; d.style.animation = 'none'; };
  h.onpointermove = e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); d.style.transform = `translateY(${dy}px)`; };
  h.onpointerup = h.onpointercancel = () => {
    if (y0 == null) return;
    y0 = null; d.style.transition = 'transform .24s cubic-bezier(.2,.8,.3,1)';
    // Une saisie en cours ne se perd pas sur un petit geste.
    if (dy > (dirty ? 240 : 110)) { d.style.transform = 'translateY(100%)'; setTimeout(() => { d.close(); }, 200); } else d.style.transform = '';
    dy = 0;
  };
}
export const closeSheet = () => { const d = dlg(); if (d.open) d.close(); };
export function initSheet() {
  const d = dlg();
  d.addEventListener('submit', async e => {
    e.preventDefault();
    if (!submit) return;
    const err = $('.err', d); if (err) err.textContent = '';
    const r = await submit(e.target, e.submitter);
    if (typeof r === 'string') { if (err) { err.textContent = r; err.scrollIntoView({ block: 'nearest' }); } }
    else if (r !== false) closeSheet();
  });
  d.addEventListener('input', () => { dirty = true; const err = $('.err', d); if (err) err.textContent = ''; });
  // Toucher à côté ferme la feuille, sauf si une saisie est en cours.
  d.addEventListener('click', e => { if (e.target === d && !dirty) d.close(); });
  d.addEventListener('close', () => { d.innerHTML = ''; d.style.cssText = ''; submit = null; lastFocus?.isConnected && lastFocus.focus?.({ preventScroll: true }); });
  on('close', closeSheet);
}
export const field = (label, control, hint) => html`<label class="f"><span>${label}</span>${control}${hint ? html`<small>${hint}</small>` : ''}</label>`;
export const options = (list, value) => list.map(([v, t]) => html`<option value="${v}" ${v === value ? raw('selected') : ''}>${t}</option>`);
export const fr = (label, control, hint) => html`<label class="fr"><span>${label}${hint ? html`<small>${hint}</small>` : ''}</span>${control}</label>`;
export const check = (name, label, on, hint) => fr(label, html`<input type="checkbox" name="${name}" ${on ? raw('checked') : ''}>`, hint);

/** Demande de confirmation dans la feuille (les alertes du navigateur sont parfois bloquées). */
export const confirmSheet = (title, text, label, fn) =>
  sheet(title, html`<p class="muted" style="text-align:center;padding:4px 10px">${text}</p><p class="err" role="alert"></p><div class="foot"><button class="btn w red">${label}</button><button type="button" class="btn w" data-do="close">Annuler</button></div>`, { onSubmit: fn });

/* ---------- Message court, avec annulation ---------- */
let timer;
export function toast(text, undo) {
  const t = $('#toast');
  render(t, html`<span>${text}</span>${undo ? html`<button>Annuler</button>` : ''}`);
  if (undo) $('button', t).onclick = () => { t.innerHTML = ''; undo(); };
  clearTimeout(timer); timer = setTimeout(() => { t.innerHTML = ''; }, undo ? 7000 : 3500);
}

/* ---------- Fichiers ---------- */
export async function deliver(name, text, type) {
  const blob = new Blob([text], { type });
  try {
    const d = window.claude?.use ? await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(r, 2500, null))]) : null;
    if (d) { await d.save({ filename: name, data: blob }); return true; }
  } catch { toast('Fichier non enregistré'); return false; }
  // Sur téléphone, la feuille de partage permet d'enregistrer dans Fichiers, iCloud, Drive…
  const file = new File([blob], name, { type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
export const pickFile = (accept, fn, several) => {
  const i = document.createElement('input');
  i.type = 'file'; i.multiple = !!several; if (accept) i.accept = accept; i.style.display = 'none';
  i.onchange = () => { if (i.files[0]) fn(several ? [...i.files] : i.files[0]); i.remove(); };
  document.body.append(i); i.click();
};
