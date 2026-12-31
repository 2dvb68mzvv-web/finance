// Feuilles de saisie et de détail.
import { P, S, update, isLocked, setLock, unlock, wipe, replaceAll, backup, readBackup, oldFinance2 } from './store.js';
import * as M from './model.js';
import * as D from './dates.js';
import { FREQS, uid } from './model.js';
import { guessCategory, listFor, catOf } from './categories.js';
import { parseAmount, toInput, CURRENCIES, money } from './money.js';
import { decode, parseStatement, detectRecurring, toItem, toOnce, parseBulk, isFinance2, fromFinance2 } from './importers.js';
import { buildIcs } from './ics.js';
import { pdfItems } from './pdf.js';
import { parsePdf } from './statement-pdf.js';
import { BRANDS, POPULAR, searchBrands } from './brands.js';
import { domainOf, isDomain } from './logos.js';
import { html, icon, raw, $, $$, on, sheet, closeSheet, field, fr, options, check, confirmSheet, toast, deliver, pickFile, render } from './ui.js';
import { U, eur, big, amt, signedAmt, tile, brandTile, catIcon } from './state.js';
import { alertRow, isIos } from './views.js';

const blank = (type, freq, start) => ({ id: uid(), type, name: '', cat: guessCategory('', type), freq, start, end: null, count: null, prices: [{ from: null, amount: null }], split: 1, rate: 1, at: Date.now() });
const foot = (label, extra) => html`<div class="foot"><p class="err" role="alert"></p>${extra || ''}<button class="btn p w">${label}</button></div>`;
const REGULAR = ['logement', 'energie', 'telecom', 'assurance', 'credit', 'streaming', 'musique', 'tech', 'sport', 'epargne', 'salaire', 'aides', 'locatif'];
const findItem = id => P().items.find(i => i.id === id);
const euro = (name, value, ph = '0') => html`<input name="${name}" inputmode="decimal" value="${value}" placeholder="${ph}" autocomplete="off">`;
const date = (name, value) => html`<input type="date" name="${name}" value="${value || ''}">`;

/* ---------- Mouvement ---------- */

export function itemForm(item, isNew) {
  const p = P(), t = D.today(), recurring = item.freq !== 'once';
  let autoCat = isNew, autoFreq = isNew && !recurring, logo = item.logo || null, domain = item.domain || '';
  const oldPrice = item.prices[0].amount == null ? null : M.priceAt(item, t < item.start ? item.start : t);
  const more = !isNew && (item.end || item.count || item.split > 1 || item.trial || item.commit || item.note || item.use);
  const f = sheet(isNew ? 'Nouveau mouvement' : 'Modifier', html`
    <div class="seg" role="group">${[['out', 'Dépense'], ['in', 'Revenu']].map(([v, n]) => html`<button type="button" data-type="${v}" aria-pressed="${String(v === item.type)}">${n}</button>`)}</div><input type="hidden" name="type" value="${item.type}">
    <div class="center" style="margin-top:18px"><button type="button" class="pick" id="pick" aria-label="Changer le logo"></button></div>
    <input class="nm" name="name" value="${item.name}" maxlength="80" autocomplete="off" autocapitalize="sentences" placeholder="Nom" aria-label="Nom">
    <div class="am"><input name="amount" inputmode="decimal" value="${toInput(oldPrice)}" placeholder="0" autocomplete="off" aria-label="Montant" size="4"><select name="cur" aria-label="Devise">${options(Object.keys(CURRENCIES).map(k => [k, k === 'EUR' ? '€' : k]), item.cur || p.currency)}</select></div>
    <div class="sug" id="sug"></div>
    <div id="logobox" hidden></div>
    <p class="preview amt" id="preview"></p>
    <div class="fg">
      ${fr('Fréquence', html`<select name="freq">${options(Object.entries(FREQS).map(([k, x]) => [k, x.name]), item.freq)}</select>`)}
      <label class="fr"><span id="datelabel">Date</span>${date('start', item.start)}</label>
      ${fr('Catégorie', html`<select name="cat"></select>`)}
      <div id="ratebox" hidden>${fr('Taux de change', html`<input name="rate" inputmode="decimal" value="${String(item.rate || 1).replace('.', ',')}">`, 'Taux du jour, modifiable')}</div>
      ${isNew || !recurring ? '' : html`<div id="sincebox" hidden>${fr('Nouveau prix', html`<select name="since"><option value="now">Dès la prochaine échéance</option><option value="month">Dès le début du mois</option><option value="all">Depuis toujours</option></select>`)}</div>`}
    </div>
    <details class="more" ${more ? raw('open') : ''}><summary>${icon('next')}Plus d'options</summary>
      <div class="fg" style="margin-top:0" id="recopts">
        ${fr('Se termine', html`<select name="endmode">${options([['', 'Jamais'], ['date', 'À une date'], ['count', 'Après N paiements']], item.count ? 'count' : item.end ? 'date' : '')}</select>`)}<div id="endbox"></div>
        ${check('trial', 'Essai gratuit', item.trial, 'La date est celle du premier paiement')}
        ${fr("Fin d'engagement", date('commit', item.commit))}
        ${fr('Mon avis', html`<select name="use">${options([['', 'Aucun'], ['must', 'Indispensable'], ['ok', 'Utile'], ['review', 'À revoir']], item.use || '')}</select>`)}</div>
      <div class="fg">${fr('Partagé entre', html`<select name="split">${options([1, 2, 3, 4, 5, 6].map(n => [n, n === 1 ? 'Moi seul' : `${n} personnes`]), item.split || 1)}</select>`)}
      ${fr('Note', html`<input name="note" value="${item.note || ''}" maxlength="200" placeholder="N° de contrat…">`)}</div>
    </details>
    ${foot(isNew ? 'Ajouter' : 'Enregistrer', isNew ? html`<button class="btn w" value="more">Ajouter et continuer</button>` : '')}`, { onSubmit: save });

  const v = n => f.elements[n].value;
  const cats = () => render(f.elements.cat, html`${options(listFor(p, v('type')).map(c => [c.id, c.name]), item.cat)}`);
  const preview = () => ({ name: v('name'), cat: v('cat'), logo, domain });
  let shown = '';
  const drawLogo = () => { const k = [domainOf(preview()), logo, v('cat')].join(); if (k === shown) return; shown = k; render($('#pick', f), html`${tile(preview(), 'l')}<span class="pen">${icon('edit')}</span>`); };
  /** Marques proposées : les plus courantes, puis celles qui correspondent à la frappe. */
  const drawSug = () => {
    const q = v('name').trim(), l = !isNew || v('type') === 'in' ? [] : q ? searchBrands(q, 8) : POPULAR.slice(0, 14), box = $('#sug', f);
    box.hidden = !l.length || (l.length === 1 && l[0].name === q);
    render(box, html`${l.map(b => html`<button type="button" data-brand="${b.name}">${brandTile(b)}<span>${b.name}</span></button>`)}`);
  };
  const drawPanel = () => {
    const box = $('#logobox', f), q = $('#lq', box)?.value ?? '';
    const l = q ? searchBrands(q, 15) : POPULAR.slice(0, 15), site = q.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '');
    if (!$('#lq', box)) render(box, html`<div class="fg pad"><input id="lq" type="search" placeholder="Marque ou site (maif.fr)" autocomplete="off" autocapitalize="none" aria-label="Chercher un logo"><div class="grid" id="lg"></div><div class="acts two" style="margin-top:16px"><button type="button" class="btn sm" data-logo="photo">${icon('image')}Mes photos</button><button type="button" class="btn sm" data-logo="none">Sans logo</button>${logo || domain ? html`<button type="button" class="btn sm" data-logo="auto">Automatique</button>` : ''}</div></div>`);
    render($('#lg', box), html`${isDomain(site) && !l.some(b => b.domain === site) ? html`<button type="button" data-site="${site}">${tile({ name: '', cat: v('cat'), domain: site })}<span>${site}</span></button>` : ''}${l.map(b => html`<button type="button" data-site="${b.domain}">${brandTile(b)}<span>${b.name}</span></button>`)}`);
  };
  const endBox = () => { const m = v('endmode'); render($('#endbox', f), m === 'date' ? fr('Dernière date', date('end', item.end)) : m === 'count' ? fr('Nombre total', html`<input name="count" inputmode="numeric" value="${item.count || ''}" placeholder="10">`) : ''); };
  function sync() {
    const out = v('type') === 'out', once = v('freq') === 'once', amount = parseAmount(v('amount'));
    $('#recopts', f).hidden = once;
    $('#datelabel', f).textContent = once ? 'Date' : isNew ? (out ? 'Premier paiement' : 'Premier versement') : 'Depuis le';
    if ($('#sincebox', f)) $('#sincebox', f).hidden = once || amount == null || Math.abs(amount) === oldPrice;
    f.elements.cur.style.width = v('cur') === 'EUR' ? '' : '86px';
    const foreign = v('cur') !== p.currency;
    $('#ratebox', f).hidden = !foreign;
    if (foreign) $('#ratebox small', f).textContent = `1 ${v('cur')} en ${p.currency}, modifiable`;
    let text = '';
    if (amount && v('start')) {
      const d = draft(), part = foreign || d.split > 1 ? ` (${eur(M.currentPrice(d))} pour toi)` : '';
      if (once) text = part ? `Compté${part}` : '';
      else { const n = M.nextOccurrence({ ...p, marks: {} }, d); text = `${n ? `Prochain le ${D.fmtDay(n.date)}. ` : ''}${eur(M.yearlyCost(d))} par an${d.freq === 'monthly' ? '' : `, soit ${eur(M.monthlyCost(d))} par mois`}${part}.`; }
    }
    render($('#preview', f), html`${text}`);
    drawLogo();
  }
  function draft() {
    const once = v('freq') === 'once', m = v('endmode'), amount = Math.abs(parseAmount(v('amount')) || 0);
    return {
      ...item, type: v('type'), name: v('name').trim(), cat: v('cat'), freq: v('freq'), start: v('start'), prices: [{ from: null, amount }],
      end: !once && m === 'date' ? f.elements.end?.value || null : null, count: !once && m === 'count' ? parseInt(f.elements.count?.value, 10) || null : null,
      trial: !once && f.elements.trial.checked, commit: once ? null : v('commit') || null, use: once ? '' : v('use'), split: +v('split'), note: v('note').trim(), logo, domain,
      cur: v('cur'), rate: v('cur') === p.currency ? 1 : parseFloat(v('rate').replace(',', '.')) || 1,
    };
  }
  function save(_, btn) {
    const amount = parseAmount(v('amount')), d = draft();
    if (!d.name) return 'Donne un nom à ce mouvement.';
    if (!amount) return 'Indique un montant, par exemple 29,99.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.start)) return 'Choisis une date.';
    if (v('endmode') === 'date' && d.freq !== 'once' && (!d.end || d.end < d.start)) return 'La date de fin doit être après la première date.';
    if (v('endmode') === 'count' && d.freq !== 'once' && !(d.count > 0 && d.count < 1000)) return 'Indique le nombre total de paiements.';
    if (!isNew && d.freq !== 'once' && recurring) {
      // Le prix change, le passé reste : on ajoute une ligne à l'historique.
      const same = Math.abs(amount) === oldPrice, next = M.nextOccurrence({ ...p, marks: {}, weekendShift: false }, { ...d, pauses: [] });
      d.prices = same ? item.prices : M.changePrice(item, Math.abs(amount), v('since') === 'all' ? null : v('since') === 'month' ? D.firstDay(D.monthOf(t)) : next?.date || t).prices;
    }
    const undo = update(q => { const i = q.items.findIndex(x => x.id === d.id); if (i < 0) q.items.push(d); else q.items[i] = d; });
    toast(isNew ? `${d.name} ajouté` : `${d.name} modifié`, undo);
    if (btn?.value === 'more') { itemForm(blank(d.type, d.freq, d.start), true); return false; }
  }
  const setFreq = () => { if (autoFreq) f.elements.freq.value = REGULAR.includes(guessCategory(v('name'), v('type'))) ? 'monthly' : 'once'; };
  f.addEventListener('click', e => {
    const c = s => e.target.closest(s), ty = c('[data-type]'), br = c('[data-brand]'), si = c('[data-site]'), lo = c('[data-logo]');
    if (ty) { f.elements.type.value = ty.dataset.type; $$('[data-type]', f).forEach(x => x.setAttribute('aria-pressed', x === ty)); item = { ...item, cat: guessCategory(v('name'), ty.dataset.type) }; cats(); drawSug(); sync(); }
    if (br) { f.elements.name.value = br.dataset.brand; if (autoCat) f.elements.cat.value = guessCategory(br.dataset.brand); setFreq(); drawSug(); sync(); f.elements.amount.focus(); }
    if (c('#pick')) { const b = $('#logobox', f); b.hidden = !b.hidden; if (!b.hidden) { drawPanel(); $('#sug', f).hidden = true; } else drawSug(); }
    if (si) { domain = si.dataset.site; logo = null; $('#logobox', f).hidden = true; drawSug(); sync(); }
    if (lo) {
      const done = () => { const b = $('#logobox', f); b.hidden = true; b.innerHTML = ''; drawSug(); sync(); };
      if (lo.dataset.logo === 'photo') pickFile('image/*', async file => { try { logo = await thumb(file); domain = ''; done(); } catch { $('.err', f).textContent = 'Cette image ne peut pas être lue.'; } });
      else { logo = null; domain = lo.dataset.logo === 'none' ? 'none' : ''; done(); }
    }
  });
  f.addEventListener('input', e => {
    const n = e.target.name;
    if (e.target.id === 'lq') return drawPanel();
    if (n === 'cat') autoCat = false;
    if (n === 'freq') autoFreq = false;
    if (n === 'name') { if (autoCat) f.elements.cat.value = guessCategory(v('name'), v('type')); setFreq(); drawSug(); }
    if (n === 'endmode') endBox();
    if (n === 'cur') { const c = v('cur'); if (c !== p.currency) rate(c, p.currency).then(r => { if (r && v('cur') === c) { f.elements.rate.value = String(r).replace('.', ','); sync(); } }); }
    sync();
  });
  // Entrée dans le nom ou la recherche ne doit pas valider le formulaire.
  f.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'lq' || e.target.name === 'name')) { e.preventDefault(); (e.target.name === 'name' ? f.elements.amount : e.target).focus(); } });
  cats(); endBox(); drawSug(); sync();
}

