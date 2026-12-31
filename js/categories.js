// Catégories et reconnaissance automatique d'après le nom.
// need : 'besoin' | 'envie' | 'epargne' (sert à la règle 50/30/20)
// hue  : famille de couleur de la pastille

import { findBrand } from './brands.js';

export const CATEGORIES = [
  { id: 'logement', name: 'Logement', need: 'besoin', hue: 1 },
  { id: 'energie', name: 'Énergie et eau', need: 'besoin', hue: 4 },
  { id: 'telecom', name: 'Téléphone et internet', need: 'besoin', hue: 1 },
  { id: 'assurance', name: 'Assurances', need: 'besoin', hue: 3 },
  { id: 'transport', name: 'Transport et auto', need: 'besoin', hue: 2 },
  { id: 'courses', name: 'Courses', need: 'besoin', hue: 6 },
  { id: 'sante', name: 'Santé et mutuelle', need: 'besoin', hue: 8 },
  { id: 'credit', name: 'Crédits', need: 'besoin', hue: 7 },
  { id: 'impots', name: 'Impôts et banque', need: 'besoin', hue: 7 },
  { id: 'enfants', name: 'Enfants et école', need: 'besoin', hue: 4 },
  { id: 'streaming', name: 'Streaming', need: 'envie', hue: 5 },
  { id: 'musique', name: 'Musique', need: 'envie', hue: 5 },
  { id: 'tech', name: 'Applis et logiciels', need: 'envie', hue: 7 },
  { id: 'sport', name: 'Sport', need: 'envie', hue: 6 },
  { id: 'loisirs', name: 'Loisirs et sorties', need: 'envie', hue: 2 },
  { id: 'resto', name: 'Restaurants', need: 'envie', hue: 8 },
  { id: 'shopping', name: 'Shopping', need: 'envie', hue: 5 },
  { id: 'voyage', name: 'Voyages', need: 'envie', hue: 3 },
  { id: 'dons', name: 'Cadeaux et dons', need: 'envie', hue: 8 },
  { id: 'epargne', name: 'Épargne', need: 'epargne', hue: 3 },
  { id: 'autre', name: 'Autre', need: 'envie', hue: 0 },
];

export const INCOME_CATEGORIES = [
  { id: 'salaire', name: 'Salaire', hue: 6 },
  { id: 'activite', name: 'Activité et ventes', hue: 3 },
  { id: 'aides', name: 'Aides et allocations', hue: 1 },
  { id: 'locatif', name: 'Loyers perçus', hue: 2 },
  { id: 'remboursement', name: 'Remboursements', hue: 7 },
  { id: 'autre-revenu', name: 'Autre revenu', hue: 0, icon: 'autre' },
];

