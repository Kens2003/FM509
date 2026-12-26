import { VERSION_SCHEMA, champ } from './commun.js';

/** Compteurs d'une ligne de statistiques. null = inconnu, 0 = zéro constaté. */
export const COMPTEURS = {
  matchs: 'Matchs disputés',
  titularisations: 'Titularisations',
  entrees: 'Entrées en jeu',
  minutes: 'Minutes jouées',
  buts: 'Buts',
  passesDecisives: 'Passes décisives',
  penaltysMarques: 'Penaltys marqués',
  penaltysManques: 'Penaltys manqués',
  tirs: 'Tirs',
  tirsCadres: 'Tirs cadrés',
  xg: 'Buts attendus',
  xa: 'Passes décisives attendues',
  passes: 'Passes tentées',
  passesReussies: 'Passes réussies',
  dribblesReussis: 'Dribbles réussis',
  occasionsCreees: 'Occasions créées',
  duelsGagnes: 'Duels gagnés',
  tacles: 'Tacles réussis',
  interceptions: 'Interceptions',
  fautes: 'Fautes commises',
  fautesSubies: 'Fautes subies',
  jaunes: 'Cartons jaunes',
  rouges: 'Cartons rouges',
  arrets: 'Arrêts',
  butsEncaisses: 'Buts encaissés',
  matchsSansEncaisser: 'Matchs sans but encaissé',
};

export const SCHEMA_STATISTIQUE = {
  nom: 'statistique',
  version: VERSION_SCHEMA,
  champs: {
    joueurId: champ('id:joueur', 'Joueur', 'calculated', { obligatoire: true }),
    origine: champ('texte', 'reelle (historique) ou simulee (carrière) : jamais mélangées', 'calculated', {
      valeurs: ['reelle', 'simulee'],
      obligatoire: true,
    }),
    saison: champ('texte', 'Saison (AAAA-AAAA, ou AAAA pour une année civile)', 'verified', { obligatoire: true }),
    clubId: champ('id:club', 'Club'),
    clubNom: champ('texte', 'Nom du club dans la source'),
    competition: champ('texte', 'Championnat, coupe nationale, coupe de la ligue, Europe, autre, total'),
    competitionNom: champ('texte', 'Nom de la compétition dans la source'),
    ...Object.fromEntries(
      Object.entries(COMPTEURS).map(([k, d]) => [
        k,
        champ(k === 'xg' || k === 'xa' ? 'nombre' : 'entier', d, 'verified', { min: 0 }),
      ]),
    ),
    noteMoyenne: champ('nombre', 'Note moyenne sur 10', 'calculated', { min: 0, max: 10 }),
  },
};

/** Additionne des lignes. Un compteur inconnu partout reste null : zéro et inconnu ne se confondent pas. */
export function additionner(lignes) {
  const r = {};
  for (const k of Object.keys(COMPTEURS)) {
    const v = lignes.map((l) => l[k]).filter((x) => x !== null && x !== undefined);
    r[k] = v.length ? Math.round(v.reduce((s, x) => s + x, 0) * 1000) / 1000 : null;
  }
  const notees = lignes.filter((l) => l.noteMoyenne != null && l.matchs);
  const n = notees.reduce((s, l) => s + l.matchs, 0);
  r.noteMoyenne = n ? Math.round((notees.reduce((s, l) => s + l.noteMoyenne * l.matchs, 0) / n) * 100) / 100 : null;
  return r;
}