async function thumb(file) {
  const img = await createImageBitmap(file), c = document.createElement('canvas'), n = 144, k = Math.min(img.width, img.height);
  c.width = c.height = n;
  c.getContext('2d').drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, n, n);
  return c.toDataURL('image/jpeg', 0.84);
}
/** Taux du jour (service gratuit, sans clé). Sans réseau, la personne le saisit. */
async function rate(from, to) {
  try { const r = await fetch(`https://open.er-api.com/v6/latest/${from}`, { signal: AbortSignal.timeout?.(5000) }); const d = await r.json(); return d.rates?.[to] ? +d.rates[to].toFixed(5) : null; } catch { return null; }
}

on('add', el => {
  const start = el.dataset.date || (U.tab === 'mois' && U.day) || D.today();
  const few = P().items.filter(i => i.freq !== 'once').length < 3;
  itemForm(blank(U.tab === 'charges' ? U.type : 'out', el.dataset.freq || (U.tab === 'charges' || few ? 'monthly' : 'once'), start), true);
});

/* ---------- Choisir des abonnements dans la liste des marques ---------- */

on('pickbrands', () => {
  const chosen = new Map();
  const f = sheet('Tes abonnements', html`<input id="bq" type="search" placeholder="Rechercher parmi ${BRANDS.length} marques" autocomplete="off" aria-label="Rechercher une marque"><div class="grid" id="bg"></div>${foot('Continuer')}`, {
    onSubmit: () => { if (!chosen.size) return 'Choisis au moins un abonnement.'; amounts([...chosen.values()]); return false; },
  });
  const draw = () => {
    const q = $('#bq', f).value.trim(), l = q ? searchBrands(q, 24) : [...chosen.values(), ...POPULAR.filter(b => !chosen.has(b.name))];
    const cell = b => html`<button type="button" data-b="${b.name}" aria-pressed="${String(chosen.has(b.name))}">${brandTile(b)}<span>${b.name}</span></button>`;
    const all = q ? '' : listFor(P(), 'out').map(c => [c, BRANDS.filter(b => b.cat === c.id && !POPULAR.includes(b))]).filter(x => x[1].length).map(([c, m]) => html`<p class="grp" style="grid-column:1/-1;margin:12px 0 -4px 4px"><span>${c.name}</span></p>${m.map(cell)}`);
    render($('#bg', f), html`${l.map(cell)}${all}${l.length ? '' : html`<p class="muted" style="grid-column:1/-1;text-align:center;padding:20px 0">Pas dans la liste. Ajoute-la avec le bouton +, tu pourras donner l'adresse de son site pour le logo.</p>`}`);
    $('.foot .p', f).textContent = chosen.size ? `Continuer avec ${chosen.size}` : 'Continuer';
  };
  f.addEventListener('input', draw);
  f.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
  f.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; const n = b.dataset.b; if (chosen.has(n)) chosen.delete(n); else chosen.set(n, BRANDS.find(x => x.name === n)); $$('[data-b]', f).forEach(x => { if (x.dataset.b === n) x.setAttribute('aria-pressed', chosen.has(n)); }); $('.foot .p', f).textContent = chosen.size ? `Continuer avec ${chosen.size}` : 'Continuer'; });
  draw();
});
function amounts(list) {
  const f = sheet('Montants et dates', html`<p class="muted" style="text-align:center">Le montant par mois et le jour du prélèvement.</p><div class="fg">${list.map((b, k) => html`<div class="fr" style="padding:8px 12px">${brandTile(b)}<b style="flex:1;font-weight:600">${b.name}</b><input class="m" name="a${k}" inputmode="decimal" placeholder="0,00 €" aria-label="Montant ${b.name}" style="flex:none;width:88px;background:var(--card2);color:var(--ink);min-height:42px;border-radius:12px;padding:0 10px"><input class="j" name="d${k}" inputmode="numeric" maxlength="2" placeholder="jour" aria-label="Jour ${b.name}" style="flex:none;width:54px;background:var(--card2);color:var(--ink);min-height:42px;border-radius:12px;padding:0 6px;text-align:center"></div>`)}</div>${foot(`Ajouter ${list.length > 1 ? `ces ${list.length} abonnements` : 'cet abonnement'}`)}`, {
    onSubmit: () => {
      const ym = D.monthOf(D.today()), add = [];
      for (const [k, b] of list.entries()) {
        const a = parseAmount(f.elements['a' + k].value), d = parseInt(f.elements['d' + k].value, 10) || 1;
        if (!(a > 0)) { f.elements['a' + k].focus(); return `Indique le montant de ${b.name}.`; }
        if (d < 1 || d > 31) return `Le jour de ${b.name} doit être entre 1 et 31.`;
        let m = ym; while (D.daysInMonth(m) < d) m = D.addMonths(m, -1);
        add.push({ ...blank('out', 'monthly', `${m}-${String(d).padStart(2, '0')}`), name: b.name, domain: b.domain, cat: guessCategory(b.name), prices: [{ from: null, amount: a }] });
      }
      toast(add.length > 1 ? `${add.length} abonnements ajoutés` : `${add[0].name} ajouté`, update(p => { p.items.push(...add); }));
    },
  });
}

