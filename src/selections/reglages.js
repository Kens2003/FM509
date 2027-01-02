/**
 * Football international : fenêtres, quotas, hôtes et tirages officiels, édition par édition. Chaque règle porte sa source ;
 * au-delà de ce qui est publié, le jeu prolonge la dernière règle connue et le dit (`statut: 'continuite'`). Aucun accès à
 * la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';

export const SOURCES = {
  fenetres: 'FIFA, calendrier international masculin 2025-2030, relevé le 2 janvier 2027',
  mondial2030: 'FIFA, conseil du 16 décembre 2026 : quotas, hôtes et barrages à huit équipes',
  euro2028: 'UEFA, tirage du 6 décembre 2026 à Belfast et règlement 2026-2028',
  ligueNations: 'UEFA, tirage du 12 février 2026 ; trois ligues de 18 à partir de 2028',
  can2027: 'CAF, tirage du 19 mai 2026 au Caire',
  asie2027: 'AFC, tirage du 9 mai 2026 ; compétition reportée au 23 décembre 2027',
  goldCup2027: 'Concacaf, format annoncé le 5 novembre 2026',
  copa2028: 'CONMEBOL et Concacaf, 9 décembre 2026 : seize équipes, dont six de la Concacaf',
  continuite: 'Règle du jeu : la dernière édition connue est reconduite',
};

/* ---------- Fenêtres FIFA ---------- */
const lundi = (d) => ajouterJours(d, -(((joursEntre('2026-06-29', d) % 7) + 7) % 7));
/** Le lundi de la semaine qui contient le 24 (mars, septembre), le 7 (juin) ou le 14 (novembre). */
const DEBUTS = {
  mars: (a) => lundi(`${a}-03-24`),
  /* avant l'Euro et la Copa América, la fenêtre de juin avance d'une semaine */
  juin: (a) => ajouterJours(lundi(`${a}-06-07`), a % 4 === 0 ? -7 : 0),
  automne: (a) => lundi(`${a}-09-24`),
  novembre: (a) => lundi(`${a}-11-14`),
};
const MATCHS = { mars: 2, juin: 2, automne: 4, novembre: 2 };
export const NOMS_FENETRES = { mars: 'mars', juin: 'juin', automne: 'septembre et octobre', novembre: 'novembre' };
/** Décalage du premier jour possible de chaque match dans sa fenêtre ; chacun peut glisser de deux jours. */
const DECALAGES = [3, 6, 10, 13];
export function fenetre(annee, nom) {
  const debut = DEBUTS[nom](annee),
    n = MATCHS[nom];
  return {
    ...{ id: `${annee}-${nom}`, annee, nom, debut, fin: ajouterJours(debut, n === 4 ? 15 : 8) },
    creneaux: DECALAGES.slice(0, n).map((d, i) => ({ id: `${annee}-${nom}-${i + 1}`, date: ajouterJours(debut, d) })),
  };
}
const FENETRES = new Map();
export function fenetresDe(annee) {
  if (!FENETRES.has(annee))
    FENETRES.set(
      annee,
      ['mars', 'juin', 'automne', 'novembre'].map((n) => fenetre(annee, n)),
    );
  return FENETRES.get(annee);
}
/** `creneaux('2027-automne', 4)` : les quatre premiers matchs de la fenêtre ; un troisième nombre en saute. */
export const creneaux = (id, n = 9, saut = 0) => {
  const [a, nom] = id.split('-');
  return fenetre(+a, nom).creneaux.slice(saut, saut + n);
};
/** Fenêtre en cours à cette date, ou null. */
export const fenetreDu = (date) => fenetresDe(+date.slice(0, 4)).find((f) => f.debut <= date && date <= f.fin) ?? null;
/** Week-ends (samedis) réservés aux sélections pendant une saison de clubs. */
export const samediReserve = (samedi) => {
  const f = fenetreDu(samedi);
  return Boolean(f) && f.nom !== 'juin';
};

