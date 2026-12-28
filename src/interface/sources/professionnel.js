/**
 * La carrière du manager, traduite pour les écrans : montants en euros, noms en clair, raisons des refus. Aucune règle
 * ici : tout vient de src/carriere/manager/.
 */
import * as carriere from '../../carriere/manager/index.js';
import * as K from '../../carriere/manager/reglages.js';
import * as tours from '../../carriere/manager/tours.js';
import * as C from '../../carriere/competitions.js';
import { eurosExacts } from '../../carriere/vie.js';
import { codePays } from './raccordement.js';
import { joursEntre } from '../../donnees/services/calculAge.js';

const {
  agent,
  compte,
  contrat,
  eligibilite,
  emplois,
  engagements,
  etudes,
  libre,
  parcours,
  patrimoine,
  personne,
  reputation,
} = carriere;
const CENT = 100,
  /* au centime : un compte personnel ne s'arrondit pas */
  eur = (v) => (v === null || v === undefined ? null : v / CENT),
  /* une promesse chiffrée se lit déjà en clair dans son texte */
  MONTANTS = ['salaire', 'reference', 'budget'];
export const SORTIES = {
  licencie: 'Fin de contrat décidée par le club',
  demission: 'Démission',
  parti: 'Départ vers un autre club',
  terme: 'Contrat arrivé à son terme',
  retrait: 'Club sorti des championnats du jeu',
};
export const ISSUES = {
  ...{ signe: 'Contrat signé', refus: 'Refusé par vous', non: 'Refusé par le club', rupture: 'Discussions rompues' },
  ...{ perime: 'Sans réponse de votre part', pourvu: 'Poste pourvu', retire: 'Fermé après votre décision' },
  diplome: 'Diplôme insuffisant',
};
const conditions = (o) =>
  o && {
    ...o,
    ...Object.fromEntries(MONTANTS.map((k) => [k, eur(o[k])])),
    primes: { europe: eur(o.primes.europe), titre: eur(o.primes.titre) },
  };
/** Conditions saisies en euros, rendues en centimes. Un champ absent garde sa valeur. */
const termes = (x) => ({
  ...x,
  ...Object.fromEntries(MONTANTS.filter((k) => x[k] !== undefined).map((k) => [k, Math.round(x[k] * CENT)])),
  ...(x.primes
    ? { primes: Object.fromEntries(Object.entries(x.primes).map(([k, v]) => [k, Math.round(v * CENT)])) }
    : {}),
});
/** Une réputation en un mot : les écrans ne prétendent pas à plus de précision que nécessaire. */
export const motReputation = (v) =>
  v >= 80 ? 'Exceptionnelle' : v >= 65 ? 'Forte' : v >= 45 ? 'Établie' : v >= 25 ? 'Naissante' : 'Presque inconnue';
export const motCompetence = (v) =>
  v >= 80 ? 'Expert' : v >= 65 ? 'Très bon' : v >= 50 ? 'Bon' : v >= 35 ? 'Correct' : 'À travailler';

/** Rang, objectif et dernières saisons d'un club, pour juger un poste. */
function situation(m, c) {
  const cl = c.ligue ? C.classementDe(m, c.ligue) : [],
    i = cl.findIndex((x) => x.clubId === c.id);
  return { rang: cl[i]?.mj ? i + 1 : null, sur: cl.length, joues: cl[i]?.mj ?? 0 };
}
const poste = (m, c) => {
  const x = emplois.regarder(m, c);
  return { ...x, ...situation(m, c), salaire: x.salaire.map(eur), budget: eur(x.budget) };
};
const CHANCES = ['Bonnes', 'Moyennes', 'Faibles'];
/** Les postes à portée d'abord, les bancs que le diplôme ferme à la fin. */
export const opportunites = (m, l) =>
  l
    .map((o) => ({
      ...{ ...o, ...situation(m, m.clubs.get(o.clubId)), salaire: o.salaire.map(eur), budget: eur(o.budget) },
    }))
    .sort(
      (a, b) =>
        Boolean(a.acces.refus) - Boolean(b.acces.refus) || CHANCES.indexOf(a.chances) - CHANCES.indexOf(b.chances),
    );

