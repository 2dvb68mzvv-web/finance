// Catalogue de marques : reconnaître « PRLV SEPA FREE MOBILE » ou « Netflix » et en déduire
// le site de la marque (pour son logo) et la catégorie.
// Format : Nom | domaine | catégorie | autres écritures. « = » : seulement si le nom est exactement celui-là.

const LIST = `
Free|free.fr|telecom|free mobile,freebox,free telecom
Orange|orange.fr|telecom|orange sa
SFR|sfr.fr|telecom|
RED by SFR|red-by-sfr.fr|telecom|red sfr,red by sfr
Bouygues Telecom|bouyguestelecom.fr|telecom|bouygues,bbox,b&you
Sosh|sosh.fr|telecom|
Prixtel|prixtel.com|telecom|
La Poste Mobile|lapostemobile.fr|telecom|
NRJ Mobile|nrjmobile.fr|telecom|
Lebara|lebara.fr|telecom|
Lycamobile|lycamobile.fr|telecom|lyca mobile
Syma Mobile|symamobile.com|telecom|syma
YouPrice|youprice.fr|telecom|
Coriolis|coriolis.com|telecom|coriolis telecom
Auchan Telecom|auchantelecom.fr|telecom|
Réglo Mobile|reglomobile.fr|telecom|
Etisalat|etisalat.ae|telecom|
du|du.ae|telecom|=du,du telecom
EDF|edf.fr|energie|electricite de france
Engie|engie.com|energie|gdf suez
TotalEnergies|totalenergies.fr|energie|total energies,total energie,total direct energie
Octopus Energy|octopusenergy.fr|energie|octopus
Ekwateur|ekwateur.fr|energie|
Vattenfall|vattenfall.fr|energie|
Ohm Énergie|ohm-energie.com|energie|
ilek|ilek.fr|energie|
Enercoop|enercoop.fr|energie|
Mint Énergie|mint-energie.com|energie|
Alpiq|alpiq.fr|energie|
Plenitude|eniplenitude.fr|energie|eni gas,eni
Veolia|veolia.com|energie|veolia eau
Suez|suez.com|energie|suez eau
Saur|saur.com|energie|
Eau de Paris|eaudeparis.fr|energie|
MAIF|maif.fr|assurance|
MACIF|macif.fr|assurance|
Matmut|recrutement.matmut.fr|assurance|
MAAF|maaf.fr|assurance|
MMA|mma.fr|assurance|
GMF|gmf.fr|assurance|
AXA|axa.fr|assurance|
Allianz|allianz.fr|assurance|allianz direct
Groupama|groupama.fr|assurance|
Generali|generali.fr|assurance|
Direct Assurance|direct-assurance.fr|assurance|
L'olivier Assurance|lolivier.fr|assurance|l'olivier,lolivier,olivier assurance
Leocare|leocare.eu|assurance|
Lovys|lovys.com|assurance|
Acheel|acheel.com|assurance|
April|april.fr|assurance|april assurances,april moto
Eurofil|eurofil.com|assurance|
SwissLife|swisslife.fr|assurance|swiss life
Thélem|thelem-assurances.fr|assurance|thelem assurances
Ornikar|ornikar.com|assurance|
Alan|alan.com|sante|=alan,alan sante,alan mutuelle,mutuelle alan
Harmonie Mutuelle|harmonie-mutuelle.fr|sante|harmonie mut
MGEN|mgen.fr|sante|
Malakoff Humanis|malakoffhumanis.com|sante|malakoff
AG2R La Mondiale|ag2rlamondiale.fr|sante|ag2r
Aésio|ensemble.aesio.fr|sante|aesio mutuelle
La Mutuelle Générale|lamutuellegenerale.fr|sante|
Heyme|heyme.care|sante|
Klesia|klesia.fr|sante|
Pro BTP|probtp.com|sante|probtp
Doctolib|doctolib.fr|sante|
Ameli|ameli.fr|sante|cpam,assurance maladie
Crédit Mutuel|creditmutuel.fr|impots|
CIC|cic.fr|impots|
Crédit Agricole|credit-agricole.fr|impots|
BNP Paribas|bnpparibas.fr|impots|bnp,bnpparibas
Société Générale|sg.fr|impots|=sg,societe generale
LCL|lcl.fr|impots|credit lyonnais
Caisse d'Épargne|caisse-epargne.fr|impots|
Banque Populaire|banquepopulaire.fr|impots|
La Banque Postale|labanquepostale.fr|impots|banque postale
BoursoBank|boursobank.com|impots|boursorama,bourso
Fortuneo|fortuneo.fr|impots|
Hello bank!|hellobank.fr|impots|hello bank,hellobank
Monabanq|monabanq.com|impots|
Revolut|revolut.com|impots|
N26|n26.com|impots|
Nickel|nickel.eu|impots|compte nickel,=nickel
Qonto|qonto.com|impots|
Shine|shine.fr|impots|=shine
Sumeria|sumeria.eu|impots|lydia
Wise|wise.com|impots|=wise,transferwise
American Express|americanexpress.com|impots|amex
PayPal|paypal.com|autre|
Impôts|impots.gouv.fr|impots|dgfip,direction generale des finances,impot sur le revenu,impots,impot,taxe fonciere,taxe d'habitation
Urssaf|urssaf.fr|impots|
Amendes|amendes.gouv.fr|impots|=amende,antai,amende.gouv
Cofidis|cofidis.fr|credit|
Cetelem|cetelem.es|credit|
Sofinco|sofinco.fr|credit|
Floa|floabank.fr|credit|floa bank,banque casino
Younited|younited-credit.com|credit|younited credit
Oney|oney.fr|credit|
Alma|almapay.com|credit|=alma,alma pay
Klarna|klarna.com|credit|
Franfinance|franfinance.fr|credit|
Carrefour Banque|carrefour.fr|credit|
Mobilize|mobilize.fr|credit|diac,rci banque
Trade Republic|traderepublic.com|epargne|
Yomoni|yomoni.fr|epargne|
Coinbase|coinbase.com|epargne|
Binance|binance.com|epargne|
Netflix|netflix.com|streaming|
Disney+|disneyplus.com|streaming|disney plus,disneyplus,=disney
Prime Video|primevideo.com|streaming|amazon prime,prime video,amzn prime
Canal+|canalplus.com|streaming|canal plus,canalplus,canal +,mycanal
HBO Max|hbomax.com|streaming|=max,hbo
Paramount+|paramountplus.com|streaming|paramount plus,paramount
Apple TV|tv.apple.com|streaming|apple tv+
YouTube|youtube.com|streaming|youtube premium,google youtube
Crunchyroll|crunchyroll.com|streaming|
ADN|animationdigitalnetwork.com|streaming|animation digital network
Molotov|molotov.tv|streaming|
DAZN|dazn.com|streaming|
beIN SPORTS|beinsports.com|streaming|bein,bein sport,bein connect
Ligue 1+|ligue1.com|streaming|ligue 1,ligue1
Twitch|twitch.tv|streaming|
TF1+|tf1.fr|streaming|tf1
M6+|m6.fr|streaming|=m6
MUBI|mubi.com|streaming|
Plex|plex.tv|streaming|
Shahid|shahid.net|streaming|shahid vip
Spotify|spotify.com|musique|
Deezer|deezer.com|musique|
Apple Music|music.apple.com|musique|
YouTube Music|music.youtube.com|musique|
Amazon Music|music.amazon.fr|musique|
Qobuz|qobuz.com|musique|
SoundCloud|soundcloud.com|musique|
Tidal|tidal.com|musique|
Audible|audible.fr|musique|
Anghami|anghami.com|musique|
iCloud|icloud.com|tech|icloud+,apple icloud
Apple|apple.com|tech|apple.com/bill,itunes,app store
Google One|one.google.com|tech|
Google|google.com|tech|google play,google workspace
Microsoft|microsoft.com|tech|microsoft 365,office 365,msft
Adobe|adobe.com|tech|
Canva|canva.com|tech|
CapCut|capcut.com|tech|
Figma|figma.com|tech|
Dropbox|dropbox.com|tech|
Notion|notion.so|tech|=notion,notion labs
ChatGPT|chatgpt.com|tech|openai,chat gpt
Claude|claude.ai|tech|=claude,claude pro,claude max,claude.ai,anthropic
Midjourney|midjourney.com|tech|
Perplexity|perplexity.ai|tech|
GitHub|github.com|tech|
Netlify|netlify.com|tech|
ElevenLabs|elevenlabs.io|tech|
NordVPN|nordvpn.com|tech|nord vpn
ExpressVPN|expressvpn.com|tech|
Surfshark|surfshark.com|tech|
CyberGhost|cyberghostvpn.com|tech|
Proton|proton.me|tech|protonmail,proton vpn
Bitdefender|bitdefender.fr|tech|
Norton|norton.com|tech|
McAfee|mcafee.com|tech|
1Password|1password.com|tech|
Dashlane|dashlane.com|tech|
PlayStation|playstation.com|tech|playstation plus,ps plus,psn,playstation network,sony playstation
Xbox|xbox.com|tech|xbox game pass,game pass
Nintendo|nintendo.com|tech|nintendo switch online
Steam|steampowered.com|tech|=steam,steam games
Epic Games|epicgames.com|tech|
EA|help.ea.com|tech|ea sports,ea play,electronic arts
Roblox|roblox.com|tech|
Discord|discord.com|tech|discord nitro
Snapchat|snapchat.com|tech|snapchat+,snap inc
LinkedIn|linkedin.com|tech|
Tinder|tinder.com|tech|
Telegram|telegram.org|tech|telegram premium
Duolingo|duolingo.com|tech|
OVHcloud|ovhcloud.com|tech|ovh
IONOS|ionos.fr|tech|
Hostinger|hostinger.com|tech|
Shopify|shopify.com|tech|
Wix|wix.com|tech|
Basic-Fit|basic-fit.com|sport|basic fit,basicfit
Fitness Park|fitnesspark.fr|sport|
Keepcool|keepcool.fr|sport|keep cool
L'Orange Bleue|lorangebleue.fr|sport|l'orange bleue,orange bleue
Neoness|neoness.fr|sport|
On Air|onair-fitness.fr|sport|on air fitness
Decathlon|decathlon.fr|sport|
Strava|strava.com|sport|
UGC|ugc.fr|loisirs|ugc illimite,ugc cine
Pathé|pathe.fr|loisirs|gaumont,cinepass,cinemas pathe
CGR|cgrcinemas.fr|loisirs|cgr cinemas,mega cgr
MK2|mk2.com|loisirs|
Kinepolis|kinepolis.fr|loisirs|
Fnac|fnac.com|loisirs|
Ticketmaster|ticketmaster.fr|loisirs|
Kindle|amazon.fr|loisirs|kindle unlimited
Le Monde|lemonde.fr|loisirs|
L'Équipe|lequipe.fr|loisirs|=l'equipe,lequipe,l'equipe premium
Le Figaro|lefigaro.fr|loisirs|
Mediapart|mediapart.fr|loisirs|
Les Échos|lesechos.fr|loisirs|
Cafeyn|cafeyn.co|loisirs|
Disneyland Paris|disneylandparis.com|loisirs|disneyland
Navigo|iledefrance-mobilites.fr|transport|ile-de-france mobilites,idfm,comutitres
SNCF|sncf-connect.com|transport|sncf connect,tgv max,tgvmax,carte avantage
RATP|ratp.fr|transport|
TCL|tcl.fr|transport|
RTM|rtm.fr|transport|
Tisséo|tisseo.fr|transport|
Uber|uber.com|transport|uber trip
Bolt|bolt.eu|transport|
Heetch|heetch.com|transport|
BlaBlaCar|blablacar.fr|transport|
Careem|careem.com|transport|
Salik|salik.ae|transport|
Ulys|ulys.com|transport|vinci autoroutes
Bip&Go|bipandgo.com|transport|bip&go,bip go,sanef
Fulli|fulli.com|transport|
Vélib'|velib-metropole.fr|transport|velib
Lime|li.me|transport|=lime
Getaround|getaround.com|transport|
Indigo|parkindigo.fr|transport|indigo park,parkindigo
Shell|shell.fr|transport|=shell,station shell
Esso|esso.fr|transport|
Norauto|norauto.fr|transport|
Feu Vert|feuvert.fr|transport|
Midas|midas.fr|transport|
Speedy|speedy.fr|transport|
Tesla|tesla.com|transport|
Carrefour|carrefour.fr|courses|carrefour city,carrefour market
E.Leclerc|e.leclerc|courses|leclerc
Auchan|auchan.fr|courses|
Lidl|lidl.fr|courses|
Aldi|aldi.fr|courses|
Intermarché|intermarche.com|courses|
Monoprix|courses.monoprix.fr|courses|monop'
Franprix|franprix.fr|courses|
Super U|coursesu.com|courses|hyper u,u express,systeme u
Picard|picard.fr|courses|picard surgeles
Biocoop|biocoop.fr|courses|
Grand Frais|grandfrais.com|courses|
Costco|costco.fr|courses|
HelloFresh|hellofresh.fr|courses|hello fresh
Quitoque|quitoque.fr|courses|
Too Good To Go|toogoodtogo.com|courses|
Nespresso|nespresso.com|courses|
McDonald's|mcdonalds.fr|resto|mcdo,mc do,mcdonalds,mac do
Burger King|burgerking.fr|resto|
KFC|kfc.fr|resto|
Quick|quick.fr|resto|=quick
Subway|restaurants.subway.com|resto|
Starbucks|starbucks.fr|resto|
Domino's|dominos.fr|resto|dominos,dominos pizza
Uber Eats|ubereats.com|resto|ubereats
Deliveroo|deliveroo.fr|resto|
Just Eat|just-eat.fr|resto|justeat
O'Tacos|o-tacos.com|resto|otacos,o tacos
Five Guys|fiveguys.fr|resto|
Talabat|talabat.com|resto|
Amazon|amazon.fr|shopping|amzn
Zalando|zalando.fr|shopping|
Vinted|vinted.fr|shopping|
Zara|zara.com|shopping|
H&M|hm.com|shopping|h & m
Shein|shein.com|shopping|
Temu|temu.com|shopping|
AliExpress|aliexpress.com|shopping|ali express
Darty|darty.com|shopping|
Boulanger|boulanger.com|shopping|boulanger.com
Ikea|ikea.com|shopping|
Leroy Merlin|leroymerlin.fr|shopping|
Castorama|castorama.fr|shopping|
Nike|nike.com|shopping|
Adidas|adidas.fr|shopping|
Sephora|sephora.com|shopping|
Cdiscount|cdiscount.com|shopping|
Veepee|veepee.fr|shopping|
Leboncoin|leboncoin.fr|shopping|le bon coin
Back Market|backmarket.fr|shopping|
Action|action.com|shopping|=action
Primark|primark.com|shopping|
Noon|noon.com|shopping|
Airbnb|airbnb.fr|voyage|
Booking|booking.com|voyage|booking.com
Air France|airfrance.fr|voyage|
Emirates|emirates.com|voyage|
easyJet|easyjet.com|voyage|
Ryanair|ryanair.com|voyage|
Transavia|transavia.com|voyage|
Vueling|tickets.vueling.com|voyage|
flydubai|flydubai.com|voyage|
Foncia|myfoncia.fr|logement|
Nexity|nexity.fr|logement|
Citya|citya.com|logement|
CDC Habitat|groupe-cdc-habitat.com|logement|
Action Logement|actionlogement.fr|logement|
Verisure|verisure.es|logement|securitas direct
CAF|caf.fr|aides|=caf,allocations familiales
France Travail|francetravail.fr|aides|pole emploi
Unicef|unicef.fr|dons|
Croix-Rouge|croix-rouge.fr|dons|croix rouge
Restos du Cœur|restosducoeur.org|dons|restos du coeur
Médecins sans frontières|msf.org|dons|msf
Secours Islamique|secours-islamique.org|dons|secours islamique france`;

