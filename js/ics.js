// Rappels : un fichier calendrier (.ics) que l'iPhone ou Android sait lire.
// Chaque prélèvement devient un évènement répété avec une alerte la veille (ou avant).

import { parts, addDays, today as _today } from './dates.js';
import { FREQS, nextOccurrence, isRunning, lastDate, priceAt, myShare } from './model.js';

const esc = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const compact = d => d.replace(/-/g, '');
/** Lignes de 75 octets maximum, comme l'exige le format. */
function fold(line) {
  const enc = new TextEncoder(); let out = '', n = 0;
  for (const c of line) { const l = enc.encode(c).length; if (n + l > 73) { out += '\r\n '; n = 1; } out += c; n += l; }
  return out;
}

export function rrule(item) {
  const f = FREQS[item.freq], day = parts(item.start)[2];
  let r;
  if (item.freq === 'daily') r = 'FREQ=DAILY';
  else if (f.days) r = `FREQ=WEEKLY;INTERVAL=${f.days / 7}`;
  else if (f.months) {
    r = `FREQ=MONTHLY;INTERVAL=${f.months}`;
    if (day > 28) r += `;BYMONTHDAY=${Array.from({ length: day - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`;
  } else return null;
  const last = lastDate(item);
  return last ? `${r};UNTIL=${compact(last)}` : r;
}

export function buildIcs(p, money, { daysBefore = 1, incomes = false, now = _today() } = {}) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Reste//Budget du mois//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Prélèvements'];
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  let count = 0;
  for (const i of p.items) {
    if ((i.type === 'in' && !incomes) || !(isRunning(i, now) || (i.freq === 'once' && i.start >= now))) continue;
    const next = nextOccurrence({ ...p, weekendShift: false, marks: {} }, i, now);
    if (!next) continue;
    const amount = money(myShare(i, priceAt(i, next.nominal)));
    const rule = rrule(i);
    count++;
    L.push('BEGIN:VEVENT', `UID:${i.id}@reste`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(next.nominal)}`, `DTEND;VALUE=DATE:${compact(addDays(next.nominal, 1))}`,
      `SUMMARY:${esc(`${i.type === 'in' ? 'Reçu' : 'Prélèvement'} ${i.name} : ${amount}`)}`, 'TRANSP:TRANSPARENT');
    if (rule) L.push('RRULE:' + rule);
    // Évènement « journée entière » : l'alerte est calée à 9 h, N jours avant.
    L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${i.name} : ${amount}`)}`, `TRIGGER:${daysBefore ? `-PT${daysBefore * 24 - 9}H` : 'PT9H'}`, 'END:VALARM', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return { text: L.map(fold).join('\r\n') + '\r\n', count };
}
