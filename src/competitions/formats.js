/**
 * Compétitions hors championnat : formats, dates et sources, édition par édition. Données fixes, jamais modifiées en
 * jeu. Les coupes nationales ne réunissent que les clubs des deux premières divisions du jeu : un tour préliminaire
 * ramène le tableau à 32. Les dates européennes sont celles de l'UEFA pour 2026-2027, relevées le 26 décembre 2026.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';

export const EUROPE = ['UCL', 'UEL', 'UECL'];
export const SOURCES = {
  europe: 'uefa.com, dates et chapeaux 2026-2027, consultés le 26 décembre 2026',
  coupes: 'formats adaptés par le jeu : seuls les clubs des deux premières divisions y participent',
};
const phase = (l) => l.map((date, i) => ({ nom: `Journée ${i + 1}`, date }));
/** `date` : premier jour du tour. `etale` : nombre de jours sur lesquels les rencontres peuvent être réparties. */
export const FORMATS_EUROPE = {
  UCL: {
    nom: 'Ligue des champions',
    chapeaux: 4,
    parChapeau: 2,
    etale: 2,
    journees: phase([
      '2026-09-08',
      '2026-10-13',
      '2026-10-20',
      '2026-11-03',
      '2026-11-24',
      '2026-12-08',
      '2027-01-19',
      '2027-01-27',
    ]),
    tours: [
      ['Barrages', '2027-02-16', '2027-02-23'],
      ['Huitièmes de finale', '2027-03-09', '2027-03-16'],
      ['Quarts de finale', '2027-04-06', '2027-04-13'],
      ['Demi-finales', '2027-04-27', '2027-05-04'],
      ['Finale', '2027-06-05'],
    ],
  },
  UEL: {
    nom: 'Ligue Europa',
    chapeaux: 4,
    parChapeau: 2,
    etale: 1,
    journees: phase([
      '2026-09-17',
      '2026-10-15',
      '2026-10-22',
      '2026-11-05',
      '2026-11-26',
      '2026-12-10',
      '2027-01-21',
      '2027-01-28',
    ]),
    tours: [
      ['Barrages', '2027-02-18', '2027-02-25'],
      ['Huitièmes de finale', '2027-03-11', '2027-03-18'],
      ['Quarts de finale', '2027-04-08', '2027-04-15'],
      ['Demi-finales', '2027-04-29', '2027-05-06'],
      ['Finale', '2027-05-26'],
    ],
  },
  UECL: {
    nom: 'Ligue Conférence',
    chapeaux: 6,
    parChapeau: 1,
    etale: 1,
    journees: phase(['2026-10-15', '2026-10-22', '2026-11-05', '2026-11-26', '2026-12-10', '2026-12-17']),
    tours: [
      ['Barrages', '2027-02-18', '2027-02-25'],
      ['Huitièmes de finale', '2027-03-11', '2027-03-18'],
      ['Quarts de finale', '2027-04-08', '2027-04-15'],
      ['Demi-finales', '2027-04-29', '2027-05-06'],
      ['Finale', '2027-06-02'],
    ],
  },
};
const COUPE = [
  ['Tour préliminaire', '2026-09-16'],
  ['Seizièmes de finale', '2026-10-28'],
  ['Huitièmes de finale', '2026-12-02'],
  ['Quarts de finale', '2027-02-03'],
];
/** `aussi` : noms de la même compétition dans le palmarès de la base. */
export const COUPES = [
  {
    id: 'K-ENG',
    pays: 'ENG',
    nom: 'FA Cup',
    aussi: ['FA Cup'],
    tours: [...COUPE, ['Demi-finales', '2027-04-21'], ['Finale', '2027-05-19']],
  },
  {
    id: 'K-ENG2',
    pays: 'ENG',
    nom: 'Coupe de la Ligue anglaise',
    aussi: ['Football League Cup / EFL Cup'],
    secondaire: true,
    tours: [
      ['Tour préliminaire', '2026-08-26'],
      ['Seizièmes de finale', '2026-09-02'],
      ['Huitièmes de finale', '2026-11-18'],
      ['Quarts de finale', '2026-12-23'],
      ['Demi-finales', '2027-01-06', '2027-01-13'],
      ['Finale', '2027-02-10'],
    ],
  },
  {
    id: 'K-ESP',
    pays: 'ESP',
    nom: 'Copa del Rey',
    aussi: ['Copa del Rey'],
    tours: [...COUPE, ['Demi-finales', '2027-02-10', '2027-03-03'], ['Finale', '2027-04-21']],
  },
  {
    id: 'K-FRA',
    pays: 'FRA',
    nom: 'Coupe de France',
    aussi: ['Coupe de France'],
    tours: [...COUPE, ['Demi-finales', '2027-04-21'], ['Finale', '2027-05-19']],
  },
  {
    id: 'K-ITA',
    pays: 'ITA',
    nom: 'Coppa Italia',
    aussi: ['Coppa Italia'],
    tours: [...COUPE, ['Demi-finales', '2027-03-03', '2027-04-21'], ['Finale', '2027-05-19']],
  },
  {
    id: 'K-GER',
    pays: 'GER',
    nom: 'DFB-Pokal',
    aussi: ['DFB-Pokal'],
    tours: [...COUPE, ['Demi-finales', '2027-04-21'], ['Finale', '2027-05-19']],
  },
];
/** Supercoupes : deux clubs l'été, ou quatre en janvier. Sans prolongation, sauf mention contraire. */
export const SUPERCOUPES = [
  { id: 'S-ENG', pays: 'ENG', nom: 'Community Shield', tours: [['Finale', '2026-08-09']] },
  { id: 'S-FRA', pays: 'FRA', nom: 'Trophée des champions', tours: [['Finale', '2026-08-08']] },
  { id: 'S-GER', pays: 'GER', nom: 'Supercoupe d’Allemagne', tours: [['Finale', '2026-08-22']] },
  {
    id: 'S-ESP',
    pays: 'ESP',
    nom: 'Supercopa de España',
    tours: [
      ['Demi-finales', '2027-01-06'],
      ['Finale', '2027-01-13'],
    ],
  },
  {
    id: 'S-ITA',
    pays: 'ITA',
    nom: 'Supercoppa Italiana',
    tours: [
      ['Demi-finales', '2027-01-06'],
      ['Finale', '2027-01-13'],
    ],
  },
  { id: 'S-EUR', pays: 'EUR', nom: 'Supercoupe d’Europe', tours: [['Finale', '2026-08-12']] },
];

