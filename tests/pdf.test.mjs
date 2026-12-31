import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pdfItems } from '../js/pdf.js';
import { parsePdf } from '../js/statement-pdf.js';

// Relevés entièrement fictifs, un par mise en page courante.
const read = async (f, now = '2027-01-12') => parsePdf(await pdfItems(fs.readFileSync(new URL(`./releves/${f}`, import.meta.url))), now);
const rows = s => s.txs.map(t => [t.date, t.amount]);

test('débit et crédit, deux comptes, détails sous les opérations', async () => {
  const r = await read('a-deux-comptes.pdf');
  assert.equal(r.length, 2);
  assert.deepEqual(r.map(s => [s.check, s.txs.length, s.closing.amount, s.closing.date]), [['ok', 8, 229915, '2026-12-31'], ['ok', 1, 85000, '2026-12-31']]);
  assert.deepEqual(rows(r[0])[1], ['2026-12-05', -102000]);
  assert.equal(r[0].txs[3].label, 'PRLV SEPA BOX TELECOM');
  assert.match(r[1].title, /LIVRET/);
});
test('dates sans année à cheval sur deux ans, reports de page ignorés', async () => {
  const [s] = await read('b-sans-annee.pdf');
  assert.equal(s.check, 'ok');
  assert.deepEqual([rows(s)[0], rows(s).at(-1)], [['2026-12-11', -6400], ['2027-01-07', -375]]);
  assert.equal(s.txs.length, 7);
});
test('montants signés dans une seule colonne', async () => {
  const [s] = await read('c-montant-signe.pdf');
  assert.deepEqual([s.check, s.opening.amount, s.closing.amount], ['ok', 30000, 154151]);
  assert.deepEqual(rows(s)[1], ['2026-11-05', -62000]);
});
test('dates en toutes lettres et solde à chaque ligne', async () => {
  const [s] = await read('d-dates-ecrites.pdf');
  assert.equal(s.check, 'ok');
  assert.deepEqual(rows(s), [['2026-11-01', 20000], ['2026-11-03', -320], ['2026-11-08', -1099], ['2026-11-30', -104000]]);
});
test('date imprimée une seule fois, créancier sous un libellé vide', async () => {
  const [s] = await read('e-date-unique.pdf');
  assert.equal(s.check, 'ok');
  assert.deepEqual(rows(s), [['2026-09-04', -1299], ['2026-09-04', -890], ['2026-09-28', 190000]]);
  assert.match(s.txs[0].label, /MOBILE EXEMPLE/);
});
test('scan sans texte et PDF protégé', async () => {
  assert.equal((await read('f-scan.pdf')).length, 0);
  await assert.rejects(read('g-protege.pdf'), { name: 'PasswordException' });
});