export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’`]/g, "'").replace(/ \+/g, '+').replace(/\s+/g, ' ').trim();
export const BRANDS = LIST.trim().split('\n').map(l => {
  const [name, domain, cat, more] = l.split('|');
  const alias = more ? more.split(',') : [];
  const exact = alias.filter(a => a[0] === '=').map(a => norm(a.slice(1)));
  // Un nom ambigu (« Action », « Shell ») n'est pris que seul ou dans une écriture précise.
  const words = [...(exact.includes(norm(name)) ? [] : [norm(name)]), ...alias.filter(a => a[0] !== '=').map(norm)];
  return { name, domain, cat, exact, words };
});

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const INDEX = BRANDS.flatMap(b => b.words.map(w => ({ b, w, re: new RegExp(`(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])`) }))).sort((a, b) => b.w.length - a.w.length);
const memo = new Map();
/** La marque reconnue dans un nom, ou null. L'écriture la plus longue l'emporte. */
export function findBrand(name) {
  const n = norm(name);
  if (!n) return null;
  if (!memo.has(n)) {
    if (memo.size > 2000) memo.clear();
    memo.set(n, BRANDS.find(b => b.exact.includes(n)) || INDEX.find(i => i.re.test(n))?.b || null);
  }
  return memo.get(n);
}
/** Propositions pendant la frappe. */
export function searchBrands(q, max = 12) {
  const n = norm(q);
  if (!n) return [];
  const score = b => { const k = norm(b.name); return k.startsWith(n) ? 0 : k.split(/[ '-]/).some(w => w.startsWith(n)) ? 1 : [...b.words, ...b.exact].some(w => w.startsWith(n)) ? 2 : k.includes(n) ? 3 : 9; };
  return BRANDS.map(b => [score(b), b]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, max).map(x => x[1]);
}
/** Sites dont le logo est introuvable à l'adresse principale : on le prend sur un autre site de la marque. */
export const MOVED = { 'matmut.fr': 'recrutement.matmut.fr', 'aesio.fr': 'ensemble.aesio.fr', 'mabanque.bnpparibas': 'bnpparibas.fr', 'cetelem.fr': 'cetelem.es', 'carrefour-banque.fr': 'carrefour.fr', 'mobilize-fs.fr': 'mobilize.fr', 'ea.com': 'help.ea.com', 'monoprix.fr': 'courses.monoprix.fr', 'subway.com': 'restaurants.subway.com', 'sephora.fr': 'sephora.com', 'vueling.com': 'tickets.vueling.com', 'foncia.com': 'myfoncia.fr', 'verisure.fr': 'verisure.es', 'msf.fr': 'msf.org', 'cdc-habitat.fr': 'groupe-cdc-habitat.com' };
export const POPULAR = ['Netflix', 'Spotify', 'Free', 'EDF', 'Orange', 'Prime Video', 'Disney+', 'Basic-Fit', 'Canal+', 'iCloud', 'MAIF', 'SFR', 'YouTube', 'ChatGPT', 'Navigo', 'Bouygues Telecom', 'PlayStation', 'UGC', 'Deezer', 'Engie', 'MACIF', 'Crunchyroll', 'Fitness Park', 'TotalEnergies'].map(n => BRANDS.find(b => b.name === n));
