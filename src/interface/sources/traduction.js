/**
 * Traduit le monde de la carrière (src/carriere, centimes, codes de la base) vers ce que les écrans savent lire (euros,
 * codes de l'interface). Lecture seule : le potentiel, l'intérêt et les notes cachées ne passent jamais ici.
 */
import { METIERS, cout, equipe, indemnite, plafondStaff } from '../../carriere/personnel.js';
import { empreinte } from '../../donnees/services/hasard.js';
import * as R from './raccordement.js';
import { basculable, etatSalarial } from '../../carriere/budgets.js';
import { ageDe, ficheDe, statut, valeurDe } from '../../carriere/joueurs.js';
import { etat as etatTransit } from '../../carriere/transit.js';
import { deplacerAnnee } from '../../carriere/monde.js';
import { consignesDe, styleAttaque, styleDefense } from '../../tactique/styles.js';
import { mieuxPlace } from '../../carriere/rivalites.js';
import { ligneCompetition } from '../../carriere/competitions.js';

const euros = R.enEuros;
/** Joueur affiché. Ses qualités ne sont relues que si elles ont changé. */
export function joueur(m, j, ancien = null) {
  let u = ancien;
  if (!u || u.notes !== j.notes) {
    const f = ficheDe(j, m.fiches.get(j.id) ?? null, m.date),
      n = R.joueur(f, null, m.date);
    u = Object.assign(ancien ?? {}, n);
    Object.defineProperty(u, 'notes', { value: j.notes, writable: true, configurable: true, enumerable: false });
  }
  return rafraichir(m, j, u);
}
const vide = (o) => !Object.keys(o).length;
export function rafraichir(m, j, u) {
  Object.assign(u, {
    ...{ clubId: j.clubId, numero: j.numero, age: ageDe(j, m.date), condition: Math.round(j.cond) },
    ...{
      enPret: Boolean(j.pret),
      proprietaireId: j.pret ? j.proprietaireId : null,
      blessure: j.blessure,
      limite: j.reprise?.limite ?? null,
    },
    /* au centre de formation : jeune de la maison, ou joueur du groupe écarté */
    ...{ jeune: j.equipe === 'jeunes', ecarte: Boolean(j.sanction), intransferable: Boolean(j.intransferable) },
    sansSuite: Boolean(j.sansSuite),
    ...{
      transit: etatTransit(j, m.date),
      surListe: j.liste,
      prixListe: euros(j.prixListe ?? null),
      valeur: euros(valeurDe(j, m.date)),
    },
    appel: j.appel ?? null,
    suspendu: vide(j.suspensions) ? null : { ...j.suspensions },
    contrat: j.contrat && {
      ...{
        debut: j.contrat.debut,
        fin: j.contrat.fin,
        salaire: euros(j.contrat.salaire),
        prime: euros(j.contrat.prime),
        primes: Object.fromEntries(Object.entries(j.contrat.primes ?? {}).map(([k, v]) => [k, euros(v)])),
      },
      ...{ liberation: euros(j.contrat.clause) ?? 0, statut: j.contrat.statut ? statut(j.contrat.statut).nom : null },
      statutId: j.contrat.statut,
    },
    pret: j.pret && {
      ...{ fin: j.pret.fin, option: euros(j.pret.option), obligation: Boolean(j.pret.obligation), part: j.pret.part },
      rappel: Boolean(j.pret.rappel),
      ...{ condition: j.pret.condition ?? 0, joues: j.pret.joues ?? 0 },
    },
    /* matchs du championnat des jeunes, tenus à part de ceux du groupe professionnel */
    statsJeunes: j.statsJeunes ?? null,
    minutesClub: j.minutes,
    matchsClub: j.matchsEquipe,
  });
  return u;
}
export const club = (m, c, stades) => {
  const u = R.club(c.fiche, stades);
  return Object.assign(u, { comp: c.ligue, eligible: Boolean(c.ligue) });
};
/** Championnat de la saison en cours, avec ses clubs du moment. */
export function championnat(m, id, nomDe) {
  const e = m.edition(id),
    n = m.annee - 2026,
    d = (x) => deplacerAnnee(x, n);
  return {
    ...R.competition(m.base.championnats.get(id), {
      ...{ ...e, dateDebut: d(e.dateDebut), dateFin: d(e.dateFin), saison: `${m.annee}-${m.annee + 1}` },
      transferts: Object.fromEntries(
        Object.entries(e.transferts ?? {}).map(([k, l]) => [k, l.map((x) => `${+x.slice(0, 4) + n}${x.slice(4)}`)]),
      ),
      clubs: [...m.divisions[id]].sort((a, b) => nomDe(a).localeCompare(nomDe(b), 'fr')),
    }),
  };
}
const ZONES_EUROPE = [
  [1, 8, 'Huitièmes de finale', 'zone-a'],
  [9, 24, 'Barrages', 'zone-b'],
  [25, 36, 'Éliminé', 'zone-r'],
];
export const epreuve = (m, e) => ({
  ...{ id: e.id, nom: e.nom, court: e.nom, pays: R.codePays(e.pays), type: e.type === 'europe' ? 'europe' : 'coupe' },
  ...{
    genre: e.type,
    niveau: null,
    saison: `${m.annee}-${m.annee + 1}`,
    clubs: [...e.clubs, ...(e.contre ? [e.contre] : [])],
  },
  ...{ zones: e.type === 'europe' ? ZONES_EUROPE : [], ...ligneCompetition(e) },
});
const enDetail = (x) => Object.fromEntries(Object.entries(x ?? {}).map(([k, v]) => [k, euros(v)]));
/** Le club dont l'offre dépasse celle-ci : ce que nous savons déjà, rien de plus. */
function concurrentDe(m, o) {
  if (o.sens === 'recue' && o.type === 'Achat' && ['attente', 'contre'].includes(o.statut)) {
    const x = mieuxPlace(m, o);
    return x && { clubId: x.clubId, montant: euros(x.montant) };
  }
  const r = o.sens === 'envoyee' ? o.rival : null;
  return r && o.statut === 'contre' && !r.abandon ? { clubId: r.clubId, montant: euros(r.montant) } : null;
}
/** Le prix plafond, le plancher et la patience de l'autre club restent secrets : ils ne passent pas ici. */
export const offre = (m, o) => ({
  ...{ id: o.id, sens: o.sens, joueurId: o.joueurId, clubId: o.clubId, type: o.type, statut: o.statut, etape: o.etape },
  ...{
    part: o.part ?? 50,
    montant: euros(o.montant),
    bonus: euros(o.bonus),
    option: euros(o.option || null),
    date: o.date,
  },
  ...{ echeance: o.echeance, tour: o.tour, contre: euros(o.contre ?? null), arrivee: o.arrivee ?? null },
  ...{ echangeId: o.echangeId ?? null, optionDemandee: euros(o.optionDemandee ?? null) },
  ...{ clauses: enDetail(o.clauses), contreClauses: o.contreClauses ? enDetail(o.contreClauses) : null },
  ...{ revente: o.revente ?? 0, versements: o.versements ?? 1, condition: o.condition ?? 0, motif: o.motif ?? null },
  ...{ tranches: o.tranches?.map(euros) ?? null, contreTranches: o.contreTranches?.map(euros) ?? null },
  ...{ reponseA: o.reponseA ?? null, rival: concurrentDe(m, o) },
  ...{ reponseLe: o.reponseLe ?? null, accord: Boolean(o.accord), avant: o.avant ?? null, detaille: true },
  voulu: o.voulu
    ? {
        ...{ montant: euros(o.voulu.montant), clauses: enDetail(o.voulu.clauses) },
        revente: o.voulu.revente,
        versements: o.voulu.versements,
        tranches: o.voulu.tranches?.map(euros) ?? null,
      }
    : null,
  historique: o.historique.map((x) => ({
    ...{ date: x.date, par: x.par === 'joueur' ? 'eux' : x.par, joueur: x.par === 'joueur' },
    ...{ montant: euros(x.montant ?? null), bonus: euros(x.bonus ?? 0), texte: x.texte ?? null },
    ...{ revente: x.revente ?? 0, versements: x.versements ?? 1, tranches: x.tranches?.map(euros) ?? null },
  })),
});
export const transfert = (t) => ({
  ...{ id: t.id, joueurId: t.joueurId, date: t.date, de: t.de, vers: t.vers, montant: euros(t.montant), type: t.type },
  saison: `${t.annee}-${t.annee + 1}`,
});
export function finances(m) {
  const c = m.clubs.get(m.moi),
    f = c?.fin;
  if (!f) return null;
  const total = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, euros(v)])),
    debut = `${m.annee}-07`,
    clos = f.mois.filter((x) => x.mois >= debut),
    lignes = Object.entries(f.courant),
    somme = (l) => l.reduce((s, [, v]) => s + v, 0),
    plus = lignes.filter(([, v]) => v > 0),
    moins = lignes.filter(([, v]) => v < 0).map(([k, v]) => [k, -v]),
    /* le mois en cours ne montre que ce qui est déjà encaissé ou payé ; le reste tombe le dernier jour */
    encours = {
      ...{ mois: m.date.slice(0, 7), recettes: Object.fromEntries(plus), depenses: Object.fromEntries(moins) },
      ...{ totalR: somme(plus), totalD: somme(moins), tresorerie: f.caisse, encours: true },
    },
    mois = [...clos, ...(m.date.slice(0, 7) < `${m.annee + 1}-07` ? [encours] : [])].map((x) => ({
      ...{
        mois: `${x.mois}-01`,
        recettes: total(x.recettes),
        depenses: total(x.depenses),
        encours: Boolean(x.encours),
      },
      ...{ totalR: euros(x.totalR), totalD: euros(x.totalD), tresorerie: euros(x.tresorerie) },
    })),
    futurs = m.futurs.filter((x) => x.vers === m.moi).reduce((s, x) => s + (x.salaire ?? 0), 0),
    etat = etatSalarial(m, m.moi);
  return {
    mois,
    tresorerie: euros(f.caisse),
    /* budget restant + dépensé = budget de départ, ventes réinvesties comprises */
    transferts: { initial: euros(f.budget + f.depense), utilise: euros(f.depense), engage: euros(f.engage) },
    salaires: {
      ...{ plafond: euros(f.plafond), utilise: euros(m.masse(m.moi)), engage: euros(futurs) },
      ...{ autorise: euros(etat.autorise), marge: euros(etat.marge), politique: etat.politique },
      saisons: etat.saisons.map((x) => ({ saison: x.saison, montant: euros(x.montant) })),
      ...{ basculable: euros(basculable(m)), demande: f.demandeSalaires ?? null },
      demandable: Math.max(0, euros(Math.round(f.plafond * 0.16))),
    },
    bonus: { aPayer: euros(etat.aPayer), aRecevoir: euros(etat.aRecevoir) },
    echeances: f.echeances.map(([date, v, motif]) => ({ date, montant: euros(v), motif })),
    recettes: total(f.recettes),
    totalR: euros(f.revenus),
    totalD: euros(f.charges + m.masse(m.moi) + cout(m) - equipe(m).reference),
    staff: { cout: euros(cout(m)), plafond: euros(plafondStaff(m)) },
    responsable: equipe(m).membres.find((p) => p.metier === 'finances')?.nom ?? null,
  };
}
const APPARENCES = [
  ['courte', 'longue', 'chignon', 'aucune', 'casquette'],
  ['survetement', 'col', 'chemise'],
];
/** Membre du staff ou candidat, pour l'écran. */
export function membre(m, p) {
  const x = METIERS[p.metier],
    n = empreinte(p.id);
  return {
    ...{ id: p.id, metier: p.metier, nom: p.nom, nationalite: p.nationalite, groupe: x.groupe, fonction: x.nom },
    ...{ role: x.role, clubId: m.moi, age: +m.date.slice(0, 4) - p.naissance, competences: p.competences },
    avatar: {
      ...{ coupe: APPARENCES[0][n % 5], tenue: APPARENCES[1][n % 3], couleur: '#ff4000' },
    },
    contrat: { ...p.contrat, salaire: euros(p.contrat.salaire) },
    indemnite: euros(indemnite(m, p)),
    parcours: null,
  };
}
/** Titres d'avant la carrière que la base connaît pour les coupes. */
export function anciensTitres(m, epreuves, avant) {
  const r = [];
  for (const { id, titres } of epreuves)
    for (const c of m.clubs.values())
      for (const t of titres)
        for (const saison of c.fiche.palmares?.[t] ?? [])
          if (saison < avant && saison >= '2000' && !r.some((x) => x.id === `${id}-${saison}`))
            r.push({ id: `${id}-${saison}`, comp: id, saison, clubId: c.id, finalisteId: null });
  return r;
}
/** Style habituel d'un entraîneur, nommé comme partout ailleurs. */
export const jeu = (coach) => {
  const k = consignesDe(coach.attaque, coach.defense);
  return { attaque: styleAttaque(k).nom, defense: styleDefense(k).nom };
};
