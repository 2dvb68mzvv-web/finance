// Montants : centimes entiers en interne, saisie libre à la française.

const cache = {};
/** money('EUR')(1234) → « 12,34 € » */
export function money(currency = 'EUR') {
  const f = cache[currency] ||= (() => {
    try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }); }
    catch { return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  })();
  return c => f.format((c || 0) / 100).replace(/^-/, '−');
}
/** Version courte sans centimes, pour les axes et les gros titres secondaires. */
export function moneyShort(currency = 'EUR') {
  const f = cache['s' + currency] ||= (() => {
    try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }); }
    catch { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }); }
  })();
  return c => f.format(Math.round((c || 0) / 100) || 0).replace(/^-/, '−');
}

/** « 1 234,56 € », « 1.234,56 », « -12.5 » → centimes. null si illisible. */
export function parseAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  let s = String(v ?? '').replace(/[\s\u00a0\u202f€$£']/g, '').replace(/[−–]/g, '-').replace(/[A-Za-z]+$/, '');
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = s.replace(',', '.');
  if (!/^[+-]?\d*\.?\d*$/.test(s) || !/\d/.test(s)) return null;
  const n = Math.round(parseFloat(s) * 100);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}
/** Centimes → valeur de champ (« 12,5 » → « 12,50 »). */
export const toInput = c => (c == null ? '' : (c / 100).toFixed(2).replace('.', ',').replace(/,00$/, ''));

export const CURRENCIES = { EUR: 'Euro', AED: 'Dirham des EAU', USD: 'Dollar US', GBP: 'Livre sterling', CHF: 'Franc suisse', CAD: 'Dollar canadien', MAD: 'Dirham marocain', DZD: 'Dinar algérien', TND: 'Dinar tunisien', XOF: 'Franc CFA (Ouest)', XAF: 'Franc CFA (Centre)', TRY: 'Livre turque', SAR: 'Riyal saoudien', QAR: 'Riyal qatari', OMR: 'Rial omanais', JPY: 'Yen', CNY: 'Yuan', INR: 'Roupie indienne', THB: 'Baht', BRL: 'Réal' };