/**
 * Repos d'hiver de chaque championnat : `treve`, premier et dernier samedi possibles sans match ; `centre`, où va un
 * éventuel week-end libre ; `fetes`, journée entre Noël et le Nouvel An. Reprises de 2026-2027 publiées par les ligues pour
 * les cinq premières divisions et la 2. Bundesliga ; les autres deuxièmes divisions suivent une règle du jeu.
 */
export const TREVES_HIVER = {
  'ENG-1': { centre: '02-13', fetes: true },
  'ENG-2': { centre: '02-13', fetes: true },
  'ESP-1': { treve: ['12-22', '12-31'] },
  'ESP-2': { treve: ['12-22', '12-31'] },
  'FRA-1': { treve: ['12-21', '12-31'], centre: '02-13' },
  'FRA-2': { treve: ['12-20', '01-04'], centre: '02-13' },
  'ITA-1': { treve: ['12-24', '12-30'] },
  'ITA-2': { treve: ['12-31', '01-13'] },
  'GER-1': { treve: ['12-21', '01-07'] },
  'GER-2': { treve: ['12-21', '01-14'], centre: '02-13' },
};

const ANNEE = 2026;
/** Même jour de la semaine, saison `debut` (année de départ). */
export const decaler = (date, debut) => ajouterJours(date, 364 * (debut - ANNEE) + (debut - ANNEE > 4 ? 7 : 0));
/** Milieux de semaine (lundi) déjà pris par l'Europe ou par les coupes d'un pays : les championnats les évitent. */
export function semainesPrises(debut, pays, division) {
  const lundi = (d) => {
      /* 2026-06-29 est un lundi */
      const n = ((jours(d) % 7) + 7) % 7;
      return ajouterJours(d, -n);
    },
    r = new Set(),
    prendre = (tours) => {
      for (const [, ...dates] of tours) for (const d of dates) r.add(lundi(decaler(d, debut)));
    };
  if (division === 1)
    for (const f of Object.values(FORMATS_EUROPE)) {
      prendre(f.journees.map((j) => [j.nom, j.date]));
      prendre(f.tours);
    }
  for (const c of [...COUPES, ...SUPERCOUPES]) if (c.pays === pays) prendre(c.tours);
  return r;
}
const jours = (d) => joursEntre('2026-06-29', d);

/** Participants connus de 2026-2027, dans l'ordre des chapeaux. Les clubs des dix championnats gardent leur fiche. */
export const PARTICIPANTS_2026 = {
  UCL: [
    'Paris Saint-Germain|Bayern Munich|Real Madrid|Liverpool|Inter Milan|Manchester City|Arsenal|Barcelona|Atlético Madrid',
    'Borussia Dortmund|Roma|C000233|Aston Villa|C000380|Manchester United|C000240|Real Betis|C000243',
    'C000224|Lille|C001109|Napoli|RB Leipzig|Villarreal|C000517|C000596|C001222',
    'C000458|C001345|VfB Stuttgart|C000785|C000313|Como|Lens|C001243|C002586',
  ],
  UEL: [
    'Bayer Leverkusen|C000267|Juventus|AC Milan|Lyon|C000306|C000509|Real Sociedad|Marseille',
    'C000400|C002598|C090001|C000215|C000443|C000349|C001052|Rennes|C000271',
    'C000532|C001229|Crystal Palace|Bournemouth|Sunderland|C002205|C002564|C001282|Celta Vigo',
    'TSG Hoffenheim|C000290|C001580|C001417|C000515|C090002|C000451|C001403|C003636',
  ],
  UECL: [
    'Atalanta|C000511|C000225|SC Freiburg|Monaco|C000732',
    'C000634|C000320|C000632|C000959|C001274|Brighton & Hove Albion',
    'C002204|Getafe|C001276|C000238|C090003|C090004',
    'C000261|C001614|C000371|C000599|C000784|C002182',
    'C002237|C000540|C002601|C000431|C001107|C090005',
    'C002825|C002256|C002823|C000767|C090006|C002887',
  ],
};
