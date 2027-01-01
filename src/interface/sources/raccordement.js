/**
 * Traduit les fiches de la base de données (src/donnees) vers ce que les écrans savent lire.
 * Lecture seule : rien n'est modifié dans la base, et un fait inconnu reste `null`.
 * Montants : centimes dans la base, euros dans les écrans. Salaires : par semaine dans la base, par an à l'écran.
 */
import { ATTRIBUTS, replier } from '../../donnees/configuration/attributs.js';
import { calculerAge } from '../../donnees/services/calculAge.js';
import { moyennes } from '../../donnees/services/calculMoyenne.js';

const POSTES = {
  GK: ['G'],
  RB: ['DD'],
  RWB: ['DD'],
  CB: ['DC'],
  LB: ['DG'],
  LWB: ['DG'],
  DM: ['MDC'],
  CM: ['MC'],
  RM: ['MD'],
  LM: ['MG'],
  AM: ['MOC'],
  RW: ['AD'],
  LW: ['AG'],
  SS: ['BU', 'MOC'],
  ST: ['BU'],
};
/** Codes de pays de la base qui diffèrent de ceux de l'interface. */
const PAYS = { ENG: 'ANG', GER: 'ALL', BRA: 'BRE', DEN: 'DAN', NED: 'PBS', JPN: 'JAP', SWE: 'SUE' };
export const codePays = (c) => (c ? (PAYS[c] ?? c) : null);
/** Chemin inverse : le code de la base pour un pays choisi à l'écran. */
export const codeBase = (c) => Object.keys(PAYS).find((k) => PAYS[k] === c) ?? c ?? null;
/** Le manager de la sauvegarde, avec les codes de pays de la base. */
export const personne = (m) => ({
  ...m,
  ...{ nationalite: codeBase(m.nationalite), ...(m.pays ? { pays: codeBase(m.pays) } : {}) },
});
export const posteDe = (code) => POSTES[code]?.[0] ?? null;
const PIEDS = { D: 'Droit', G: 'Gauche', B: 'Les deux' };
const GROUPES = { technique: 'techniques', physique: 'physiques', mental: 'mentales', gardien: 'gardien' };
const SEMAINES = 52;
export const enEuros = (centimes) => (centimes === null || centimes === undefined ? null : Math.round(centimes / 100));

const clair = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150;
};
const NEUTRE = { principale: '#d9d9d6', seconde: '#bdbdb8', motif: 'uni' };
function tenue(k) {
  if (!k?.maillot) return null;
  const autre = [k.short, k.bas].find((c) => c && c !== k.maillot);
  return { principale: k.maillot, seconde: autre ?? (clair(k.maillot) ? '#111111' : '#ffffff'), motif: 'uni' };
}

/** `stades` : Map identifiant → fiche. L'écusson est un dessin original, sans rapport avec celui du club. */
export function club(c, stades = new Map()) {
  const n = Number(c.id.slice(1)),
    st = stades.get(c.stadeId),
    i = c.identite;
  return {
    id: c.id,
    nom: i.nomCourt,
    officiel: i.nomOfficiel,
    court: i.nomCourt,
    code: i.abreviation ?? i.nomCourt.slice(0, 3).toUpperCase(),
    ville: i.ville,
    pays: codePays(i.pays),
    fondation: i.dateFondation?.slice(0, 4) ?? null,
    stade: st ? { nom: st.nom, capacite: st.capacite } : null,
    tenue: tenue(c.couleurs?.domicile) ?? NEUTRE,
    exterieur: tenue(c.couleurs?.exterieur),
    ecusson: { forme: n % 4, partition: (n >> 2) % 5, sigle: i.abreviation ?? '' },
    comp: c.championnatActuelId,
    entraineurId: c.sportif?.entraineurId ?? null,
    entraineur: null,
    /* un titre de l'année où commence la carrière n'est pas encore gagné */
    titres: (debut) =>
      Object.entries(c.palmares ?? {})
        .map(([nom, saisons]) => ({ nom, saisons: saisons.filter((x) => x < debut.slice(0, 4)) }))
        .filter((t) => t.saisons.length),
    precedentes: Object.entries(c.historiqueDivisions ?? {})
      .map(([saison, x]) => ({ saison, comp: x.championnatId, rang: x.rang, points: x.points, matchs: x.matchs }))
      .sort((a, b) => (a.saison < b.saison ? 1 : -1)),
  };
}