/* ---------- Détail d'une charge ---------- */

const kv = (a, b) => (b ? html`<div class="kv"><span>${a}</span><b class="amt">${b}</b></div>` : '');
on('item', el => itemView(el.dataset.id));
function itemView(id) {
  const p = P(), i = findItem(id), t = D.today();
  if (!i) return;
  const g = M.progress(p, i, t), paused = M.isPaused(i, t), ended = M.isEnded(i, t), f = FREQS[i.freq], inc = i.type === 'in';
  const next = ended ? [] : M.occurrences({ ...p, items: [i], debts: [], goals: [] }, t, D.addDays(t, 1100)).slice(0, 3);
  sheet('', html`<div class="center">${tile(i, 'l')}<h2>${i.name}</h2><p class="big amt">${big(M.currentPrice(i, t))}</p><p class="muted">${f.name}${i.split > 1 ? `, ta part sur ${eur(Math.round(M.priceAt(i, t) * (i.rate || 1)))}` : ''}${paused ? ', en pause' : ended ? ', terminé' : ''}</p></div>
    <div class="quick"><button type="button" data-do="itemedit" data-id="${id}">${icon('edit')}Modifier</button>${ended ? '' : html`<button type="button" data-do="itempause" data-id="${id}">${icon(paused ? 'play' : 'pause')}${paused ? 'Reprendre' : 'Pause'}</button>${inc ? '' : html`<button type="button" data-do="itemend" data-id="${id}">${icon('okc')}Résilié</button>`}`}<button type="button" class="d" data-do="itemdel" data-id="${id}">${icon('trash')}Supprimer</button></div>
    <dl class="facts"><div><dt>Par mois</dt><dd class="amt">${eur(M.monthlyCost(i, t))}</dd></div><div><dt>Par an</dt><dd class="amt">${eur(M.yearlyCost(i, t))}</dd></div><div><dt>${inc ? 'Déjà reçu' : 'Déjà payé'}</dt><dd class="amt">${eur(g.paid)}</dd></div></dl>
    <div class="fg">${kv('Catégorie', catOf(p, i.cat).name)}${kv('Prochaines dates', next.map(o => D.fmtShort(o.date)).join(', '))}${kv(inc ? 'Reçu depuis' : 'Payé depuis', i.start <= t ? D.fmtFull(i.start) : '')}
    ${g.left != null && !ended ? kv('Reste à payer', `${eur(g.left)} en ${g.timesLeft} fois`) : ''}${kv('Dernière échéance', M.lastDate(i) ? D.fmtFull(M.lastDate(i)) : '')}
    ${kv('Fin d’engagement', i.commit ? D.fmtFull(i.commit) : '')}${kv('Montant d’origine', i.cur && i.cur !== p.currency ? `${money(i.cur)(M.priceAt(i, t))} au taux de ${String(i.rate).replace('.', ',')}` : '')}${kv('Note', i.note)}</div>
    ${i.prices.length > 1 ? html`<p class="grp"><span>Historique du prix</span></p><div class="fg" style="margin-top:0">${i.prices.map(x => kv(x.from ? `Depuis le ${D.fmtFull(x.from)}` : 'Au départ', eur(M.myShare(i, x.amount)))).reverse()}</div>` : ''}
    <p class="muted small" style="text-align:center;margin:14px 10px 0">Résilier garde l'historique. Supprimer l'efface aussi des mois passés.</p>`);
}
on('itemedit', el => itemForm(findItem(el.dataset.id), false));
on('itempause', el => {
  const t = D.today(), id = el.dataset.id, was = M.isPaused(findItem(id), t);
  const undo = update(p => { const i = p.items.find(x => x.id === id); if (was) i.pauses = i.pauses.map(x => (x.from <= t && (!x.to || x.to > t) ? { ...x, to: t } : x)).filter(x => x.from !== x.to); else i.pauses = [...(i.pauses || []), { from: t, to: null }]; });
  closeSheet(); toast(was ? 'Reprise enregistrée' : 'Mis en pause', undo);
});
on('itemend', el => {
  const t = D.today(), i = findItem(el.dataset.id), o = M.nextOccurrence({ ...P(), marks: {}, weekendShift: false }, i, t);
  sheet('Résilier', html`<div class="center">${tile(i, 'l')}<h2>${i.name}</h2><p class="muted">Tu économiseras ${eur(M.yearlyCost(i, t))} par an.</p></div><div class="fg">${fr('Dernier jour du contrat', date('end', t))}</div>${o ? html`<p class="muted small" style="margin:10px 6px 0">Prochain prélèvement prévu le ${D.fmtDay(o.date)}. Il sera compté si ta date est après.</p>` : ''}${foot('Enregistrer la résiliation')}`, {
    onSubmit: f => { const end = f.elements.end.value; if (!end) return 'Choisis une date.'; const undo = update(p => { const x = p.items.find(y => y.id === i.id); x.end = end < x.start ? x.start : end; if (end < x.start) x.pauses = [{ from: x.start, to: null }]; x.count = null; }); toast(`${i.name} résilié`, undo); },
  });
});
const remove = (id, name) => { const undo = update(p => { p.items = p.items.filter(i => i.id !== id); for (const k in p.marks) if (k.startsWith(id + '|')) delete p.marks[k]; }); closeSheet(); toast(`${name} supprimé`, undo); };
on('itemdel', el => remove(el.dataset.id, findItem(el.dataset.id).name));

/* ---------- Une échéance précise ---------- */

