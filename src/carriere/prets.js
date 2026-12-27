/**
 * Les prêts, vus des trois côtés : le club qui prête, celui qui accueille, le joueur. Une seule conversion pour la part
 * du salaire, une réputation d'accueil qui se gagne, et des nouvelles quand un joueur ne joue pas. Montants en centimes.
 * Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { FORMATIONS } from '../tactique/formations.js';
import { familiarite } from '../tactique/onze.js';
import { disponible as budget } from './finances.js';
import { ageDe, disponible, statut } from './joueurs.js';
import { besoins, interet, prixDemande, statutPour } from './marche.js';
import { changerJoueur } from './presse/relations.js';
import * as vie from './vie.js';

/** Parts du salaire que le club d'accueil peut prendre en charge, en pour cent. */
export const PARTS = [0, 30, 50, 70, 100];
const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
/** Une opération porte la part de l'accueil, de 0 à 1 ; le joueur garde celle du propriétaire, en pour cent. */
export const partProprietaire = (accueil = 0.5) => Math.round((1 - accueil) * 100);
export const partAccueil = (pret) => 100 - (pret?.part ?? 50);
/** Coût d'un prêt pour chacun, en centimes, sur `semaines` semaines. */
export function cout({ salaire, accueil, frais = 0, semaines = 26 }) {
  const hebdo = salaire / 52;
  return {
    accueil: {
      semaine: Math.round((hebdo * accueil) / 100),
      total: Math.round((hebdo * accueil * semaines) / 100) + frais,
    },
    proprietaire: {
      semaine: Math.round((hebdo * (100 - accueil)) / 100),
      total: Math.round((hebdo * (100 - accueil) * semaines) / 100),
      recu: frais,
    },
  };
}
/** Ce qu'un club a fait des joueurs qu'on lui a confiés : 50 au départ. */
export const accueilDe = (m, clubId) => m.accueils?.[clubId] ?? 50;
function noterAccueil(m, clubId, n) {
  (m.accueils ??= {})[clubId] = Math.round(borner(accueilDe(m, clubId) + n));
}
const compatible = (j, c) =>
  Math.max(...FORMATIONS[c.coach.formation].postes.slice(j.poste === 'GK' ? 0 : 1).map((p) => familiarite(j, p.poste)));
const promis = (m, j, c) => statut(statutPour(m, j, c.id)).part;