/* ---------- Hôtes ---------- */
/** Hôtes officiels. Une édition absente reçoit un hôte fictif, tiré une fois et gardé dans la sauvegarde. */
export const HOTES = {
  'CDM-2030': ['ESP', 'POR', 'MAR', 'ARG', 'PAR', 'URU'],
  'CDM-2034': ['KSA'],
  'EURO-2028': ['ENG', 'IRL', 'SCO', 'WAL'],
  'EURO-2032': ['ITA', 'TUR'],
  'CAN-2027': ['KEN', 'TAN', 'UGA'],
  'ASIE-2027': ['KSA'],
  'GOLD-2027': ['USA', 'CAN'],
  'COPA-2028': ['USA'],
};
/** Candidats réels ou associations capables d'accueillir : base des désignations fictives. */
export const CANDIDATS = {
  'CAN-2028': ['ETH', 'MAR', 'RSA'],
  CDM: ['ENG', 'GER', 'FRA', 'ITA', 'BRA', 'CHN', 'JPN', 'AUS', 'TUR', 'EGY', 'RSA', 'USA', 'COL', 'NGA'],
  EURO: ['GER', 'FRA', 'ESP', 'ENG', 'ITA', 'POL', 'NED', 'POR', 'SWE', 'ROU'],
  CAN: ['MAR', 'EGY', 'RSA', 'SEN', 'CIV', 'ALG', 'NGA', 'GHA', 'CMR', 'TUN'],
  ASIE: ['JPN', 'KOR', 'AUS', 'QAT', 'UAE', 'CHN', 'IRN', 'UZB', 'IND', 'THA'],
  GOLD: ['USA', 'MEX', 'CAN'],
  COPA: ['ECU', 'BRA', 'COL', 'ARG', 'CHI', 'USA', 'PER', 'URU'],
  OFC: ['NZL', 'FIJ', 'SOL', 'TAH'],
};

/* ---------- Coupe du monde ---------- */
/** Places directes par confédération, hôtes compris ; barrages intercontinentaux : huit équipes, deux places. */
export const QUOTAS = { AFC: 8, CAF: 9, CONCACAF: 6, CONMEBOL: 6, OFC: 1, UEFA: 16 };
export const BARRAGISTES = { AFC: 1, CAF: 2, CONCACAF: 1, CONMEBOL: 2, OFC: 1, UEFA: 1 };
export const DATES_TOURNOIS = {
  'CDM-2030': ['2030-06-08', '2030-07-21'],
  'EURO-2028': ['2028-06-09', '2028-07-09'],
  'COPA-2028': ['2028-06-09', '2028-07-09'],
  'CAN-2027': ['2027-06-19', '2027-07-17'],
  'GOLD-2027': ['2027-06-17', '2027-07-11'],
  'ASIE-2027': ['2027-12-23', '2028-01-21'],
  'OFC-2028': ['2028-07-03', '2028-07-16'],
};

/* ---------- Tirages officiels ---------- */
const lire = (t) => t.split(' | ').map((g) => g.split(' '));
export const LIGUE_NATIONS_2026 = {
  A: lire('ITA BEL TUR FRA | NED GER SRB GRE | CZE CRO ENG ESP | NOR DEN POR WAL'),
  B: lire('SVN SCO MKD SUI | GEO NIR HUN UKR | AUT ISR KOS IRL | POL BIH SWE ROU'),
  C: lire('SMR FIN ALB BLR | ARM LVA MNE CYP | FRO KAZ SVK MDA | BUL LUX ISL EST'),
  D: lire('AND MLT GIB | LIE LTU AZE'),
};
/**
 * Éliminatoires de l'Euro 2028, groupes A à L. « W1 » et « L1 » : vainqueur et perdant de l'affiche 1 de Ligue des nations,
 * seules places que le tirage officiel laissait ouvertes.
 */