on('occ', el => {
  const o = M.occurrences(P(), el.dataset.date, el.dataset.date, { withSkipped: true }).find(x => x.key === el.dataset.key);
  if (!o) return;
  if (o.kind === 'debt') return debtView(o.debt.id);
  if (o.kind === 'goal') return goalView(o.goal.id);
  const head = sub => html`<div class="center">${tile(o.item, 'l')}<h2>${o.name}</h2><p class="big ${o.type === 'in' ? 'in' : ''} amt">${o.type === 'in' ? '+' : ''}${big(o.amount)}</p><p class="muted">${sub}</p></div>`;
  if (o.kind === 'once') {
    return sheet('', html`${head(`${catOf(P(), o.cat).name}, ${D.fmtFull(o.date)}`)}${o.item.note ? html`<div class="fg">${kv('Note', o.item.note)}</div>` : ''}
      <div class="quick"><button type="button" data-do="itemedit" data-id="${o.item.id}">${icon('edit')}Modifier</button><button type="button" class="d" data-do="itemdel" data-id="${o.item.id}">${icon('trash')}Supprimer</button></div>`);
  }
  const f = sheet('', html`${head(`Échéance du ${D.fmtFull(o.nominal)}`)}
    <div class="fg">${fr('Montant réel', euro('amount', toInput(o.amount)))}${fr('Date réelle', date('date', o.date))}${check('skip', o.type === 'in' ? 'Pas reçu cette fois' : 'Pas prélevé cette fois', o.skip)}</div>
    <p class="muted small" style="margin:10px 6px 0">Ces changements ne touchent que cette fois-ci.</p>
    ${foot('Enregistrer', html`<button type="button" class="btn w" data-do="item" data-id="${o.item.id}">Voir ${o.type === 'in' ? 'le revenu' : 'la charge'}</button>`)}`, {
    onSubmit: () => {
      const a = parseAmount(f.elements.amount.value), day = f.elements.date.value, skip = f.elements.skip.checked;
      if (a == null) return 'Indique un montant.';
      if (!day) return 'Choisis une date.';
      const usual = M.myShare(o.item, M.priceAt(o.item, o.nominal)), plainDate = M.occurrences({ ...P(), marks: {}, items: [o.item], debts: [], goals: [] }, o.nominal, D.addDays(o.nominal, 2)).find(x => x.key === o.key)?.date;
      const m = { ...(skip ? { skip: true } : {}), ...(Math.abs(a) !== usual ? { amount: Math.abs(a) } : {}), ...(day !== plainDate ? { date: day } : {}) };
      toast('Échéance mise à jour', update(p => { if (Object.keys(m).length) p.marks[o.key] = m; else delete p.marks[o.key]; }));
    },
  });
});

/* ---------- Alertes et installation ---------- */

on('alerts', () => {
  const a = M.alerts(P(), eur, D.today());
  sheet('Alertes', a.length ? html`${a.map(alertRow)}` : html`<div class="card empty">${icon('okc')}<p style="margin-top:8px">Rien à signaler. Découvert, essais gratuits, enveloppes et échéances s'afficheront ici.</p></div>`);
});
on('install', () => {
  const li = (i, t) => html`<li>${icon(i)}<span>${t}</span></li>`;
  if (window.__install) { window.__install.prompt(); return; }
  sheet("Installer l'app", html`${isIos() ? html`<ol class="steps" style="padding:0">${li('dots', html`Dans <b>Safari</b>, touche le bouton Partager, en bas de l'écran ou dans le menu ⋯`)}${li('addsq', html`Choisis <b>Sur l'écran d'accueil</b>, puis Ajouter`)}${li('phone', html`Ouvre <b>Reste</b> depuis sa nouvelle icône`)}</ol>` : html`<ol class="steps" style="padding:0">${li('dots', html`Ouvre le menu du navigateur`)}${li('addsq', html`Choisis <b>Installer</b> ou <b>Ajouter à l'écran d'accueil</b>`)}${li('phone', html`Ouvre <b>Reste</b> depuis sa nouvelle icône`)}</ol>`}
    <p class="muted small" style="margin:14px 6px 0">${S.started && !S.demo ? "Sur iPhone, l'app installée a son propre stockage. Fais d'abord une sauvegarde dans Réglages, puis restaure-la dans l'app." : "Fais-le avant de saisir tes données : sur iPhone, l'app installée a son propre stockage."}</p><div class="foot"><button type="button" class="btn p w" data-do="close">Compris</button></div>`);
});

/* ---------- Solde ---------- */

on('anchor', () => {
  const p = P(), t = D.today(), guess = d => { const b = M.dailyBalance(p, d, d).days[0].balance; return M.hasBalance(p) ? b : null; };
  const f = sheet('Solde du compte', html`<p class="muted" style="text-align:center">Recopie le solde affiché par ta banque. Mets un signe moins si tu es à découvert.</p>
    <div class="am" style="margin:16px 0 4px"><input name="amount" inputmode="text" value="" placeholder="${guess(t) != null ? toInput(guess(t)) : '450'}" autocomplete="off" aria-label="Solde"><span style="font-size:24px;font-weight:650;color:var(--ink2)">${p.currency === 'EUR' ? '€' : p.currency}</span></div>
    <div class="fg">${fr('Relevé le', html`<input type="date" name="date" value="${t}" max="${t}">`)}${check('inc', 'Mouvements du jour déjà passés', true)}</div><div id="gap" hidden></div>${foot('Enregistrer le solde')}`, {
    onSubmit: () => {
      const amount = parseAmount(f.elements.amount.value), day = f.elements.date.value, at = Date.now();
      if (amount == null) return 'Indique un solde, par exemple 450 ou −20.';
      if (!day) return 'Choisis une date.';
      if (day > t) return 'Le relevé ne peut pas être dans le futur.';
      const g = f.elements.gap?.checked ? gap() : 0;
      toast('Solde enregistré', update(q => {
        if (g) q.items.push({ ...blank(g < 0 ? 'out' : 'in', 'once', day), name: g < 0 ? 'Dépenses non notées' : 'Rentrées non notées', cat: g < 0 ? 'autre' : 'autre-revenu', prices: [{ from: null, amount: Math.abs(g) }], at: at - 1 });
        M.addAnchor(q, { amount, date: day, at, includesToday: f.elements.inc.checked });
      }));
    },
  });
  // Comparer avec la prévision fait ressortir ce qui n'a pas été noté.
  const gap = () => { const a = parseAmount(f.elements.amount.value), g = f.elements.date.value ? guess(f.elements.date.value) : null; return a == null || g == null ? 0 : a - g; };
  f.addEventListener('input', e => {
    if (e.target.name === 'gap') return;
    const g = gap(), box = $('#gap', f), d = f.elements.date.value;
    box.hidden = Math.abs(g) < 100;
    if (!box.hidden) render(box, html`<p class="preview amt">Reste prévoyait ${eur(guess(d))} : ${eur(Math.abs(g))} ${g < 0 ? 'de moins sur ton compte' : 'de plus sur ton compte'}.</p><div class="fg">${check('gap', g < 0 ? "Noter l'écart comme dépense" : "Noter l'écart comme revenu", false, 'Pour des statistiques justes')}</div>`);
  });
});

/* ---------- Enveloppes, objectifs, dettes ---------- */

on('env', el => {
  const p = P(), c = el.dataset.c, list = listFor(p, 'out').filter(x => x.id !== 'epargne' && (x.id === c || !p.budgets[x.id]));
  sheet(c ? catOf(p, c).name : 'Nouvelle enveloppe', html`<div class="am" style="margin:14px 0 4px"><input name="amount" inputmode="decimal" value="${toInput(p.budgets[c])}" placeholder="250" autocomplete="off" aria-label="Limite par mois"><span style="font-size:24px;font-weight:650;color:var(--ink2)">par mois</span></div>${c ? '' : html`<div class="fg">${fr('Catégorie', html`<select name="cat">${options(list.map(x => [x.id, x.name]), 'courses')}</select>`)}</div>`}${foot('Enregistrer', c ? html`<button class="btn w d" value="del">Supprimer l'enveloppe</button>` : '')}`, {
    onSubmit: (f, b) => {
      const id = c || f.elements.cat.value;
      if (b?.value === 'del') return void toast('Enveloppe supprimée', update(q => { delete q.budgets[id]; }));
      const a = parseAmount(f.elements.amount.value);
      if (!(a > 0)) return 'Indique une limite, par exemple 250.';
      toast('Enveloppe enregistrée', update(q => { q.budgets[id] = a; }));
    },
  });
});