/* ---------- Trois avis ---------- */
/** Le propriétaire : progression, minutes, avenir, économie, sécurité. */
export function avisPreteur(m, j, c, { accueil = 50, frais = 0, option = 0 } = {}) {
  const prix = prixDemande(m, j),
    jeune = ageDe(j, m.date) <= 23;
  return (
    0.3 * borner((jeune ? 45 : 25) + (c.jeunes ?? 50) * 0.35 + (accueilDe(m, c.id) - 50) * 0.8) +
    0.25 * borner(promis(m, j, c) * 125) +
    0.15 * borner(option ? 50 + (option / prix - 1) * 120 : 70) +
    0.15 * borner(accueil * 0.7 + (300 * frais) / Math.max(1, prix * 0.06) / 10) +
    0.15 * borner(100 - Math.abs(c.niveau - j.moy) * 8)
  );
}
/** L'accueil : besoin, niveau, coût, jeu, disponibilité. */
export function avisAccueil(m, j, c, { accueil = 50, frais = 0 } = {}) {
  const besoin = besoins(m, c.id).find((b) => b.base === j.poste)?.score ?? 15,
    cout = ((j.contrat?.salaire ?? 0) * accueil) / 100 + frais,
    place = c.fin.plafond - m.masse(c.id);
  return (
    0.35 * borner(besoin * 1.7) +
    0.25 * borner(62 + (j.moy - c.niveau) * 9) +
    0.2 *
      borner(cout > Math.max(place, 0) + budget(c.fin) ? 0 : 100 - (100 * cout) / Math.max(1, c.fin.revenus * 0.03)) +
    0.15 * compatible(j, c) +
    0.05 * (j.blessure ? 0 : borner(j.cond))
  );
}
/** Le joueur : rôle, niveau, projet, adaptation, conditions. */
export function avisJoueur(m, j, c) {
  const x = interet(m, j, c.id, { salaire: j.contrat?.salaire ?? 0, statut: statutPour(m, j, c.id) });
  return (
    0.35 * borner(promis(m, j, c) * 130) +
    0.2 * borner(75 - Math.max(0, j.moy - c.niveau - 2) * 9) +
    0.15 * (c.jeunes ?? 50) +
    0.15 * (c.pays === m.paysDuClub(j.clubId) ? 80 : borner(j.perso?.adaptabilite ?? 55)) +
    0.15 * x.compat
  );
}
const SEUIL = 47;
/** Réponse à un prêt que nous proposons : { reponse, motif, accueil?, frais? }. */
export function repondreProposition(m, j, c, x) {
  if (avisJoueur(m, j, c) < 40) return { reponse: 'non', motif: 'Le joueur ne se voit pas progresser dans ce club.' };
  const score = (accueil, frais) => avisAccueil(m, j, c, { accueil, frais });
  if (score(x.accueil, x.frais) >= SEUIL) return { reponse: 'oui', motif: 'Le club accepte vos conditions.' };
  if (score(0, 0) < SEUIL)
    return {
      reponse: 'non',
      motif:
        (besoins(m, c.id).find((b) => b.base === j.poste)?.score ?? 0) < 25
          ? 'Le club est déjà pourvu à ce poste.'
          : 'Le club ne peut pas l’accueillir dans de bonnes conditions.',
    };
  for (const accueil of [...PARTS].reverse())
    if (accueil <= x.accueil && score(accueil, 0) >= SEUIL)
      return {
        reponse: 'contre',
        motif: `Le club est intéressé, mais prendrait ${accueil} % du salaire, sans indemnité.`,
        accueil,
        frais: 0,
      };
  return { reponse: 'non', motif: 'Le salaire demandé est trop lourd pour ce club.' };
}
/** Pourquoi ce club ? Deux raisons et un risque. */
export function pourquoi(m, j, c) {
  const besoin = besoins(m, c.id).find((b) => b.base === j.poste)?.score ?? 0,
    a = accueilDe(m, c.id),
    s = statutPour(m, j, c.id),
    pour = [
      [promis(m, j, c) * 100, `il y serait ${statut(s).nom.toLowerCase()}`],
      [besoin * 1.4, 'le club cherche quelqu’un à son poste'],
      [compatible(j, c) - 25, 'son poste existe dans le système de l’entraîneur'],
      [(c.jeunes ?? 50) - 5, 'le club fait confiance aux jeunes'],
      [a, a > 60 ? 'les joueurs déjà prêtés y ont beaucoup joué' : 'le championnat est à son niveau'],
    ].sort((x, y) => y[0] - x[0]),
    contre = [
      [j.moy - c.niveau > 3 ? 70 : 0, 'le niveau autour de lui serait plus faible'],
      [c.niveau - j.moy > 2 ? 75 : 0, 'la concurrence y est forte'],
      [a < 42 ? 90 : 0, 'le dernier joueur prêté y a peu joué'],
      [c.pays !== m.paysDuClub(j.clubId) ? 50 : 0, 'il devra s’adapter à un nouveau pays'],
      [c.interim ? 80 : 0, 'le prochain entraîneur n’est pas encore connu'],
      [10, 'aucun club ne garantit une place de titulaire'],
    ].sort((x, y) => y[0] - x[0]);
  return { raisons: pour.slice(0, 2).map((x) => x[1]), risque: contre[0][1] };
}

