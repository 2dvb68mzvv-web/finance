import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as D from '../js/dates.js';

const item = (o = {}) => ({ id: o.id || 'a', type: 'out', name: 'Test', cat: 'autre', freq: 'monthly', start: '2026-01-15', end: null, count: null, prices: [{ from: null, amount: 1000 }], split: 1, rate: 1, at: 0, ...o });
const profile = (items, o = {}) => ({ ...M.newProfile(), items, ...o });
const dates = (i, a, b, o) => M.occurrences(profile([i], o), a, b).map(x => x.date);

test('un prélèvement du 31 tombe le dernier jour des mois courts, sans dériver', () => {
  assert.deepEqual(dates(item({ start: '2026-01-31' }), '2026-01-01', '2026-05-31'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
});
test('29 février annuel', () => {
  assert.deepEqual(dates(item({ start: '2024-02-29', freq: 'yearly' }), '2025-01-01', '2028-12-31'), ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
});
test('fréquences : trimestre, semaine, quinzaine, jour, ponctuel', () => {
  assert.deepEqual(dates(item({ freq: 'quarterly' }), '2026-02-01', '2026-12-31'), ['2026-04-15', '2026-07-15', '2026-10-15']);
  assert.deepEqual(dates(item({ freq: 'weekly', start: '2026-12-01' }), '2026-12-10', '2027-01-05'), ['2026-12-15', '2026-12-22', '2026-12-29', '2027-01-05']);
  assert.deepEqual(dates(item({ freq: 'biweekly', start: '2026-12-01' }), '2026-12-01', '2026-12-31'), ['2026-12-01', '2026-12-15', '2026-12-29']);
  assert.equal(dates(item({ freq: 'daily', start: '2026-12-20' }), '2026-12-01', '2026-12-31').length, 12);
  assert.deepEqual(dates(item({ freq: 'once' }), '2026-01-01', '2026-12-31'), ['2026-01-15']);
});
test('fin par date, fin par nombre, pause', () => {
  assert.equal(dates(item({ end: '2026-03-15' }), '2026-01-01', '2026-12-31').length, 3);
  assert.deepEqual(dates(item({ count: 4 }), '2026-01-01', '2026-12-31').at(-1), '2026-04-15');
  assert.deepEqual(dates(item({ pauses: [{ from: '2026-02-01', to: '2026-04-01' }] }), '2026-01-01', '2026-05-31'), ['2026-01-15', '2026-04-15', '2026-05-15']);
});
test('une hausse de prix ne réécrit pas le passé', () => {
  const i = M.changePrice(item(), 1200, '2026-04-01');
  const o = M.occurrences(profile([i]), '2026-03-01', '2026-04-30').map(x => x.amount);
  assert.deepEqual(o, [1000, 1200]);
  assert.deepEqual(M.changePrice(i, 900, null).prices, [{ from: null, amount: 900 }]);
});
test('part partagée et devise', () => {
  assert.equal(M.occurrences(profile([item({ split: 2, rate: 0.25 })]), '2026-01-01', '2026-01-31')[0].amount, 125);
});
test('échéance modifiée, sautée ou déplacée dans un autre mois', () => {
  const p = profile([item()], { marks: { 'a|2026-02-15': { amount: 555 }, 'a|2026-03-15': { skip: true }, 'a|2026-04-15': { date: '2026-05-02' } } });
  assert.equal(M.monthSummary(p, '2026-02').fixed, 555);
  assert.equal(M.monthSummary(p, '2026-03').fixed, 0);
  assert.equal(M.monthSummary(p, '2026-04').fixed, 0);
  assert.equal(M.monthSummary(p, '2026-05').fixed, 2000);
});
test('report du week-end au lundi, y compris au changement de mois', () => {
  // 31 janvier 2026 est un samedi
  assert.deepEqual(dates(item({ start: '2026-01-31', count: 1 }), '2026-02-01', '2026-02-28', { weekendShift: true }), ['2026-02-02']);
  assert.deepEqual(dates(item({ start: '2026-01-31', count: 1 }), '2026-01-01', '2026-01-31', { weekendShift: true }), []);
});
test('résumé du mois : reste à vivre et reste à dépenser', () => {
  const p = profile([
    item({ id: 's', type: 'in', cat: 'salaire', prices: [{ from: null, amount: 200000 }] }),
    item({ id: 'l', cat: 'logement', prices: [{ from: null, amount: 70000 }] }),
    item({ id: 'e', cat: 'epargne', prices: [{ from: null, amount: 10000 }] }),
    item({ id: 'r', cat: 'resto', freq: 'once', prices: [{ from: null, amount: 3000 }] }),
  ]);
  const s = M.monthSummary(p, '2026-01');
  assert.deepEqual([s.income, s.fixed, s.savings, s.variable, s.free, s.left, s.net], [200000, 70000, 10000, 3000, 120000, 117000, 117000]);
});
const bal = (p, d) => M.dailyBalance(p, d, d).days[0].balance;
test('solde : inconnu avant le premier relevé, exact ensuite', () => {
  const p = profile([item({ start: '2026-01-10' }), item({ id: 'b', type: 'in', start: '2026-01-20', prices: [{ from: null, amount: 5000 }] })], { anchors: [{ amount: 100000, date: '2026-01-10', at: 10, includesToday: true }] });
  assert.equal(M.openingBalance(p, '2026-01-09'), null);
  assert.equal(bal(p, '2026-01-09'), null);
  assert.equal(M.openingBalance(p, '2026-01-10'), 101000);
  assert.equal(bal(p, '2026-01-10'), 100000);
  assert.equal(M.openingBalance(p, '2026-01-21'), 105000);
  assert.equal(M.openingBalance(p, '2026-02-21'), 109000);
  p.anchors[0].includesToday = false;
  assert.equal(M.openingBalance(p, '2026-01-10'), 100000);
  assert.equal(M.openingBalance(p, '2026-01-11'), 99000);
});
test('un nouveau relevé corrige la suite sans toucher au passé', () => {
  const p = profile([item({ start: '2026-01-10' })], { anchors: [{ amount: 10000, date: '2026-01-05', at: 1, includesToday: true }] });
  M.addAnchor(p, { amount: 4000, date: '2026-01-20', at: 2, includesToday: true });
  const v = Object.fromEntries(M.dailyBalance(p, '2026-01-01', '2026-02-28').days.map(d => [d.date, d.balance]));
  assert.deepEqual([v['2026-01-04'], v['2026-01-05'], v['2026-01-19'], v['2026-01-20'], v['2026-02-10']], [null, 10000, 9000, 4000, 3000]);
  assert.equal(M.openingBalance(p, '2026-02-01'), v['2026-01-31']);
  M.addAnchor(p, { amount: 4100, date: '2026-01-20', at: 3, includesToday: true });
  assert.equal(p.anchors.length, 2);
});
test('le jour du relevé : une dépense notée après coup est déduite, une charge fixe déjà passée non', () => {
  const p = profile([item({ freq: 'once', start: '2026-01-10', at: 50 }), item({ id: 'f', start: '2026-01-10', at: 50 })], { anchors: [{ amount: 100000, date: '2026-01-10', at: 10, includesToday: true }] });
  assert.equal(bal(p, '2026-01-10'), 99000);
  assert.equal(M.openingBalance(p, '2026-01-11'), 99000);
});
test('le solde jour par jour est continu d’un mois à l’autre', () => {
  const p = profile([item({ freq: 'weekly' }), item({ id: 'b', type: 'in', prices: [{ from: null, amount: 7000 }] })], { anchors: [{ amount: 50000, date: '2026-01-01', at: 1, includesToday: true }] });
  let ym = '2026-01', prev = null;
  for (let k = 0; k < 14; k++) {
    const { opening, days } = M.dailyBalance(p, D.firstDay(ym), D.lastDay(ym));
    if (prev != null) assert.equal(opening, prev, ym);
    assert.equal(days.at(-1).balance - opening, M.monthSummary(p, ym).net);
    prev = days.at(-1).balance; ym = D.addMonths(ym, 1);
  }
});
test('dettes et objectifs comptent dans le solde', () => {
  const p = profile([], { debts: [{ id: 'd', kind: 'owe', name: 'Sam', amount: 10000, payments: [{ id: 'p', amount: 4000, date: '2026-01-05' }] }], goals: [{ id: 'g', name: 'Voiture', target: 100000, initial: 0, deposits: [{ id: 'x', amount: 2000, date: '2026-01-06' }] }] });
  const s = M.monthSummary(p, '2026-01');
  assert.equal(s.net, -6000);
  assert.equal(M.debtLeft(p.debts[0]), 6000);
  assert.equal(M.goalState(p, p.goals[0], '2026-01-31').saved, 2000);
});
test('paiement en plusieurs fois : reste dû', () => {
  const g = M.progress(profile([]), item({ count: 10 }), '2026-03-20');
  assert.deepEqual([g.times, g.paid, g.timesLeft, g.left], [3, 3000, 7, 7000]);
});
test('coût lissé et provision', () => {
  assert.equal(M.monthlyCost(item({ freq: 'yearly', prices: [{ from: null, amount: 12000 }] }), '2026-02-01'), 1000);
  assert.equal(M.provision(profile([item({ freq: 'yearly', prices: [{ from: null, amount: 12000 }] }), item({ id: 'b' })]), '2026-02-01').monthly, 1000);
});
test('alerte de découvert', () => {
  const m = c => c / 100 + ' €';
  const p = profile([item({ start: '2026-01-20', prices: [{ from: null, amount: 9000 }] })], { anchors: [{ amount: 5000, date: '2026-01-10', at: 1, includesToday: true }] });
  const a = M.alerts(p, m, '2026-01-10');
  assert.equal(a[0].level, 'bad');
  assert.equal(a[0].go.day, '2026-01-20');
});
test('données abîmées : réparées sans planter', () => {
  const p = M.cleanProfile({ items: [{ name: 'x', start: '2026-01-01', prices: [{ amount: '12' }], freq: 'zzz', logo: 'javascript:alert(1)' }, { name: 'sans date' }, null], marks: [], goals: 'non', anchors: [{ date: 'hier' }, null] });
  assert.equal(p.items.length, 1);
  assert.equal(p.items[0].freq, 'monthly');
  assert.equal(p.items[0].logo, null);
  assert.deepEqual(p.anchors, []);
  M.monthSummary(p, '2026-01');
});
test('dépenses courantes : moyenne des mois complets, sinon enveloppes', () => {
  const o = (id, start, amount) => item({ id, start, freq: 'once', prices: [{ from: null, amount }] });
  const p = profile([o('x', '2026-02-03', 10000), o('y', '2026-03-03', 20000), o('z', '2026-04-03', 99000)], { budgets: { courses: 5000 } });
  assert.equal(M.usualSpending(p, '2026-04-10'), 15000);
  assert.equal(M.usualSpending(profile([], { budgets: { courses: 5000 } }), '2026-04-10'), 5000);
});
test('dépensable jusqu’au prochain revenu : point bas avant le salaire', () => {
  const p = profile([
    item({ id: 's', type: 'in', cat: 'salaire', start: '2026-01-28', prices: [{ from: null, amount: 190000 }] }),
    item({ id: 'c', type: 'in', cat: 'aides', start: '2026-01-05', prices: [{ from: null, amount: 14000 }] }),
    item({ id: 'l', start: '2026-02-05', prices: [{ from: null, amount: 65000 }] }),
  ], { anchors: [{ amount: 80000, date: '2026-01-30', at: 1, includesToday: true }] });
  assert.deepEqual(M.safeToSpend(p, '2026-01-30'), { amount: 29000, until: '2026-02-28', days: 29 });
  assert.equal(M.safeToSpend(profile([]), '2026-01-30'), null);
});