/** Les dossiers ouverts puis clos, chacun prêt à lire. */
/** Un tour en euros. Les tours d'avant la V1.1 n'ont que la date, l'issue et le motif : `detail` reste nul. */
function lireTour(t, initiale, clauses) {
  const x = tours.comparer(t, initiale, clauses),
    CHAMPS = ['initiale', 'avant', 'demande', 'reponse', 'ecart'];
  return {
    ...{ date: t.date, issue: t.issue, motif: t.motif, patience: t.patience ?? null, echeance: t.echeance ?? null },
    detail: x && {
      ...x,
      lignes: x.lignes.map((l) =>
        l.genre === 'argent' ? { ...l, ...Object.fromEntries(CHAMPS.map((k) => [k, eur(l[k])])) } : l,
      ),
    },
  };
}
export function lireEmplois(m) {
  return m.carriere.emplois.map((d) => {
    const c = m.clubs.get(d.clubId),
      ouvert = d.etape !== 'clos';
    return {
      ...{ id: d.id, clubId: d.clubId, date: d.date, etape: d.etape, nomEtape: emplois.ETAPES[d.etape] },
      ...{ echeance: d.echeance, origine: emplois.nomOrigine(d), confidentiel: Boolean(d.confidentiel) },
      ...{ issue: d.issue ? ISSUES[d.issue] : null, motif: d.motif ?? null, fin: d.fin ?? null },
      ...{ offre: conditions(d.offre), base: conditions(d.base), montree: Boolean(d.montree) },
      tours: (d.tours ?? []).map((t) => lireTour(t, d.base)),
      patience: d.patience ?? null,
      toursRestants: Math.max(0, K.TOURS_MAX - (d.tours?.length ?? 0)),
      questions: d.questions ? emplois.vueEntretien(m, d) : [],
      club: ouvert && c?.ligue ? poste(m, c) : null,
      promesses: ouvert
        ? emplois.promesses(m, d).map((x) => ({ texte: engagements.texteDe(x), saison: `${x.annee}-${x.annee + 1}` }))
        : [],
    };
  });
}
const mandat = (x) => ({
  ...x,
  sortie: x.sortie ? SORTIES[x.sortie] : null,
  ...{ brut: eur(x.brut), net: eur(x.net), contrat: { ...x.contrat, salaire: eur(x.contrat.salaire) } },
  mj: x.v + x.n + x.d,
});
/** Qui paie une formation. Les parts ne sont connues que depuis qu'elles s'enregistrent. */
function payeurs(m, { clubId, parts = {} }) {
  const club = m.clubs.get(clubId)?.nom ?? 'Club',
    l = [
      ['moi', 'vous'],
      ['bourse', 'une bourse'],
      ['club', club],
    ].filter(([k]) => parts[k]);
  if (l.length > 1) return l.map(([k, n]) => `${n}, ${eurosExacts(parts[k])}`).join(' ; ');
  return clubId ? club : 'vous';
}
/** La demande faite au club : sa réponse, ce qu'elle engage, et ce qui empêche de l'accepter aujourd'hui. */
function demandeDe(m, d) {
  if (!d) return null;
  const o = d.offre;
  return {
    ...{ id: d.id, etat: d.etat, reponseLe: d.reponseLe, motif: d.motif ?? null, echeance: d.echeance ?? null },
    ...{ nom: etudes.catalogue[d.id].nom, cout: eur(etudes.catalogue[d.id].cout), facteurs: d.facteurs ?? [] },
    offre: o ? { type: o.type, club: eur(o.club), moi: eur(o.moi), finContrat: o.finContrat ?? null } : null,
    refus: d.etat === 'condition' ? etudes.refusAccepter(m) : null,
  };
}
/** Pourquoi une inscription est possible ou non, pour chaque formation et chaque payeur. */
function formations(m) {
  const { etudes: e, personne: p } = m.carriere,
    lire = ([id, x]) => ({
      ...{ id, nom: x.nom, mois: x.mois, cout: eur(x.cout), gains: etudes.gainsEnMots(x), langue: Boolean(x.langue) },
      ...{
        diplome: Object.hasOwn(K.DIPLOMES, id),
        acces: eligibilite.DEBOUCHES[id] ?? null,
        avant: x.avant ? K.DIPLOMES[x.avant].nom : null,
      },
      ...{ faite: e.finies.filter((y) => y.id === id).length, acquis: p.diplome === id },
      /* le choix de la langue vient ensuite : on contrôle le reste avec une langue encore à apprendre */
      refus: Object.fromEntries(
        ['moi', 'club', 'bourse'].map((payeur) => [
          payeur,
          etudes.refus(m, {
            ...{ id, payeur },
            langue: x.langue ? Object.keys(K.LANGUES).find((k) => (p.langues[k] ?? 0) < 3) : undefined,
          }),
        ]),
      ),
    }),
    suivi = (x) => ({
      ...x,
      nom: etudes.catalogue[x.id].nom + (x.langue ? ` : ${K.LANGUES[x.langue].toLowerCase()}` : ''),
      payeur: payeurs(m, x),
      part: Math.min(100, Math.round((100 * joursEntre(x.debut, m.date)) / joursEntre(x.debut, x.fin))),
    });
  return {
    catalogue: Object.entries(etudes.catalogue).map(lire),
    enCours: e.enCours.map(suivi),
    finies: [...e.finies].reverse().map(suivi),
    demande: demandeDe(m, e.demande),
    langues: Object.entries(K.LANGUES)
      .filter(([k]) => (p.langues[k] ?? 0) < 3)
      .map(([id, nom]) => ({ id, nom })),
    rembourser: eur(m.moi ? etudes.aRembourser(m) : 0),
    bourse: eur(etudes.bourseDuJour(m)),
  };
}
/** Diplôme détenu, postes qu'il ouvre et étape suivante. */
function diplomes(m, suivis) {
  const { diplome } = m.carriere.personne,
    id = patrimoine.prochain(diplome),
    { DEBOUCHES } = eligibilite;
  return {
    ...{ suivie: eligibilite.suivie(m), ouvert: eligibilite.peutTravailler(m), acces: DEBOUCHES[diplome] },
    suivant: id && { id, nom: K.DIPLOMES[id].nom, acces: DEBOUCHES[id], mois: K.DIPLOMES[id].mois },
    enCours: suivis.find((x) => Object.hasOwn(K.DIPLOMES, x.id)) ?? null,
  };
}
/** Ce que coûterait le prochain diplôme en s'inscrivant aujourd'hui, au rythme actuel. En centimes : une estimation. */
function estimer(m) {
  const { personne: p, compte: c, bourse } = m.carriere,
    v = compte.previsions(m);
  return patrimoine.estimer(m.date, {
    ...{ solde: c.solde, train: c.train, depuis: c.depuis, recu: v.net - v.agent },
    ...{ diplome: p.diplome, origine: p.origine, enPoste: Boolean(m.moi), deja: Boolean(bourse) },
  });
}
/** Tout ce que l'espace professionnel affiche. */
export function lirePro(m) {
  const { personne: p, compte: c, reputation: r } = m.carriere,
    k = m.poste.contrat,
    v = compte.previsions(m),
    enCours = parcours.enCours(m),
    etudie = formations(m),
    d = emplois.coutDepart(m);
  return {
    personne: {
      ...p,
      ...{ age: personne.ageDuManager(m), pays: codePays(p.pays), nationalite: codePays(p.nationalite) },
      ...{ origine: K.ORIGINES[p.origine]?.nom ?? null, personnalite: K.PERSONNALITES[p.personnalite]?.[0] ?? null },
      philosophie: K.PHILOSOPHIES[p.philosophie]?.[0] ?? null,
      diplome: K.DIPLOMES[p.diplome]?.nom ?? 'Aucun diplôme',
      langues: Object.entries(p.langues)
        .sort((a, b) => b[1] - a[1])
        .map(([id, n]) => ({ nom: K.LANGUES[id], niveau: K.MAITRISES[n] })),
    },
    competences: Object.entries(K.COMPETENCES).map(([id, [nom, effet]]) => {
      const n = m.carriere.competences[id].v;
      return { id, nom, effet, v: Math.round(n), mot: motCompetence(n), sens: Math.sign(Math.round(n) - K.NEUTRE) };
    }),
    reputation: {
      dimensions: Object.entries(K.DIMENSIONS)
        .filter(([id]) => id !== 'nationale')
        .map(([id, nom]) => ({ id, nom, v: Math.round(r[id].v), mot: motReputation(r[id].v) })),
      pays: Object.entries(r.nationale).map(([id, x]) => ({
        id: codePays(id),
        v: Math.round(x.v),
        mot: motReputation(x.v),
      })),
      etiquettes: reputation.etiquettes(m),
      faits: reputation.recents(m, 12).map((x) => ({
        ...{ cle: x.cle, date: x.date, motif: x.motif },
        effets: Object.entries(x.effets).map(([id, n]) => ({ nom: K.DIMENSIONS[id], n })),
      })),
    },
    contrat: k && {
      ...{ clubId: k.clubId, debut: k.debut, fin: k.fin, salaire: eur(k.salaire) },
      ...{ indemniteMois: k.indemniteMois ?? 12, preavis: k.preavis ?? 0, prolongation: k.prolongation ?? false },
      primes: k.primes ? { europe: eur(k.primes.europe), titre: eur(k.primes.titre) } : null,
      pouvoirs: Object.entries(contrat.POUVOIRS).map(([id, [nom, avec, sans]]) => {
        const oui = contrat.peut(m, id);
        return { id, nom, oui, texte: oui ? avec : sans };
      }),
      indemnite: eur(contrat.indemnite(m, k)),
    },
    /* le contrat d'avant est ici l'offre initiale : c'est lui que l'on cherche à améliorer */
    renegociations: (m.carriere.renegociations ?? []).map((t) => ({
      ...lireTour(t, t.avant, tours.CLAUSES_ACTUEL),
      ...{ clubId: t.clubId, rivalId: t.rivalId },
    })),
    depart: d && { preavis: eur(d.preavis), formation: eur(d.formation) },
    compte: {
      depart: m.carriere.patrimoine ? eur(m.carriere.patrimoine.montant) : null,
      ...{ solde: eur(c.solde), train: c.train, taux: K.TAUX_PRELEVEMENT, autonomie: compte.autonomie(m) },
      trains: Object.entries(K.TRAINS).map(([id, [nom, cout]]) => ({ id, nom, cout: eur(cout) })),
      previsions: Object.fromEntries(Object.entries(v).map(([x, y]) => [x, eur(y)])),
      operations: c.operations.slice(0, 60).map((o) => ({
        ...o,
        ...{ montant: eur(o.montant), brut: eur(o.brut ?? null), prelevement: eur(o.prelevement ?? null) },
      })),
      mois: [...c.mois].reverse().map((x) => ({
        ...{ mois: x.mois, reduit: Boolean(x.reduit) },
        ...Object.fromEntries(
          ['debut', 'fin', 'brut', 'preleve', 'salaire', 'vie', 'agent', 'autres'].map((q) => [q, eur(x[q])]),
        ),
      })),
    },
    agent: {
      actuel: m.carriere.agent && {
        ...{ nom: K.AGENTS[m.carriere.agent.profil].nom, texte: K.AGENTS[m.carriere.agent.profil].texte },
        ...{ depuis: m.carriere.agent.depuis, fin: m.carriere.agent.fin, cout: eur(m.carriere.agent.cout) },
        ...{ rupture: eur(agent.coutRupture(m)), refus: agent.refusRompre(m) },
      },
      choix: Object.entries(K.AGENTS).map(([id, x]) => ({
        ...{ id, nom: x.nom, texte: x.texte, cout: eur(x.cout), mois: x.mois, refus: agent.refusEngager(m, id) },
        /* deux occasions par mois */
        pistes: Math.round(24 * x.reseau),
      })),
    },
    formations: etudie,
    diplomes: diplomes(m, etudie.enCours),
    estimation: estimer(m),
    engagements: m.carriere.engagements.map((e) => ({
      ...{ id: e.id, texte: engagements.texteDe(e), etat: e.etat, echeance: e.echeance, constat: e.constat },
      clubId: e.clubId,
    })),
    mandats: [...m.carriere.mandats].reverse().map(mandat),
    enCours: enCours && mandat(enCours),
    echeances: carriere.echeances(m).map(([date, texte, lien]) => ({ date, texte, lien })),
    /* sans club : ce qui occupe le manager */
    libre: {
      ...{ pause: m.carriere.pause, carnet: Object.entries(m.carriere.carnet).map(([id, date]) => ({ id, date })) },
      tribunes: Object.entries(libre.TRIBUNES).map(([id, [nom, texte]]) => ({ id, nom, texte })),
      refusTribune: libre.refusTribune(m),
      matchs: m.moi
        ? []
        : m.saison.matchs
            .filter((x) => !x.score && x.date >= m.date && joursEntre(m.date, x.date) <= 7)
            .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
            .filter((x) => m.clubs.get(x.dom)?.ligue && !libre.refusAssister(m, x.id))
            .slice(0, 6)
            .map((x) => ({ id: x.id, date: x.date, dom: x.dom, ext: x.ext, prix: eur(libre.prixVisite(m, x)) })),
    },
  };
}
/** Comparaison des propositions ouvertes et du poste actuel. */
export const comparer = (m) =>
  emplois.comparer(m).map((x) => ({ ...x, plancher: eur(x.plancher), maximum: eur(x.maximum) }));