on('goal', el => goalForm(el.dataset.id));
function goalForm(id) {
  const p = P(), g = p.goals.find(x => x.id === id), link = g && p.items.find(i => i.goal === g.id), t = D.today();
  sheet(g ? "Modifier l'objectif" : 'Nouvel objectif', html`<input class="nm" name="name" value="${g?.name}" maxlength="60" placeholder="Vacances, voiture…" aria-label="Nom">
    <div class="am"><input name="target" inputmode="decimal" value="${toInput(g?.target)}" placeholder="1 500" autocomplete="off" aria-label="Montant visé"><span style="font-size:24px;font-weight:650;color:var(--ink2)">€</span></div>
    <div class="fg">${fr('Déjà de côté', euro('initial', toInput(g?.initial || null)))}${fr('Pour le', date('deadline', g?.deadline))}</div>
    <div class="fg">${fr('Versement par mois', euro('monthly', link ? toInput(M.priceAt(link, t)) : ''))}${fr('Le', html`<input name="day" inputmode="numeric" maxlength="2" value="${link ? D.parts(link.start)[2] : ''}" placeholder="1 à 31">`)}</div><p class="muted small" style="margin:10px 6px 0">Le versement s'ajoute à tes mouvements réguliers, en épargne.</p>
    ${foot('Enregistrer', g ? html`<button class="btn w d" value="del">Supprimer l'objectif</button>` : '')}`, {
    onSubmit: (f, b) => {
      if (b?.value === 'del') return void toast('Objectif supprimé', update(q => { q.goals = q.goals.filter(x => x.id !== g.id); q.items = q.items.filter(i => i.goal !== g.id); }));
      const name = f.elements.name.value.trim(), target = parseAmount(f.elements.target.value), initial = parseAmount(f.elements.initial.value) || 0, monthly = parseAmount(f.elements.monthly.value) || 0, day = parseInt(f.elements.day.value, 10) || 1;
      if (!name) return 'Donne un nom à cet objectif.';
      if (!(target > 0)) return 'Indique le montant visé.';
      if (day < 1 || day > 31) return 'Le jour doit être entre 1 et 31.';
      const gid = g?.id || uid();
      toast('Objectif enregistré', update(q => {
        const n = { ...(g || { deposits: [] }), id: gid, name, target, initial, deadline: f.elements.deadline.value || null };
        const k = q.goals.findIndex(x => x.id === gid); if (k < 0) q.goals.push(n); else q.goals[k] = n;
        const it = q.items.find(i => i.goal === gid);
        if (!monthly) { q.items = q.items.filter(i => i.goal !== gid || M.progress(q, i, t).times).map(i => (i.goal === gid && !i.end ? { ...i, end: t } : i)); return; }
        const same = it && D.parts(it.start)[2] === day && !it.end;
        if (same) { Object.assign(it, { name: `Vers ${name}` }, M.priceAt(it, t) === monthly ? {} : { prices: M.changePrice(it, monthly, M.nextOccurrence({ ...q, marks: {} }, it, t)?.nominal).prices }); return; }
        if (it) it.end = it.start > t ? it.start : t;
        const ym = D.monthOf(t); let start = `${ym}-${String(Math.min(day, D.daysInMonth(ym))).padStart(2, '0')}`; if (start <= t) start = D.shiftMonths(`${ym}-${String(Math.min(day, D.daysInMonth(ym))).padStart(2, '0')}`, 1);
        q.items.push({ ...blank('out', 'monthly', start), name: `Vers ${name}`, cat: 'epargne', goal: gid, prices: [{ from: null, amount: monthly }] });
      }));
    },
  });
}
on('goalview', el => goalView(el.dataset.id));
function goalView(id) {
  const p = P(), g = p.goals.find(x => x.id === id), x = M.goalState(p, g);
  sheet(g.name, html`<div class="center"><p class="big amt">${big(x.saved)}</p><p class="muted amt">sur ${eur(g.target)}</p></div><div class="meter" style="--k:var(--k3);margin:14px 0"><i style="width:${raw(x.ratio * 100)}%"></i></div>
    <p class="muted" style="text-align:center">${x.missing ? (x.eta ? `Avec ${eur(x.monthly)} par mois, tu y arrives vers ${D.fmtMonth(x.eta).toLowerCase()}.` : `Il manque ${eur(x.missing)}.`) : 'Objectif atteint, bravo.'} ${x.needed ? `Pour être prêt le ${D.fmtFull(g.deadline)}, il faut ${eur(x.needed)} par mois.` : ''}</p>
    <div class="fg">${fr('Montant', euro('amount', '', '50'))}${fr('Date', date('date', D.today()))}</div>
    <p class="err" role="alert" style="margin-top:10px"></p><div class="acts two" style="margin-top:12px"><button class="btn p" value="in">Verser</button><button class="btn" value="out">Retirer</button></div>
    ${(g.deposits || []).length ? html`<p class="grp"><span>Versements manuels</span></p><div class="fg" style="margin-top:0">${[...g.deposits].sort((a, b) => b.date.localeCompare(a.date)).map(d => html`<div class="kv"><span>${D.fmtFull(d.date)}</span><b class="num amt" style="margin-left:auto">${eur(d.amount)}</b><button type="button" class="ib" data-do="depdel" data-g="${id}" data-id="${d.id}" aria-label="Supprimer ce versement">${icon('trash')}</button></div>`)}</div>` : ''}
    <button type="button" class="btn t w" style="margin-top:10px" data-do="goal" data-id="${id}">Modifier l'objectif</button>`, {
    onSubmit: (f, b) => {
      const a = parseAmount(f.elements.amount.value), day = f.elements.date.value, out = b?.value === 'out';
      if (!(a > 0)) return 'Indique un montant, par exemple 50.';
      if (!day) return 'Choisis une date.';
      if (out && a > x.saved) return `Tu n'as que ${eur(x.saved)} de côté.`;
      toast(out ? 'Retrait enregistré' : 'Versement enregistré', update(q => { q.goals.find(y => y.id === id).deposits.push({ id: uid(), amount: out ? -a : a, date: day, at: Date.now() }); }));
    },
  });
}
on('depdel', el => { const undo = update(p => { const g = p.goals.find(x => x.id === el.dataset.g); g.deposits = g.deposits.filter(d => d.id !== el.dataset.id); }); closeSheet(); toast('Versement supprimé', undo); });

on('debt', el => debtForm(el.dataset.id));
function debtForm(id) {
  const d = P().debts.find(x => x.id === id);
  sheet(d ? 'Modifier' : 'Dette ou prêt', html`<input class="nm" name="name" value="${d?.name}" maxlength="60" placeholder="Avec qui ?" aria-label="Avec qui"><div class="am"><input name="amount" inputmode="decimal" value="${toInput(d?.amount)}" placeholder="120" autocomplete="off" aria-label="Montant total"><span style="font-size:24px;font-weight:650;color:var(--ink2)">€</span></div>
    <div class="fg">${fr('Sens', html`<select name="kind" ${d?.payments.length ? raw('disabled') : ''}>${options([['owe', 'Je dois cet argent'], ['owed', 'On me le doit']], d?.kind || 'owe')}</select>`)}${fr('Date limite', date('date', d?.date))}${fr('Note', html`<input name="note" value="${d?.note}" maxlength="200" placeholder="Facultatif">`)}</div>${foot('Enregistrer', d ? html`<button class="btn w d" value="del">Supprimer avec ses remboursements</button>` : '')}`, {
    onSubmit: (f, b) => {
      if (b?.value === 'del') return void toast('Dette supprimée', update(p => { p.debts = p.debts.filter(x => x.id !== id); }));
      const name = f.elements.name.value.trim(), amount = parseAmount(f.elements.amount.value);
      if (!name) return 'Indique avec qui.';
      if (!(amount > 0)) return 'Indique le montant.';
      if (d && amount < M.sum(d.payments, x => x.amount)) return 'Ce montant est plus petit que ce qui a déjà été remboursé.';
      toast('Enregistré', update(p => { const n = { ...(d || { id: uid(), payments: [] }), name, amount, kind: d?.payments.length ? d.kind : f.elements.kind.value, date: f.elements.date.value || null, note: f.elements.note.value.trim() }; const k = p.debts.findIndex(x => x.id === n.id); if (k < 0) p.debts.push(n); else p.debts[k] = n; }));
    },
  });
}
on('debtview', el => debtView(el.dataset.id));
function debtView(id) {
  const d = P().debts.find(x => x.id === id), left = M.debtLeft(d), owe = d.kind === 'owe';
  sheet(owe ? `À rendre à ${d.name}` : `${d.name} te doit`, html`<div class="center"><p class="big amt">${big(left)}</p><p class="muted amt">reste sur ${eur(d.amount)}${d.date ? `, pour le ${D.fmtFull(d.date)}` : ''}</p>${d.note ? html`<p>${d.note}</p>` : ''}</div>
    ${left ? html`<div class="fg">${fr('Remboursement', euro('amount', toInput(left)))}${fr('Date', date('date', D.today()))}</div><p class="err" role="alert" style="margin-top:10px"></p><button class="btn p w" style="margin-top:12px">${owe ? "J'ai remboursé" : "On m'a remboursé"}</button><p class="muted small" style="text-align:center;margin-top:8px">Le montant est ${owe ? 'retiré de' : 'ajouté à'} ton solde à cette date.</p>` : ''}
    ${d.payments.length ? html`<p class="grp"><span>Remboursements</span></p><div class="fg" style="margin-top:0">${[...d.payments].sort((a, b) => b.date.localeCompare(a.date)).map(x => html`<div class="kv"><span>${D.fmtFull(x.date)}</span><b class="num amt" style="margin-left:auto">${eur(x.amount)}</b><button type="button" class="ib" data-do="paydel" data-d="${id}" data-id="${x.id}" aria-label="Supprimer ce remboursement">${icon('trash')}</button></div>`)}</div>` : ''}
    <button type="button" class="btn t w" style="margin-top:10px" data-do="debt" data-id="${id}">Modifier</button>`, {
    onSubmit: f => {
      if (!left) return;
      const a = parseAmount(f.elements.amount.value), day = f.elements.date.value;
      if (!(a > 0) || a > left) return `Indique un montant entre 0 et ${eur(left)}.`;
      if (!day) return 'Choisis une date.';
      toast('Remboursement enregistré', update(p => { p.debts.find(x => x.id === id).payments.push({ id: uid(), amount: a, date: day, at: Date.now() }); }));
    },
  });
}
on('paydel', el => { const undo = update(p => { const d = p.debts.find(x => x.id === el.dataset.d); d.payments = d.payments.filter(x => x.id !== el.dataset.id); }); closeSheet(); toast('Remboursement supprimé', undo); });

