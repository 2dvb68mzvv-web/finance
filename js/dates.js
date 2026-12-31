// Dates « calendrier » : une date est toujours une chaîne AAAA-MM-JJ, sans heure
// ni fuseau. Un prélèvement du 7 reste donc le 7, que l'on soit à Paris ou à Dubaï.

const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');

export const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export const parts = s => s.split('-').map(Number);

/** Date locale du téléphone. */
export function today() {
  const d = new Date();
  return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export const toNum = s => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / DAY; };
export const fromNum = n => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (s, n) => fromNum(toNum(s) + n);
export const diffDays = (a, b) => toNum(b) - toNum(a);

export const daysInMonth = ym => { const [y, m] = parts(ym); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const monthOf = s => s.slice(0, 7);
export const firstDay = ym => ym + '-01';
export const lastDay = ym => ym + '-' + pad(daysInMonth(ym));

export function addMonths(ym, n) {
  const [y, m] = parts(ym);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}
export const diffMonths = (a, b) => {
  const [y1, m1] = parts(a), [y2, m2] = parts(b);
  return (y2 - y1) * 12 + (m2 - m1);
};
/** Même jour n mois plus tard, ramené au dernier jour si le mois est plus court. */
export function shiftMonths(date, n) {
  const ym = addMonths(monthOf(date), n);
  return ym + '-' + pad(Math.min(parts(date)[2], daysInMonth(ym)));
}

/** 0 = lundi … 6 = dimanche */
export const weekday = s => (new Date(toNum(s) * DAY).getUTCDay() + 6) % 7;

const f = o => {
  const i = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...o });
  return s => i.format(new Date(toNum(s.length === 7 ? s + '-01' : s) * DAY));
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const _month = f({ month: 'long', year: 'numeric' });
const _monthOnly = f({ month: 'long' });
export const fmtMonth = s => cap(_month(s));
export const fmtMonthName = s => _monthOnly(s);
export const fmtMonthShort = f({ month: 'short' });
export const fmtDay = f({ day: 'numeric', month: 'long' });
export const fmtShort = f({ day: 'numeric', month: 'short' });
export const fmtFull = f({ day: 'numeric', month: 'long', year: 'numeric' });
export const fmtWeek = f({ weekday: 'short', day: 'numeric', month: 'short' });
export const fmtLong = f({ weekday: 'long', day: 'numeric', month: 'long' });

export function relative(date, ref = today()) {
  const n = diffDays(ref, date);
  if (n === 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  if (n === -1) return 'hier';
  if (n > 1 && n < 32) return `dans ${n} jours`;
  if (n < -1 && n > -32) return `il y a ${-n} jours`;
  return 'le ' + fmtShort(date);
}