/** Places voisines → une seule zone : [1, 2, 3] devient [1, 3]. */
function zones(e) {
  const l = [],
    ajouter = (places, nom, cls) => {
      for (const p of [...(places ?? [])].sort((a, b) => a - b)) {
        const z = l.at(-1);
        if (z && z[2] === nom && z[1] === p - 1) z[1] = p;
        else l.push([p, p, nom, cls]);
      }
    };
  const q = e.qualificationsEuropeennes,
    m = e.promotions,
    r = e.relegations;
  ajouter(m?.directes, 'Montée', 'zone-a');
  ajouter(m?.barrages, 'Barrages de montée', 'zone-b');
  ajouter(q?.ligueChampions, 'Ligue des champions', 'zone-a');
  ajouter(q?.tourC1, 'Tour préliminaire de Ligue des champions', 'zone-a');
  ajouter(q?.ligueEuropa, 'Ligue Europa', 'zone-b');
  ajouter(q?.conference, 'Ligue Conférence', 'zone-b');
  ajouter(r?.barrages, 'Barrages de maintien', 'zone-b');
  ajouter(r?.directes, 'Relégation', 'zone-r');
  return l;
}
export const competition = (c, e) => ({
  id: c.id,
  nom: c.nomCourt,
  court: c.nomCourt,
  pays: codePays(c.pays),
  type: 'championnat',
  niveau: c.niveau,
  saison: e.saison,
  clubs: [...e.clubs],
  zones: zones(e),
  points: e.points,
  departage: e.departage,
  journees: e.nombreJournees,
  debut: e.dateDebut,
  fin: e.dateFin,
  marche: e.transferts,
});

/** Une année seule reste une année ; une fin de contrat connue à l'année est placée au 30 juin, fin habituelle. */
const finContrat = (d) => (d ? (/^\d{4}$/.test(d) ? `${d}-06-30` : d) : null);
export function joueur(j, contrat, date) {
  const i = j.identite,
    p = j.profilSportif,
    [poste, ...autres] = POSTES[p.postePrincipal] ?? ['MC'],
    postes = [...new Set([...autres, ...(p.postesSecondaires ?? []).flatMap((x) => POSTES[x] ?? [])])];
  return {
    id: j.id,
    nom: i.nomUsuel,
    court: i.nom && i.nomUsuel.endsWith(i.nom) ? i.nom : i.nomUsuel,
    clubId: j.clubActuelId,
    proprietaireId: j.enPret ? j.clubProprietaireId : null,
    enPret: Boolean(j.enPret),
    jeune: false,
    numero: p.numero,
    poste,
    autresPostes: postes.filter((x) => x !== poste),
    /* pour la note au poste : les mêmes données que le calcul sportif */
    posteBase: p.postePrincipal,
    secondaires: p.postesSecondaires ?? [],
    notes: j.caracteristiques ? replier(j.caracteristiques) : null,
    age: calculerAge(i.dateNaissance, date),
    naissance: i.dateNaissance,
    nationalite: codePays(i.nationalites?.[0]),
    pied: PIEDS[i.piedFort] ?? null,
    taille: i.tailleCm,
    attributs: Object.fromEntries(
      Object.entries(GROUPES)
        .filter(([g]) => g !== 'gardien' || p.postePrincipal === 'GK')
        .map(([g, f]) => [
          g,
          Object.fromEntries(
            Object.entries(ATTRIBUTS[f]).map(([k, nom]) => [nom, j.caracteristiques?.[f]?.[k] ?? null]),
          ),
        ]),
    ),
    /* MOY : la même note entière sur tous les écrans ; `null` si elle ne peut pas être calculée */
    moy: p.moyenne ?? null,
    moyennes: j.caracteristiques ? moyennes(replier(j.caracteristiques), p.postePrincipal) : null,
    niveau: p.moyenne ?? null,
    condition: null,
    blessure: null,
    suspendu: null,
    surListe: false,
    valeur: enEuros(j.valeur?.estimeeMoteur),
    contrat: contrat && {
      debut: contrat.dateDebut,
      fin: finContrat(contrat.dateExpiration),
      salaire:
        contrat.salaireHebdoEstime === null || contrat.salaireHebdoEstime === undefined
          ? null
          : enEuros(contrat.salaireHebdoEstime * SEMAINES),
    },
  };
}