/* ---------- Demandes reçues ---------- */
/** Un club peut demander un joueur que nous n'avons jamais proposé : jeune barré, remplaçant oublié. */
export function solliciter(m) {
  const h = m.horizon(m.moi);
  if (!h.ouvert) return null;
  const R = generateur(m.graine, m.date, 'pret-recu'),
    l = m
      .effectif(m.moi)
      .filter(
        (j) =>
          !j.pret &&
          !j.intransferable &&
          disponible(j) &&
          !(j.recrute && joursEntre(j.recrute, m.date) < 200) &&
          (j.motifListe === 'pret' || (ageDe(j, m.date) <= 24 && statut(j.contrat?.statut).part < 0.45)) &&
          !m.dossiers.some(
            (o) => o.joueurId === j.id && ['attente', 'contre', 'acceptee', 'suspendue'].includes(o.statut),
          ),
      ),
    veulent = l.filter((j) => j.motifListe === 'pret');
  if (!l.length || R() > 0.05 + (veulent.length ? 0.12 : 0)) return null;
  const choix = veulent.length && R() < 0.75 ? veulent : l,
    j = choix[Math.floor(R() * choix.length)],
    clubs = [...m.clubs.values()].filter(
      (c) =>
        c.ligue &&
        c.id !== m.moi &&
        m.horizon(c.id).ouvert &&
        Math.abs(c.niveau - j.moy) <= 7 &&
        m.effectif(c.id).length < 31,
    );
  let mieux = null;
  for (let k = 0; k < 10 && clubs.length; k++) {
    const c = clubs[Math.floor(R() * clubs.length)],
      accueil = PARTS[1 + Math.floor(R() * 4)],
      frais = R() < 0.4 ? arrondirMontant(prixDemande(m, j) * 0.03) : 0,
      note = avisAccueil(m, j, c, { accueil, frais });
    if (note >= SEUIL && frais <= budget(c.fin) && avisJoueur(m, j, c) >= 45 && (!mieux || note > mieux.note))
      mieux = { c, accueil, frais, note, option: R() < 0.3 ? arrondirMontant(prixDemande(m, j) * 1.05) : 0 };
  }
  return mieux && { j, ...mieux };
}
/** Le club répond à nos conditions de prêt. Rend { accord, frais, accueil, motif }. */
export function jugerConditions(m, j, c, { frais, accueil, option }, tour) {
  if (option && option > prixDemande(m, j) * 1.5) return { accord: false, motif: 'L’option d’achat est trop élevée.' };
  const seuil = SEUIL - Math.min(4, tour * 1.5);
  return frais <= budget(c.fin) && avisAccueil(m, j, c, { accueil, frais }) >= seuil
    ? { accord: true, motif: 'Vos conditions sont acceptées.' }
    : { accord: false, motif: 'L’effort demandé est trop important pour le club.' };
}

/* ---------- Pendant et après ---------- */
const SANS_JOUER = 6;
/** Un de nos joueurs prêtés pouvait jouer : on compte ses minutes, et on s'explique au sixième match sans lui. */
export function apresMatch(m, club, x, joue) {
  if (!m.moi) return;
  for (const j of m.effectif(club)) {
    if (!j.pret || j.proprietaireId !== m.moi) continue;
    const min = joue.get(j.id)?.minutes ?? 0,
      p = j.pret;
    if (!min && !disponible(j, x.comp)) continue;
    p.minutes = (p.minutes ?? 0) + min;
    p.possibles = (p.possibles ?? 0) + 1;
    p.sans = min ? 0 : (p.sans ?? 0) + 1;
    if (p.sans !== SANS_JOUER) continue;
    noterAccueil(m, club, -8);
    const rival = m.effectif(club).filter((y) => y !== j && y.poste === j.poste && y.moy >= j.moy)[0];
    vie.poster(m, {
      ...{ type: 'staff', de: 'Direction sportive', lien: `joueur/${j.id}`, cle: `pret-${j.id}-${p.possibles}` },
      objet: `${j.nom} ne joue plus en prêt`,
      corps: [
        `[[j:${j.id}]] vient de passer ${SANS_JOUER} matchs de suite sans entrer en jeu avec [[c:${club}]].`,
        rival
          ? `Leur entraîneur lui préfère [[j:${rival.id}]].`
          : 'Leur entraîneur dit vouloir le voir travailler davantage.',
        p.rappel
          ? 'Son contrat de prêt prévoit un rappel, possible quand le marché est ouvert.'
          : 'Son prêt ne prévoit pas de rappel.',
      ],
    });
  }
}
/** Fin d'un prêt : ce que le joueur en a retiré, et ce qu'on retient du club d'accueil. */
export function bilan(m, j, club) {
  const p = j.pret;
  if (!m.moi || j.proprietaireId !== m.moi || !p?.possibles) return;
  const part = p.minutes / (90 * p.possibles);
  noterAccueil(m, club, part > 0.55 ? 10 : part > 0.3 ? 3 : -6);
  changerJoueur(m, j.id, part > 0.4 ? 1.5 : -1.5);
  vie.poster(m, {
    ...{ type: 'staff', de: 'Direction sportive', lien: `joueur/${j.id}`, objet: `Le prêt de ${j.nom} est terminé` },
    corps: [
      `[[j:${j.id}]] a joué ${Math.round(p.minutes)} minutes avec [[c:${club}]].`,
      part > 0.55
        ? 'Le club a tenu parole : nous pourrons lui confier un autre joueur.'
        : part > 0.3
          ? 'L’expérience lui a été utile, sans plus.'
          : 'Il a trop peu joué. Nous nous en souviendrons.',
    ],
  });
}
