import test from 'node:test';
import assert from 'node:assert/strict';
import { findBrand, searchBrands, BRANDS, POPULAR, MOVED } from '../js/brands.js';
import { guessCategory, CATEGORIES } from '../js/categories.js';

test('le catalogue est cohérent', () => {
  const cats = new Set([...CATEGORIES.map(c => c.id), 'aides']);
  for (const b of BRANDS) { assert.match(b.domain, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, b.name); assert.ok(cats.has(b.cat), b.name); assert.ok(b.words.length + b.exact.length, b.name); }
  assert.equal(new Set(BRANDS.map(b => b.name)).size, BRANDS.length);
  assert.ok(POPULAR.every(Boolean));
});
test('marques reconnues dans un nom ou un libellé de relevé', () => {
  const t = { 'Netflix': 'Netflix', 'PRLV SEPA FREE MOBILE 1234': 'Free', 'Free': 'Free', "L'Orange Bleue Lyon": "L'Orange Bleue", 'ORANGE SA': 'Orange', 'Uber Eats': 'Uber Eats', 'UBER TRIP': 'Uber', 'Amazon Prime': 'Prime Video', 'AMZN MKTP': 'Amazon', 'Disney +': 'Disney+', 'Disney Plus': 'Disney+', 'Cinémas Pathé Gaumont': 'Pathé', 'canal+': 'Canal+', 'Mcdo': "McDonald's", 'DGFIP IMPOT': 'Impôts', 'E.Leclerc': 'E.Leclerc', 'google youtube premium': 'YouTube', 'YouTube Music': 'YouTube Music' };
  for (const [k, v] of Object.entries(t)) assert.equal(findBrand(k)?.name ?? null, v, k);
});
test('noms ambigus : pas de faux logo', () => {
  for (const k of ['Virement Alma Martin', 'Action humanitaire', 'Freelance', 'Loyer', 'Assurance Mégane', 'Cinémas', 'Mutuelle', 'Courses', 'Salaire Acme', 'Coup de shell', 'Max et Léa', 'Orangerie', 'Boulangerie du Lac']) assert.equal(findBrand(k), null, k);
  assert.equal(findBrand('Shell')?.domain, 'shell.fr');
  assert.equal(findBrand('Action')?.domain, 'action.com');
});
test('la catégorie suit la marque', () => {
  const t = { 'Alan': 'sante', 'Strava': 'sport', 'Sosh': 'telecom', 'Klarna': 'credit', 'Assurance Carrefour': 'assurance', 'Crédit Mutuel': 'impots', 'Prêt Crédit Agricole': 'credit', 'Uber': 'transport' };
  for (const [k, v] of Object.entries(t)) assert.equal(guessCategory(k), v, k);
});
test('recherche pendant la frappe', () => {
  assert.equal(searchBrands('netf')[0].name, 'Netflix');
  assert.equal(searchBrands('spo')[0].name, 'Spotify');
  assert.ok(searchBrands('mac').some(b => b.name === 'MACIF'));
  assert.deepEqual(searchBrands(''), []);
});
test('les sites enregistrés avant un changement d’adresse mènent encore à une marque', () => {
  const sites = new Set(BRANDS.map(b => b.domain));
  for (const [old, now] of Object.entries(MOVED)) { assert.ok(!sites.has(old), old); assert.ok(sites.has(now), now); }
});