const RULES = [
  ['epargne', /[ée]pargne|livret|\bpea\b|\bper\b|assurance[- ]vie|tirelire|\blep\b|\bldds?\b/],
  ['sante', /mutuelle|sant[ée]|pharmac|m[ée]decin|dentist|doctolib|optic|harmonie|\balan\b|\bmgen\b|malakoff|ameli|\bcpam\b|kin[ée]/],
  ['assurance', /\bassur(?!er)|\bmaif\b|\bmacif\b|\bmatmut\b|\baxa\b|\bgmf\b|allianz|groupama|direct assurance|luko|eurofil|leocare|\bmaaf\b|pacifica|l'olivier|protection juridique/],
  ['logement', /loyer|\bapl\b.*loyer|copro|syndic|foncia|bailleur|\bhlm\b|r[ée]sidence|garage|parking|box (de )?stock|self[- ]?stock|femme de m[ée]nage|habitat/],
  ['credit', /cr[ée]dit|\bpr[eê]t\b|mensualit|cofidis|cetelem|sofinco|floa|younited|\bloa\b|\blld\b|leasing|financement|oney|\balma\b|klarna/],
  ['energie', /\bedf\b|engie|[ée]lectric|\bgaz\b|\beau\b|veolia|suez|octopus|ekwateur|total ?[ée]nergies|vattenfall|\bohm\b|saur\b/],
  ['telecom', /\bfree\b|telecom|\bb?box\b|orange|\bsfr\b|bouygues|sosh|\bred\b|\bb&you\b|prixtel|internet|fibre|t[ée]l[ée]phone|mobile|forfait|syma|lebara|nrj mobile|la poste mobile|coriolis|etisalat|\bdu telecom\b/],
  ['musique', /spotify|deezer|apple music|tidal|qobuz|soundcloud|musique|napster/],
  ['streaming', /netflix|disney|prime video|amazon prime|canal ?\+|canalplus|\bmax\b|\bhbo\b|paramount|crunchyroll|\badn\b|molotov|youtube|twitch|apple tv|ocs\b|streaming|iptv|dazn|bein|ligue ?1/],
  ['tech', /icloud|google|microsoft|office|adobe|canva|dropbox|notion|chatgpt|openai|claude|anthropic|midjourney|github|\bvpn\b|nordvpn|antivirus|apple\.com|h[ée]bergement|ovh|abonnement appli|playstation|xbox|nintendo|steam|\bpsn\b/],
  ['sport', /sport|fitness|basic[- ]?fit|gym|salle|foot|tennis|crossfit|neoness|l'orange bleue|piscine|yoga|boxe|decathlon/],
  ['loisirs', /cin[ée]ma|path[ée]|\bugc\b|gaumont|kinepolis|concert|loisir|mus[ée]e|parc|ticketmaster|fnac spectacle|biblioth|lecture|kindle|magazine|presse|journal/],
  ['transport', /navigo|ratp|sncf|train|essence|carburant|p[ée]age|t[ée]l[ée]p[ée]age|ulys|vinci|bip ?&|uber(?! ?eat)|bolt|taxi|v[ée]lo|trottinette|auto|voiture|moto|scooter|garagiste|contr[oô]le technique|shell|\besso\b|blablacar|m[ée]tro|\bbus\b/],
  ['courses', /course|carrefour|leclerc|auchan|lidl|aldi|intermarch|monoprix|franprix|casino|super ?u|picard|biocoop|march[ée]|\bspar\b|costco|supermarch/],
  ['resto', /resto|restaurant|uber ?eat|deliveroo|just eat|mcdo|mcdonald|burger|kebab|pizza|sushi|starbucks|boulanger|caf[ée]\b|snack|kfc|tacos/],
  ['impots', /imp[oô]t|dgfip|taxe|tr[ée]sor public|amende|cotisation carte|frais bancaire|compte (jeune|joint|courant)|carte bancaire|banque|agios|commission|cotisation/],
  ['enfants', /[ée]cole|cantine|cr[eè]che|nounou|p[ée]riscolaire|universit|scolar|enfant|b[ée]b[ée]|baby/],
  ['voyage', /voyage|h[oô]tel|airbnb|booking|\bvol\b|avion|air france|emirates|transavia|ryanair|easyjet|vueling/],
  ['shopping', /amazon|zalando|vinted|zara|h&m|shein|temu|fnac|darty|boulanger\.com|ikea|leroy|nike|adidas|v[eê]tement|shopping|sephora|aliexpress/],
  ['dons', /\bdon\b|dons\b|cadeau|association|zakat|sadaqa|unicef|croix[- ]rouge|restos du c/],
];
const INCOME_RULES = [
  ['salaire', /salaire|paie|paye\b|employeur|virement .*(sas|sarl|sa)\b/],
  ['aides', /\bcaf\b|\bapl\b|\brsa\b|prime d'activit|p[oô]le emploi|france travail|allocation|bourse|\baah\b/],
  ['activite', /vente|vinted|freelance|facture|client|auto-?entre|stripe|paypal/],
  ['locatif', /loyer|locataire|airbnb/],
  ['remboursement', /rembours|cpam|ameli|mutuelle/],
];

export function guessCategory(name, type = 'out') {
  const n = String(name).toLowerCase();
  if (type === 'in') { for (const [id, re] of INCOME_RULES) if (re.test(n)) return id; return 'autre-revenu'; }
  // La marque d'abord (« Orange Bank » mis à part, elle dit mieux de quoi il s'agit), les mots ensuite.
  const b = findBrand(name);
  if (b && !(b.cat === 'impots' && /cr[ée]dit|pr[eê]t|mensualit/.test(n.replace(/cr[ée]dit (mutuel|agricole|lyonnais)/, '')))) {
    if (!(b.cat !== 'assurance' && /\bassur(?!er)|mutuelle/.test(n))) return b.cat === 'aides' ? 'autre' : b.cat;
  }
  for (const [id, re] of RULES) if (re.test(n)) return id;
  return 'autre';
}

const FALLBACK = { id: 'autre', name: 'Autre', need: 'envie', hue: 0 };
/** Liste complète pour un profil (catégories perso comprises). */
export const listFor = (p, type) =>
  type === 'in' ? INCOME_CATEGORIES : [...CATEGORIES.slice(0, -1), ...(p.cats || []), CATEGORIES.at(-1)];
export const catOf = (p, id) =>
  CATEGORIES.find(c => c.id === id) || INCOME_CATEGORIES.find(c => c.id === id) || (p.cats || []).find(c => c.id === id) || FALLBACK;