/* ---------- Saisie rapide ---------- */

on('bulk', () => {
  const f = sheet('Saisie rapide', html`<p class="muted">Une ligne par prélèvement : nom, montant, jour. Ajoute « annuel » ou « trimestriel » si besoin, et « + » devant un revenu.</p>
    <label class="f"><span class="sr">Tes prélèvements</span><textarea name="text" autocomplete="off" autocapitalize="sentences" placeholder="Loyer 650 5&#10;Netflix 13,49 9&#10;Assurance auto 420 annuel le 16&#10;+ Salaire 1900 28"></textarea></label>
    <div class="fg" id="lines" aria-live="polite" hidden></div>${foot('Ajouter')}`, {
    onSubmit: () => {
      const ok = parseBulk(f.elements.text.value).filter(l => l.ok).map(l => l.item);
      if (!ok.length) return 'Aucune ligne complète. Exemple : Loyer 650 5';
      toast(`${ok.length} mouvement${ok.length > 1 ? 's ajoutés' : ' ajouté'}`, update(p => { p.items.push(...ok); }));
    },
  });
  f.elements.text.addEventListener('input', () => {
    const l = parseBulk(f.elements.text.value), n = l.filter(x => x.ok).length;
    $('#lines', f).hidden = !l.length;
    render($('#lines', f), html`<ul class="rows">${l.map(x => (x.ok ? html`<li><div class="row">${tile(x.item)}<span class="t"><b>${x.item.name}</b><span>${catOf(P(), x.item.cat).name}, ${FREQS[x.item.freq].short.toLowerCase()}${x.noDay ? ', jour non précisé : le 1er' : ` le ${D.parts(x.item.start)[2]}`}</span></span><span class="a">${signedAmt({ type: x.item.type, amount: x.item.prices[0].amount })}</span></div></li>` : html`<li><p class="muted pad">« ${x.line} » : ${x.error}</p></li>`))}</ul>`);
    $('.foot .p', f).textContent = n ? `Ajouter ${n} mouvement${n > 1 ? 's' : ''}` : 'Ajouter';
  });
});

/* ---------- Relevé bancaire ---------- */

on('statement', () => sheet('Lire un relevé', html`<div class="center" style="padding-top:6px"><span class="sq" style="width:72px;height:72px;border-radius:22px;background:linear-gradient(150deg,var(--g1),var(--g2));margin-bottom:12px"><svg class="i" viewBox="0 0 24 24" style="width:36px;height:36px" aria-hidden="true"><path d="M20 10V8a2.4 2.4 0 0 0-.706-1.704l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h4.35"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M16 14a2 2 0 0 0-2 2"/><path d="M16 22a2 2 0 0 1-2-2"/><path d="M20 14a2 2 0 0 1 2 2"/><path d="M20 22a2 2 0 0 0 2-2"/></svg></span><h2>Choisis le PDF de ta banque</h2><p class="muted">Reste repère ce qui revient et te propose de l'ajouter. Tu peux prendre plusieurs mois d'un coup.</p></div>
  <div class="note1" style="margin-top:18px">${icon('shield')}<span><b>Lu sur ton téléphone</b><span>Tes fichiers ne sont envoyés nulle part. Formats acceptés : PDF, CSV et OFX.</span></span></div><p class="muted small" id="reading" role="status" style="text-align:center;margin-top:12px;min-height:20px"></p><div class="foot"><p class="err" role="alert"></p><button type="button" class="btn p w" data-do="pickstatement">Choisir les fichiers</button></div>`));

const isPdf = b => String.fromCharCode(...new Uint8Array(b, 0, Math.min(1024, b.byteLength))).includes('%PDF-');
/** Lit un fichier → comptes trouvés : [{ title, opening, closing, txs, check, gap }] */
async function readStatement(file, password) {
  const buf = await file.arrayBuffer();
  if (!isPdf(buf)) { const txs = parseStatement(decode(buf)); return txs.length ? [{ title: '', opening: null, closing: null, txs, check: 'none', gap: 0 }] : []; }
  const pages = await pdfItems(buf, password);
  if (!pages.some(p => p.length)) throw new Error('scan');
  return parsePdf(pages);
}
on('pickstatement', () => pickFile('', async files => {
  const err = m => { const e = $('#sheet .err'); if (e) e.textContent = m; const r = $('#reading'); if (r) r.textContent = ''; const b = $('#sheet [data-do=pickstatement]'); if (b) b.disabled = false; };
  const btn = $('#sheet [data-do=pickstatement]'); if (btn) btn.disabled = true;
  const found = [];
  for (const [k, file] of files.entries()) {
    const r = $('#reading'); if (!r) return; // feuille fermée entre-temps
    r.textContent = files.length > 1 ? `Lecture du fichier ${k + 1} sur ${files.length}…` : 'Lecture du relevé…';
    const who = files.length > 1 ? `« ${file.name} »` : 'Ce fichier';
    try {
      const s = await readStatement(file);
      if (!s.length) return err(`${who} ne contient aucune opération reconnue. Essaie le relevé de compte mensuel, ou la saisie rapide.`);
      found.push(...s);
    } catch (e) {
      if (e?.message === 'scan') return err(`${who} est une image scannée : il n'y a pas de texte à lire. Télécharge le relevé d'origine depuis le site de ta banque.`);
      if (e?.name === 'PasswordException') return askPdfPassword(file, files.length > 1);
      return err(`${who} n'a pas pu être lu. S'il s'ouvre bien ailleurs, essaie de le télécharger à nouveau.`);
    }
  }
  chooseAccount(found);
}, true));
function askPdfPassword(file, several) {
  sheet('PDF protégé', html`<p class="muted" style="text-align:center">« ${file.name} » demande un mot de passe.${several ? ' Il sera lu seul : tu pourras importer les autres ensuite.' : ''}</p>${field('Mot de passe du PDF', html`<input name="pass" type="password" autocomplete="off">`)}${foot('Ouvrir')}`, {
    onSubmit: async f => { let s; try { s = await readStatement(file, f.elements.pass.value); } catch { return 'Mot de passe incorrect.'; } if (!s.length) return 'Aucune opération reconnue dans ce fichier.'; chooseAccount(s); return false; },
  });
}
/** Un relevé peut réunir plusieurs comptes ; plusieurs fichiers peuvent suivre le même compte. */
function chooseAccount(found) {
  const by = new Map();
  for (const s of found) { const k = s.title.toLowerCase().replace(/\b(du|au|le)\b.*$/, '').replace(/[^a-z0-9]/g, ''); by.set(k, [...(by.get(k) || []), s]); }
  const accounts = [...by.values()].map(joinSections).sort((a, b) => b.txs.length - a.txs.length);
  if (accounts.length === 1) return statementReview(accounts[0]);
  sheet('Quel compte importer ?', html`<p class="muted" style="text-align:center">Ce relevé réunit ${accounts.length} comptes. Choisis celui que tu suis dans ce profil.</p><div class="fg"><ul class="rows">${accounts.map((a, k) => html`<li><button type="button" class="row" data-account="${k}"><span class="sq" style="width:44px;height:44px;border-radius:12px;background:var(--card2);color:var(--ink2)">${icon('credit')}</span><span class="t"><b>${a.title || 'Compte sans nom'}</b><span>${a.txs.length} opération${a.txs.length > 1 ? 's' : ''}</span></span>${a.closing ? html`<span class="a">${amt(a.closing.amount)}</span>` : ''}</button></li>`)}</ul></div>`)
    .addEventListener('click', e => { const b = e.target.closest('[data-account]'); if (b) statementReview(accounts[+b.dataset.account]); });
}
function joinSections(list) {
  const l = [...list].sort((a, b) => a.txs[0].date.localeCompare(b.txs[0].date)), txs = [], seen = new Map();
  // Deux relevés qui se chevauchent : une opération déjà lue dans l'autre fichier n'est pas reprise.
  l.forEach((s, f) => {
    const mine = {};
    s.txs.forEach(t => { const k = `${t.date}|${t.amount}|${t.label}`; mine[k] = (mine[k] || 0) + 1; if (mine[k] > (seen.get(k) || 0)) txs.push(t); });
    Object.entries(mine).forEach(([k, n]) => seen.set(k, Math.max(n, seen.get(k) || 0)));
  });
  txs.sort((a, b) => a.date.localeCompare(b.date));
  const bad = l.filter(s => s.check === 'ko');
  return { title: l[0].title, txs, opening: l[0].opening, closing: l.at(-1).closing, check: bad.length ? 'ko' : l.every(s => s.check === 'ok') ? 'ok' : l.some(s => s.check === 'unsure') ? 'unsure' : 'none', gap: M.sum(bad, s => s.gap) };
}