/* ---------- Actions ---------- */
/** Actions de la carrière du manager : [raison du refus, effet]. */
const ACTIONS = {
  repondreEntretien: [
    (m, x) => emplois.refusReponse(m, x.id, x.q, x.option),
    (m, x) => emplois.repondre(m, x.id, x.q, x.option),
  ],
  conclureEntretien: [(m, x) => emplois.refusConclure(m, x.id), (m, x) => emplois.conclure(m, x.id)],
  negocierPoste: [(m, x) => emplois.refusNegocier(m, x.id), (m, x) => emplois.negocier(m, x.id, termes(x.termes))],
  conseilAgent: [
    (m) => (m.carriere.agent ? null : 'Il vous faut un agent pour préparer une contre-offre.'),
    (m, x) => conditions(emplois.conseilAgent(m, x.id, x.priorite)),
  ],
  signerPoste: [(m, x) => emplois.refusSigner(m, x.id), (m, x) => emplois.signer(m, x.id)],
  declinerPoste: [(m, x) => emplois.refusDecliner(m, x.id), (m, x) => emplois.decliner(m, x.id)],
  renegocier: [
    (m, x) => emplois.refusRenegocier(m, x.id),
    (m, x) => {
      const r = emplois.renegocier(m, x.id);
      return { ...r, salaire: eur(r.salaire ?? null) };
    },
  ],
  repondreEtude: [
    (m, x) => (x.reponse === 'accepter' ? etudes.refusAccepter(m) : null),
    (m, x) => etudes.trancher(m, x.reponse),
  ],
  inscrire: [(m, x) => etudes.refus(m, x), (m, x) => etudes.inscrire(m, x)],
  engagerAgent: [(m, x) => agent.refusEngager(m, x.profil), (m, x) => agent.engager(m, x.profil)],
  rompreAgent: [(m) => agent.refusRompre(m), (m) => agent.rompre(m)],
  trainDeVie: [
    (m, x) => (K.TRAINS[x.train] ? null : 'Ce train de vie n’existe pas.'),
    (m, x) => compte.changerTrain(m, x.train),
  ],
  pause: [(m, x) => libre.refusPause(m, x.mois), (m, x) => libre.commencerPause(m, x.mois)],
  finirPause: [(m) => (m.carriere.pause ? null : 'Vous n’êtes pas en pause.'), (m) => libre.finirPause(m)],
  assister: [(m, x) => libre.refusAssister(m, x.id), (m, x) => libre.assister(m, x.id)],
  carnet: [(m, x) => libre.refusNoter(m, x.joueurId), (m, x) => libre.noter(m, x.joueurId)],
  tribune: [(m, x) => libre.refusTribune(m, x.choix), (m, x) => libre.parler(m, x.choix)],
};
export const connait = (action) => Object.hasOwn(ACTIONS, action);
export const refus = (m, action, x) => ACTIONS[action][0](m, x);
export const agir = (m, action, x) => ACTIONS[action][1](m, x) ?? null;

/** Saisons vraiment dirigées, la plus récente en premier : une ligne par club et par saison. */
export function saisonsDirigees(m) {
  const place = (n) => `${n}${n === 1 ? 're' : 'e'} place`,
    miennes = m.carriere.mandats.flatMap((x) =>
      x.saisons.map((s) => ({
        ...{ saison: `${s.annee}-${s.annee + 1}`, annee: s.annee, clubId: x.clubId, matchs: s.matchs },
        ...{ v: s.v, n: s.n, d: s.d, enCours: !s.juge && !x.fin },
        resultat: s.juge
          ? `${place(s.rang)}, ${place(s.attendu).replace(' place', '')} attendue`
          : x.fin
            ? 'Parti en cours de saison'
            : 'Saison en cours',
      })),
    ),
    debut = Math.min(Infinity, ...miennes.map((x) => x.annee));
  return { miennes: miennes.reverse(), debut };
}