export const EURO_2028 = lire(
  'W1 CZE POL FRO | L1 IRL MKD ARM | W3 SVN ISL BUL | L2 SRB ISR EST | W2 SWE ROU BLR | W4 WAL GEO CYP | L3 NIR MNE LUX LTU | GRE HUN UKR KAZ LIE | L4 TUR SVK SMR AZE | DEN SUI SCO LVA MLT | ITA BIH ALB FIN AND | CRO AUT KOS MDA GIB',
);
export const AFFICHES_2027 = lire('FRA ESP | ENG NOR | POR NED | GER BEL');
export const CAN_2027 = lire(
  'MAR GAB NIG LES | EGY ANG MWI SSD | CIV GHA GAM SOM | RSA GUI KEN ERI | COD EQG SLE ZIM | BFA BEN MTN CTA | CMR COM NAM CGO | TUN UGA LBY BOT | ALG ZAM TOG BDI | SEN MOZ SDN ETH | MLI CPV RWA LBR | NGA MAD TAN GNB',
);
export const ASIE_2027 = lire(
  'KSA KUW OMA PLE | UZB BHR PRK JOR | IRN SYR KGZ CHN | AUS TJK IRQ SGP | KOR UAE VIE YEM | JPN QAT THA IDN',
);
/** Ligue A 2026-2027 de la Concacaf, sans les territoires hors FIFA. Les quatre premières entrent en quarts. */
export const CONCACAF_A = lire('USA MEX CAN PAN CRC HON JAM HAI CUW GUA TRI SUR SLV NCA DOM')[0];
/** Nations suspendues au départ : aucune sélection russe dans les compétitions UEFA et FIFA. */
export const SUSPENDUES = ['RUS'];

/* ---------- Identités de jeu ---------- */
/** Ce que les supporters et la fédération attendent : famille offensive, puis intransigeance de 0 à 1. */
export const STYLES = {
  ...{ ESP: ['possession', 0.95], NED: ['possession', 0.7], GER: ['transitions', 0.6], BRA: ['possession', 0.6] },
  ...{ ARG: ['possession', 0.5], POR: ['possession', 0.5], ITA: ['equilibre', 0.5], FRA: ['transitions', 0.4] },
  ...{ ENG: ['transitions', 0.4], URU: ['direct', 0.5], CRO: ['possession', 0.5], BEL: ['transitions', 0.4] },
  ...{ JPN: ['possession', 0.7], MEX: ['possession', 0.5], MAR: ['transitions', 0.5], COL: ['possession', 0.4] },
  ...{ KOR: ['transitions', 0.5], SEN: ['transitions', 0.4], IRN: ['direct', 0.4], SUI: ['equilibre', 0.4] },
};
/** Langue de travail principale : sert au choix d'un sélectionneur, jamais à l'interdire. */
export const LANGUES = {
  fra: 'FRA HAI SEN CIV CMR MLI BFA GUI GAB CGO COD BEN TOG NIG CHA CTA COM MAD DJI BEL SUI LUX CAN TAH NCL BDI MTN ALG MAR TUN RWA',
  esp: 'ESP ARG URU PAR CHI COL PER ECU BOL VEN MEX CRC HON SLV GUA NCA PAN CUB DOM PUR EQG',
  por: 'POR BRA ANG MOZ CPV GNB STP TLS',
  ang: 'ENG SCO WAL IRL NIR USA CAN AUS NZL JAM TRI NGA GHA KEN UGA TAN ZAM ZIM RSA GAM SLE LBR IND GIB MLT',
  ger: 'GER AUT SUI LIE',
  ara: 'KSA EGY MAR ALG TUN QAT UAE KUW BHR OMA JOR IRQ SYR LBN LBY YEM PLE SDN',
  ned: 'NED BEL SUR CUW ARU',
};
export const languesDe = (code) => Object.keys(LANGUES).filter((l) => LANGUES[l].split(' ').includes(code));

/* ---------- Grandes rivalités ---------- */
export const RIVALITES = lire(
  'ARG BRA | ENG SCO | GER NED | FRA ITA | ESP POR | MEX USA | KOR JPN | ARG ENG | HAI DOM | ALG MAR | URU ARG | NGA GHA | SRB CRO | IRN IRQ | ESP ITA | FRA GER | HON SLV | SEN CIV',
);

/* ---------- Poste de sélectionneur ---------- */
export const ORDRE = ['aucun', 'C', 'B', 'A', 'PRO'];
/** Diplôme demandé par une fédération, selon son rang mondial. */
export const diplomeRequis = (rang) => (rang <= 60 ? 'PRO' : rang <= 130 ? 'A' : 'B');