/** Finances annuelles simulées par le jeu : pas encore de comptes mois par mois. */
export function finances(c) {
  const f = c.financesSimulees;
  if (!f) return null;
  return {
    mois: null,
    tresorerie: enEuros(f.tresorerie),
    transferts: { initial: enEuros(f.budgetTransferts), utilise: 0, engage: 0 },
    salaires: { plafond: enEuros(f.budgetSalarial), utilise: enEuros(f.masseSalariale), engage: 0 },
    recettes: {
      Billetterie: enEuros(f.billetterie),
      'Droits télévisés': enEuros(f.droitsTele),
      Sponsors: enEuros(f.sponsoring),
      Commerce: enEuros(f.commercial),
    },
    totalR: enEuros(f.revenus),
    totalD: enEuros(f.depenses),
  };
}

/** Dates connues du championnat : reprise, fin et marché des transferts. Aucune rencontre n'est inventée. */
export function evenements(comp) {
  const l = [
    [comp.debut, `Début de saison : ${comp.nom}`, 'club', 'faFlag'],
    [comp.fin, `Fin de saison : ${comp.nom}`, 'club', 'faFlagCheckered'],
  ];
  for (const [ouverture, fermeture] of Object.values(comp.marche ?? {})) {
    l.push([ouverture, 'Ouverture du marché des transferts', 'transfert', 'faRightLeft']);
    l.push([fermeture, 'Fermeture du marché des transferts', 'transfert', 'faRightLeft']);
  }
  return l
    .filter(([d]) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? ''))
    .map(([date, titre, type, ic], i) => ({ id: `${comp.id}-${i}`, date, titre, type, ic }));
}

/** Champion et deuxième des saisons passées, d'après le classement final de chaque club. */
export function palmares(clubs, comps, avant) {
  const r = new Map();
  for (const c of clubs)
    for (const p of c.precedentes) {
      if (p.saison >= avant || p.rang > 2 || !comps.some((x) => x.id === p.comp)) continue;
      const k = `${p.comp}-${p.saison}`;
      if (!r.has(k)) r.set(k, { id: k, comp: p.comp, saison: p.saison, clubId: null, finalisteId: null });
      r.get(k)[p.rang === 1 ? 'clubId' : 'finalisteId'] = c.id;
    }
  return [...r.values()].filter((p) => p.clubId).sort((a, b) => (a.saison < b.saison ? 1 : -1));
}

/** Lignes réelles des saisons passées, regroupées par saison et par club. */
export function saisons(lignes, avant) {
  const r = new Map(),
    plus = (a, b) => (b === null || b === undefined ? a : (a ?? 0) + b);
  for (const l of lignes) {
    if (l.saison >= avant) continue;
    const k = `${l.saison}|${l.clubId ?? l.clubNom}`;
    if (!r.has(k))
      r.set(k, {
        saison: l.saison,
        clubId: l.clubId,
        clubNom: l.clubNom,
        matchs: null,
        buts: null,
        passes: null,
        note: null,
      });
    const x = r.get(k);
    x.matchs = plus(x.matchs, l.matchs);
    x.buts = plus(x.buts, l.buts);
    x.passes = plus(x.passes, l.passesDecisives);
  }
  return [...r.values()].sort((a, b) => (a.saison < b.saison ? 1 : -1));
}
const TYPES = {
  transfert: 'Transfert',
  pret: 'Prêt',
  'retour de pret': 'Retour de prêt',
  libre: 'Libre',
  formation: 'Formation',
  inconnu: 'Non précisé',
};
export const transfert = (t) => ({
  id: t.id,
  joueurId: t.joueurId,
  date: t.date,
  de: t.deClubId,
  vers: t.versClubId,
  montant: enEuros(t.montant),
  type: TYPES[t.type] ?? 'Transfert',
});