function statementReview({ txs, check: state, gap, opening, closing }) {
  const p = P(), t = D.today(), known = new Set(p.items.map(i => i.src).filter(Boolean));
  const { recurring, maybe, others } = detectRecurring(txs);
  // Déjà suivie : même nom, ou même montant au même moment dans la même catégorie, ou un salaire proche.
  const dup = x => p.items.some(i => i.freq !== 'once' && i.type === x.type && (i.name.toLowerCase() === x.name.toLowerCase() || (i.cat === x.cat && x.txs && (() => {
    const a = M.priceAt(i, t), day = Math.abs(D.parts(i.start)[2] - D.parts(x.txs.at(-1).date)[2]);
    return x.cat === 'salaire' ? Math.abs(a - x.amount) <= x.amount * 0.2 : a === x.amount && (day <= 4 || day >= 26);
  })())));
  // Ce qui correspond à une charge déjà suivie n'est pas proposé une seconde fois en ponctuel.
  const fresh = others.map(toOnce).filter(i => !known.has(i.src) && !dup(i));
  const items = [...recurring, ...maybe].map(r => ({ r, item: toItem(r), dup: dup(r) })), seen = recurring.length;
  // Le solde imprimé en bas du relevé sert de point de départ, sauf si un solde plus récent est connu.
  const bal = closing?.date && closing.date <= t && !(M.lastAnchor(p)?.date >= closing.date) ? closing : null;
  const line = ({ r, item, dup }, k) => html`<li><label class="row" style="cursor:pointer"><input type="checkbox" class="tick" name="r${k}" ${r.sure && !dup ? raw('checked') : ''}>${tile(item)}<span class="t"><b>${item.name}</b><span>${dup ? 'Déjà dans tes charges' : r.txs.length > 1 ? `${FREQS[item.freq].short}, vu ${r.txs.length} fois` : `Le ${D.parts(item.start)[2]} du mois, ${catOf(p, item.cat).name.toLowerCase()}`}</span></span><span class="a">${signedAmt({ type: item.type, amount: r.amount })}</span></label></li>`;
  const note = (k, i, b, s) => html`<div class="note1 ${k}" style="margin-top:12px">${icon(i)}<span><b>${b}</b><span class="amt">${s}</span></span></div>`;
  const f = sheet(`${txs.length} opérations lues`, html`<p class="muted" style="text-align:center">Du ${D.fmtFull(txs[0].date)} au ${D.fmtFull(txs.at(-1).date)}</p>
    ${state === 'ok' ? note('good', 'okc', 'Lecture vérifiée', 'Les opérations correspondent aux soldes du relevé.') : state === 'ko' ? note('warn', 'warn', 'Lecture à contrôler', `Il y a ${eur(Math.abs(gap))} d'écart avec les soldes du relevé. Une ligne a pu être mal lue : compare avant d'ajouter.`) : state === 'unsure' ? note('warn', 'warn', 'Sens à contrôler', 'Ce relevé ne distingue pas clairement les dépenses des revenus. Vérifie les signes + et −.') : ''}
    ${seen ? html`<p class="grp"><span>Ce qui revient régulièrement</span></p><div class="fg" style="margin-top:0"><ul class="rows">${items.slice(0, seen).map(line)}</ul></div>` : ''}
    ${maybe.length ? html`<p class="grp"><span>Sans doute tous les mois</span></p><div class="fg" style="margin-top:0"><ul class="rows">${items.slice(seen).map((x, k) => line(x, seen + k))}</ul></div><p class="muted small" style="margin:8px 6px 0">Vu une seule fois, car ton relevé est court. Laisse coché ce qui revient chaque mois.</p>` : ''}
    ${items.length ? '' : html`<div class="card empty" style="margin-top:14px">Rien de régulier repéré. Un relevé sur 3 mois ou plus donne de meilleurs résultats.</div>`}
    <div class="fg"><div id="rest">${check('others', html`<span id="restn"></span>`, false, 'Comme dépenses et revenus ponctuels')}</div>
    ${bal ? check('bal', 'Reprendre le solde du relevé', state === 'ok', html`<span class="amt">${eur(bal.amount)}</span> au ${D.fmtFull(bal.date)}`) : ''}</div>${foot('Ajouter la sélection')}`, {
    onSubmit: () => {
      const add = items.filter((_, k) => f.elements['r' + k].checked).map(x => x.item);
      if (f.elements.others.checked) add.push(...rest());
      const useBal = bal && f.elements.bal.checked;
      if (!add.length && !useBal) return 'Coche au moins une ligne.';
      toast(add.length ? `${add.length} mouvement${add.length > 1 ? 's ajoutés' : ' ajouté'}` : 'Solde enregistré', update(q => {
        q.items.push(...add);
        if (!useBal) return;
        const at = Date.now() + 1; // après les opérations ajoutées, déjà comprises dans ce solde
        if (f.elements.others?.checked && opening?.date && !q.anchors.some(a => a.date <= opening.date)) M.addAnchor(q, { amount: opening.amount, date: opening.date, at, includesToday: true });
        M.addAnchor(q, { amount: bal.amount, date: bal.date, at, includesToday: true });
      }));
    },
  });
  // Les lignes décochées rejoignent les opérations ponctuelles : le compte suit les cases.
  function rest() { return [...fresh, ...items.filter((x, k) => !x.dup && !f.elements['r' + k].checked).flatMap(x => x.r.txs.map(toOnce)).filter(i => !known.has(i.src))]; }
  const count = () => { const n = rest().length; $('#rest', f).hidden = !n; $('#rest', f).parentNode.hidden = !n && !bal; $('#restn', f).textContent = n > 1 ? `Ajouter aussi les ${n} autres opérations` : "Ajouter aussi l'autre opération"; };
  f.addEventListener('input', count); count();
}

/* ---------- Rappels, sauvegarde, export ---------- */

