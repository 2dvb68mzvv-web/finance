// Exemple fictif, calé sur le mois en cours pour que tous les écrans soient parlants.
import { newProfile, uid } from './model.js';
import { today, monthOf, addMonths, addDays, daysInMonth } from './dates.js';

const addPrice = (item, amount, from) => { item.prices.push({ from, amount }); return item; };

export function demoProfile() {
  const now = today(), ym = monthOf(now);
  const p = newProfile('Exemple');
  const at = 1;
  const on = (m, d) => { const x = addMonths(ym, m); return `${x}-${String(Math.min(d, daysInMonth(x))).padStart(2, '0')}`; };
  const add = (name, amount, cat, freq, start, more = {}) => { const i = { id: uid(), type: 'out', name, cat, freq, start, end: null, count: null, prices: [{ from: null, amount }], split: 1, rate: 1, at, ...more }; p.items.push(i); return i; };

  add('Salaire', 198000, 'salaire', 'monthly', on(-14, 28), { type: 'in' });
  add('Prime activité', 14200, 'aides', 'monthly', on(-8, 5), { type: 'in' });
  add('Loyer', 62000, 'logement', 'monthly', on(-14, 5));
  add('Électricité', 6400, 'energie', 'monthly', on(-14, 11));
  add('Box internet', 2999, 'telecom', 'monthly', on(-14, 9), { commit: addDays(now, 38) });
  add('Forfait mobile', 1299, 'telecom', 'monthly', on(-14, 9));
  add('Assurance auto', 5840, 'assurance', 'monthly', on(-14, 16));
  add('Mutuelle', 3950, 'sante', 'monthly', on(-14, 4));
  add('Crédit voiture', 18400, 'credit', 'monthly', on(-9, 6), { count: 36 });
  addPrice(add('Séries illimitées', 1349, 'streaming', 'monthly', on(-14, 17), { split: 2 }), 1599, on(-2, 1));
  add('Foot en direct', 1999, 'streaming', 'monthly', on(-4, 17), { use: 'review' });
  add('Films et docs', 899, 'streaming', 'monthly', on(-11, 21), { use: 'review' });
  add('Musique', 1107, 'musique', 'monthly', on(-14, 12));
  add('Salle de sport', 2999, 'sport', 'monthly', on(-7, 3), { use: 'review' });
  add('Stockage photos', 299, 'tech', 'monthly', on(-14, 24));
  add('Appli de montage', 1199, 'tech', 'monthly', addDays(now, 5), { trial: true });
  add('Assurance habitation', 16800, 'assurance', 'yearly', on(-10, 14));
  add('Contrôle et entretien auto', 24000, 'transport', 'yearly', on(-9, 20));
  add('Taxe et cotisation carte', 4500, 'impots', 'yearly', on(-9, 2));

  const goal = { id: uid(), name: 'Voyage été', target: 180000, initial: 42000, deadline: on(7, 1), deposits: [] };
  p.goals.push(goal);
  add('Virement voyage', 12000, 'epargne', 'monthly', on(-3, 29), { goal: goal.id });
  p.debts.push({ id: uid(), kind: 'owed', name: 'Karim', amount: 12000, date: addDays(now, 6), note: 'Billets de concert', payments: [{ id: uid(), amount: 5000, date: addDays(now, -12), at }] });

  const names = [['Courses', 'courses', [4870, 6120, 3990, 5540]], ['Essence', 'transport', [5200, 4800]], ['Restaurant', 'resto', [2850, 3400, 1890]], ['Ciné entre amis', 'loisirs', [2300]], ['Vêtements', 'shopping', [6490]]];
  for (let m = -5; m <= 0; m++) names.forEach(([n, c, list], a) => list.forEach((v, k) => {
    const date = on(m, 2 + ((a * 5 + k * 7 + (m + 6) * 3) % 27));
    if (date <= now) add(n, Math.round(v * (1 + ((a + k + m * 3) % 5) * 0.06)), c, 'once', date);
  }));
  p.budgets = { courses: 24000, transport: 10000, resto: 7000, loisirs: 5000 };
  p.anchors = [{ amount: 93000, date: on(-1, 1), at: 2, includesToday: true }];
  return p;
}
