import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../js/importers.js';
import { parseAmount, money } from '../js/money.js';
import { guessCategory } from '../js/categories.js';
import { buildIcs, rrule } from '../js/ics.js';
import * as M from '../js/model.js';

test('montants à la française et à l’anglaise', () => {
  const t = { '12,34': 1234, '1 234,56 €': 123456, '1.234,56': 123456, '1,234.56': 123456, '-12.5': -1250, '−7': -700, '(45,00)': -4500, '+3': 300, '0,1': 10, '12.99 EUR': 1299 };
  for (const [k, v] of Object.entries(t)) assert.equal(parseAmount(k), v, k);
  for (const k of ['', 'abc', '12,3,4', null]) assert.equal(parseAmount(k), null, String(k));
});
test('relevé avec débit et crédit séparés, en-tête précédé de lignes parasites', () => {
  const csv = 'Compte courant n° XXXX\nSolde au 31/12;1 234,00\n\nDate;Libellé;Débit euros;Crédit euros;\n05/10/2026;"PRLV SEPA LOYER; BAIL 12";650,00;;\n28/10/2026;VIR SALAIRE;;1 900,00;\n';
  assert.deepEqual(I.parseStatement(csv), [{ date: '2026-10-05', amount: -65000, label: 'PRLV SEPA LOYER; BAIL 12' }, { date: '2026-10-28', amount: 190000, label: 'VIR SALAIRE' }]);
});
test('relevé à une colonne montant, virgules et guillemets', () => {
  const csv = 'dateOp,dateVal,label,category,amount,accountbalance\n2026-10-05,2026-10-06,"Netflix, abonnement",Loisirs,"-13,49","1 000,00"\n';
  assert.deepEqual(I.parseStatement(csv), [{ date: '2026-10-05', amount: -1349, label: 'Netflix, abonnement' }]);
});
test('relevé sans en-tête', () => {
  assert.deepEqual(I.parseStatement('05/10/2026;-12,00;CARREFOUR CITY\n06/10/2026;-8,00;BOULANGERIE\n').map(t => [t.amount, t.label]), [[-1200, 'CARREFOUR CITY'], [-800, 'BOULANGERIE']]);
});
test('OFX', () => {
  const o = 'OFXHEADER:100\n<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261012120000<TRNAMT>-24.90<NAME>BOX TELECOM</STMTTRN></OFX>';
  assert.deepEqual(I.parseStatement(o), [{ date: '2026-10-12', amount: -2490, label: 'BOX TELECOM' }]);
});
test('encodage Windows', () => assert.equal(I.decode(new Uint8Array([0x44, 0xe9, 0x62, 0x69, 0x74])), 'Débit'));
test('libellés bancaires nettoyés', () => {
  assert.equal(I.cleanLabel('PRLV SEPA FREE MOBILE FM-1234567'), 'Free Mobile');
  assert.equal(I.cleanLabel('CARTE 12/10 CARREFOUR CITY CB*4242'), 'Carrefour City');
});
test('détection : mensuel, hausse de prix, dépenses ordinaires ignorées', () => {
  const tx = [];
  for (const [m, a] of [['08', 1299], ['09', 1299], ['10', 1499], ['11', 1499], ['12', 1499]]) tx.push({ date: `2026-${m}-0${m === '11' ? 9 : 7}`, amount: -a, label: 'PRLV SEPA SPOTIFY 99' + m });
  for (const [d, a] of [['2026-10-03', 5210], ['2026-10-11', 830], ['2026-11-02', 6400], ['2026-11-04', 1200]]) tx.push({ date: d, amount: -a, label: 'CARTE CARREFOUR' });
  const { recurring, others } = I.detectRecurring(tx);
  assert.equal(recurring.length, 1);
  assert.equal(others.length, 4);
  const it = I.toItem(recurring[0]);
  assert.deepEqual([it.freq, it.start, it.cat], ['monthly', '2026-08-07', 'musique']);
  assert.deepEqual(it.prices, [{ from: null, amount: 1299 }, { from: '2026-10-01', amount: 1499 }]);
});
test('relevé d’un seul mois : prélèvements et salaire proposés, achats laissés de côté', () => {
  const tx = [['05', -62000, 'PRLV SEPA LOYER AGENCE DU PORT'], ['07', -5840, 'PRLV SEPA ASSUR AUTO PLUS 88213'], ['10', -4310, 'CARTE 09/12 CARREFOUR CITY'], ['12', -1214, 'CARTE 11/12 SPOTIFY'], ['13', -890, 'CARTE 12/12 PHARMACIE DU LAC'], ['17', -3500, 'PRLV SEPA PAYPAL EUROPE 99XK'], ['18', -5170, 'CARTE 17/12 CARREFOUR CITY'], ['28', 190000, 'VIR SEPA SALAIRE ACME']].map(([d, amount, label]) => ({ date: `2026-12-${d}`, amount, label }));
  const { recurring, maybe, others } = I.detectRecurring(tx);
  assert.equal(recurring.length, 0);
  assert.deepEqual(maybe.map(m => [m.cat, m.sure]), [['salaire', true], ['logement', true], ['assurance', true], ['autre', false], ['musique', true]]);
  assert.equal(others.length, 3);
  assert.deepEqual([I.toItem(maybe[1]).start, I.toItem(maybe[1]).freq], ['2026-12-05', 'monthly']);
});
test('relevé long : un prélèvement vu une seule fois n’est pas supposé mensuel', () => {
  const { maybe, others } = I.detectRecurring([{ date: '2026-07-01', amount: -100, label: 'CARTE PAIN' }, { date: '2026-12-01', amount: -5000, label: 'PRLV SEPA EDF' }]);
  assert.deepEqual([maybe.length, others.length], [0, 2]);
});
test('saisie en rafale', () => {
  const r = I.parseBulk('Théâtre 21,50 le 7\nBox 24,90 7\nLoyer 1 250 € 5\n+ Salaire 1900 le 28\nAssurance auto 420 annuel le 16\nMutuelle\n12\nParking 31', '2026-12-31');
  assert.deepEqual(r.map(x => x.ok), [true, true, true, true, true, false, false, true]);
  assert.deepEqual(r.filter(x => x.ok).map(x => [x.item.name, x.item.prices[0].amount, x.item.start, x.item.type, x.item.freq]), [
    ['Théâtre', 2150, '2026-12-07', 'out', 'monthly'], ['Box', 2490, '2026-12-07', 'out', 'monthly'], ['Loyer', 125000, '2026-12-05', 'out', 'monthly'],
    ['Salaire', 190000, '2026-12-28', 'in', 'monthly'], ['Assurance auto', 42000, '2026-12-16', 'out', 'yearly'], ['Parking', 3100, '2026-12-01', 'out', 'monthly']]);
});
test('catégories devinées', () => {
  const t = { 'Assur auto plus': 'assurance', 'Box telecom': 'telecom', 'Box internet': 'telecom', 'Box de stockage': 'logement', 'Assurance vie': 'epargne', 'Mutuelle': 'sante', 'Assurance auto': 'assurance', 'Free': 'telecom', 'Cinéma': 'loisirs', 'Netflix': 'streaming', 'Spotify': 'musique', 'Loyer': 'logement', 'EDF': 'energie', 'Basic-Fit': 'sport', 'Frais bancaires': 'impots', 'Uber Eats': 'resto', 'Uber': 'transport', 'Crédit auto': 'credit', 'xyz': 'autre' };
  for (const [k, v] of Object.entries(t)) assert.equal(guessCategory(k), v, k);
  assert.equal(guessCategory('Salaire', 'in'), 'salaire');
});
test('reprise de Finance2 : mêmes totaux, remboursements non comptés deux fois', () => {
  const f2 = { rec: [{ id: 'r1', kind: 'in', name: 'Salaire', amount: 200000, day: 28, start: '2026-10', end: '', freq: 'monthly' }, { id: 'r2', kind: 'out', name: 'Loyer', amount: 60000, day: 31, start: '2026-11', end: '2026-12', freq: 'monthly' }], moves: [{ id: 'm1', kind: 'out', name: 'Course', amount: 5000, date: '2026-12-03' }, { id: 'm2', kind: 'out', name: 'Remb', amount: 1000, date: '2026-12-04', debt: 'd1' }], debts: [{ id: 'd1', kind: 'out', name: 'Sam', amount: 9000, date: '', note: '', payments: [{ id: 'p1', amount: 1000, date: '2026-12-04' }] }], paid: {}, opening: { '2026-12': 30000 } };
  assert.ok(I.isFinance2(f2));
  const p = M.cleanProfile(I.fromFinance2(f2));
  assert.equal(M.monthSummary(p, '2026-10').fixed, 0);
  assert.equal(M.monthSummary(p, '2026-11').fixed, 60000);
  const s = M.monthSummary(p, '2026-12');
  assert.deepEqual([s.income, s.fixed, s.variable], [200000, 60000, 6000]);
  assert.deepEqual(s.occ.filter(o => o.name === 'Loyer').map(o => o.date), ['2026-12-31']);
  assert.equal(M.openingBalance(p, '2026-12-01'), 30000);
  assert.equal(M.monthSummary(p, '2027-01').fixed, 0);
});
test('calendrier : règle de répétition, fin de mois, alerte la veille à 9 h', () => {
  const base = { id: 'a', type: 'out', name: 'Loyer; charges', cat: 'logement', freq: 'monthly', start: '2026-10-31', prices: [{ from: null, amount: 65000 }], split: 1, rate: 1 };
  assert.equal(rrule(base), 'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29,30,31;BYSETPOS=-1');
  assert.equal(rrule({ ...base, start: '2026-10-05', count: 3 }), 'FREQ=MONTHLY;INTERVAL=1;UNTIL=20261205');
  const { text, count } = buildIcs({ ...M.newProfile(), items: [base] }, money('EUR'), { now: '2026-11-02' });
  assert.equal(count, 1);
  assert.match(text, /DTSTART;VALUE=DATE:20261130\r\n/);
  assert.match(text, /TRIGGER:-PT15H/);
  assert.match(text.replace(/\r\n /g, ''), /Loyer\\; charges/);
  assert.ok(text.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75));
});