on('ics', () => sheet('Rappels avant prélèvement', html`<p class="muted" style="text-align:center">Reste crée un fichier à ouvrir avec le calendrier de ton téléphone. Chaque prélèvement y devient un évènement répété, avec une alerte à 9 h.</p><div class="fg">${fr('Me prévenir', html`<select name="n">${options([['0', 'Le jour même'], ['1', 'La veille'], ['2', '2 jours avant'], ['3', '3 jours avant'], ['7', '1 semaine avant']], '1')}</select>`)}${check('inc', 'Ajouter aussi les revenus', false)}</div><p class="muted small" style="margin-top:10px">Range-les dans un calendrier à part : tu pourras le supprimer d'un geste et importer une version à jour si tes charges changent.</p>${foot('Créer le fichier')}`, {
  onSubmit: async f => { const { text, count } = buildIcs(P(), eur, { daysBefore: +f.elements.n.value, incomes: f.elements.inc.checked }); if (!count) return 'Ajoute d’abord au moins une charge.'; if (await deliver('prelevements.ics', text, 'text/calendar')) toast(`${count} rappel${count > 1 ? 's' : ''} dans le fichier`); },
}));
on('export', () => sheet('Sauvegarder mes données', html`<p class="muted" style="text-align:center">Un seul fichier avec tous tes profils. Range-le dans Fichiers, iCloud ou Drive pour changer de téléphone ou réparer une erreur.</p>${field('Mot de passe (facultatif)', html`<input name="pass" type="password" autocomplete="new-password">`, 'Il chiffre le fichier. Sans lui, impossible de le rouvrir : note-le.')}${foot('Créer la sauvegarde')}`, {
  onSubmit: async f => { const ok = await deliver(`reste-sauvegarde-${D.today()}.json`, await backup(f.elements.pass.value), 'application/json'); if (ok) { update((_, s) => { s.lastExport = D.today(); }); toast('Sauvegarde créée'); } },
}));
on('csv', async () => {
  const p = P(), t = D.today(), q = s => `"${String(s).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"`;
  const rows = M.occurrences(p, D.addMonths(D.monthOf(t), -12) + '-01', D.lastDay(D.addMonths(D.monthOf(t), 11)));
  const text = '\ufeff' + ['Date;Nom;Catégorie;Type;Montant', ...rows.map(o => [o.date.split('-').reverse().join('/'), q(o.name), q(catOf(p, o.cat).name), o.kind === 'fixed' ? 'Régulier' : 'Ponctuel', (M.signed(o) / 100).toFixed(2).replace('.', ',')].join(';'))].join('\r\n');
  if (await deliver(`reste-${t}.csv`, text, 'text/csv')) toast('Export créé');
});
on('restore', () => pickFile('.json,application/json', async file => {
  let d; try { d = JSON.parse(await file.text()); } catch { return toast("Ce fichier n'est pas une sauvegarde lisible"); }
  if (isFinance2(d)) return importOld(d);
  if (d.app !== 'reste') return toast("Ce fichier n'est pas une sauvegarde de cette app");
  const apply = data => { const n = (data.profiles || []).length, before = JSON.stringify(S), had = S.started; replaceAll(data); toast(`Sauvegarde restaurée (${n} profil${n > 1 ? 's' : ''})`, had ? () => replaceAll(JSON.parse(before)) : null); };
  if (!d.box) { closeSheet(); return apply(await readBackup(d)); }
  sheet('Sauvegarde protégée', html`${field('Mot de passe', html`<input name="pass" type="password">`)}${foot('Restaurer')}`, { onSubmit: async f => { try { apply(await readBackup(d, f.elements.pass.value)); } catch { return 'Mot de passe incorrect.'; } } });
}));
on('oldfinance', () => importOld(oldFinance2()));
function importOld(d) {
  const p = M.cleanProfile(fromFinance2(d, S.started ? 'Finance2' : 'Moi'));
  if (!S.started) replaceAll({ ...S, profiles: [p], active: p.id });
  else update((_, s) => { s.profiles.push(p); s.active = p.id; });
  toast(`Finance2 repris : ${p.items.length} mouvements, ${p.debts.length} dette${p.debts.length > 1 ? 's' : ''}`);
}

/* ---------- Profils, catégories, code, effacement ---------- */

on('profile', el => { update((_, s) => { s.active = el.dataset.id; }); U.cat = ''; U.sim.clear(); });
on('profedit', el => {
  const x = S.profiles.find(p => p.id === el.dataset.id);
  sheet(x ? 'Modifier le profil' : 'Nouveau profil', html`<input class="nm" name="name" value="${x?.name}" maxlength="40" placeholder="Couple, activité…" aria-label="Nom du profil"><p class="muted small" style="text-align:center">Un profil par budget. Rien n'est mélangé.</p>${foot('Enregistrer', x && S.profiles.length > 1 ? html`<button class="btn w d" value="del">Supprimer ce profil et ses données</button>` : '')}`, {
    onSubmit: (f, b) => {
      if (b?.value === 'del') return void toast(`Profil ${x.name} supprimé`, update((_, s) => { s.profiles = s.profiles.filter(p => p.id !== x.id); if (s.active === x.id) s.active = s.profiles[0].id; }));
      const name = f.elements.name.value.trim(); if (!name) return 'Donne un nom au profil.';
      toast('Profil enregistré', update((q, s) => { if (x) s.profiles.find(p => p.id === x.id).name = name; else { const n = { ...M.newProfile(name), currency: q.currency }; s.profiles.push(n); s.active = n.id; } }));
    },
  });
});
const CAT_ICONS = ['tag', 'pet', 'baby', 'book', 'coffee', 'wrench', 'star', 'users', 'sport', 'voyage', 'dons', 'energie', 'credit', 'loisirs'];
on('cats', () => sheet('Mes catégories', html`${P().cats.length ? html`<div class="fg">${P().cats.map(c => html`<div class="kv">${icon(catIcon(c))}<b style="flex:1;text-align:left">${c.name}</b><button type="button" class="ib" data-do="catdel" data-id="${c.id}" aria-label="Supprimer ${c.name}">${icon('trash')}</button></div>`)}</div>` : ''}
  ${field('Nouvelle catégorie', html`<input name="name" maxlength="30" placeholder="Animaux, travaux…">`)}<div class="fg">${fr('C’est plutôt', html`<select name="need">${options([['besoin', 'Un besoin'], ['envie', 'Une envie']], 'envie')}</select>`)}</div>
  <div class="f"><span>Icône</span><div class="chips" >${CAT_ICONS.map((k, n) => html`<label class="chip" style="cursor:pointer"><input type="radio" name="icon" value="${k}" ${n ? '' : raw('checked')} style="width:16px;min-height:16px;height:16px;appearance:auto;-webkit-appearance:auto;accent-color:var(--act);padding:0">${icon(k)}<span class="sr">${k}</span></label>`)}</div></div>${foot('Ajouter la catégorie')}`, {
  onSubmit: f => { const name = f.elements.name.value.trim(); if (!name) return 'Donne un nom à la catégorie.'; toast('Catégorie ajoutée', update(p => { p.cats.push({ id: 'x' + uid(), name, need: f.elements.need.value, icon: f.elements.icon.value, hue: 1 + (p.cats.length % 8) }); })); },
}));
on('catdel', el => { const undo = update(p => { p.cats = p.cats.filter(c => c.id !== el.dataset.id); p.items.forEach(i => { if (i.cat === el.dataset.id) i.cat = 'autre'; }); delete p.budgets[el.dataset.id]; }); closeSheet(); toast('Catégorie supprimée', undo); });
on('catview', el => {
  const p = P(), c = catOf(p, el.dataset.c), occ = M.monthSummary(p, U.ym).occ.filter(o => o.cat === el.dataset.c && o.type === 'out');
  sheet(c.name, html`<p class="muted" style="text-align:center">${D.fmtMonth(U.ym)} : ${amt(M.sum(occ, o => o.amount))}</p><div class="fg"><ul class="rows">${occ.map(o => html`<li><button type="button" class="row" data-do="occ" data-key="${o.key}" data-date="${o.date}">${tile(o.item || { cat: o.cat })}<span class="t"><b>${o.name}</b><span>${D.fmtWeek(o.date)}</span></span><span class="a">${signedAmt(o)}</span></button></li>`)}</ul></div>${occ.length ? '' : html`<p class="muted" style="margin-top:10px">Rien ce mois-ci. La moyenne vient d'autres mois.</p>`}`);
});
on('lock', () => sheet(isLocked() ? 'Changer le code' : 'Protéger par un code', html`<p class="muted">Tes données sont chiffrées avec ce code. Si tu l'oublies, elles sont perdues : fais d'abord une sauvegarde.</p>${isLocked() ? field('Code actuel', html`<input name="old" type="password" autocomplete="current-password">`) : ''}${field('Nouveau code', html`<input name="a" type="password" autocomplete="new-password">`, '4 caractères au minimum. Des lettres en plus des chiffres le rendent bien plus solide.')}${field('Confirme le code', html`<input name="b" type="password" autocomplete="new-password">`)}${foot(isLocked() ? 'Changer le code' : 'Activer le code', isLocked() ? html`<button class="btn w d" value="off">Retirer le code</button>` : '')}`, {
  onSubmit: async (f, b) => {
    if (isLocked() && !(await unlock(f.elements.old.value))) return 'Code actuel incorrect.';
    if (b?.value === 'off') { await setLock(null); update(() => {}); return void toast('Code retiré'); }
    if (f.elements.a.value.length < 4) return 'Le code doit avoir au moins 4 caractères.';
    if (f.elements.a.value !== f.elements.b.value) return 'Les deux codes sont différents.';
    await setLock(f.elements.a.value); update(() => {}); toast('Code activé');
  },
}));
on('wipe', () => confirmSheet('Effacer toutes les données ?', `Tous les profils, charges et réglages de cet appareil seront supprimés. C'est définitif${S.lastExport ? '' : ', et tu n’as encore aucune sauvegarde'}.`, 'Tout effacer', () => { wipe(); location.hash = '#mois'; }));
on('forgot', () => confirmSheet('Code oublié', "Sans le code, les données chiffrées ne peuvent pas être relues. Tu peux tout effacer et repartir d'une sauvegarde.", 'Effacer et recommencer', () => { wipe(); }));
