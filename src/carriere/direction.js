/**
 * Demander des moyens à la direction, pour un besoin précis. Elle lit six faits, chacun une seule fois : l'argent libre, la
 * réputation du manager, ses résultats, leurs rapports, le besoin réel et l'usage des sommes déjà données. Elle répond en
 * quelques jours, parfois sous condition, s'en souvient, et vérifie plus tard. Montants en centimes. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { empreinte, generateur, normale } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { POLITIQUES, politiqueDe } from './budgets.js';
import { rangAttendu } from './banc.js';
import { caractere, elements, siegeDe } from './confiance.js';
import { entier } from './finances.js';
import { disponible } from './joueurs.js';
import { capacite } from './manager/contrat.js';
import * as engagements from './manager/engagements.js';
import { ecart, gagner } from './manager/personne.js';
import { POIDS_DEMANDE, PRESIDENTS, SEUILS_DEMANDE } from './manager/reglages.js';
import { pertinente } from './manager/reputation.js';
import { besoins } from './marche.js';
import * as vie from './vie.js';

export const USAGES = {
  transferts: 'Budget de transfert',
  salaires: 'Budget salarial',
};
/** Une raison vaut par les faits qui la soutiennent. */
export const RAISONS = {
  renfort: 'Renforcer un poste trop juste',
  blessures: 'Compenser des absences',
  europe: 'Tenir le rythme des coupes',
  titre: 'Viser plus haut que prévu',
  prolonger: 'Garder nos meilleurs joueurs',
  jeunes: 'Investir sur des joueurs d’avenir',
};
const DELAI = 45,
  /* une demande déjà jugée ne se rejoue pas : il faut du temps, une autre raison ou un montant bien plus bas */
  RAPPEL = 180;
export function refus(m, x = {}) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  const d = m.demandes[0];
  if (d?.etat === 'attente') return 'La direction étudie déjà une demande.';
  if (d?.etat === 'condition') return 'La direction attend votre réponse à sa condition.';
  if (d?.etat === 'report') return `La direction reprendra votre demande le ${jourMois(d.reporte)}.`;
  const n = d ? DELAI - joursEntre(d.date, m.date) : 0;
  if (n > 0) return `La direction a répondu récemment. Prochaine demande possible dans ${n} jour${n > 1 ? 's' : ''}.`;
  if (x.montant === undefined) return null;
  if (![x.montant, x.minimum ?? 0].every((v) => Number.isSafeInteger(v) && v >= 0) || !x.montant)
    return 'Le montant n’est pas valable.';
  if ((x.minimum ?? 0) > x.montant) return 'Le minimum utile ne peut pas dépasser la demande.';
  if (!USAGES[x.usage] || !RAISONS[x.raison]) return 'Choisissez un usage et une raison.';
  const deja = m.demandes.find((y) => y.usage === x.usage && y.raison === x.raison && y.etat === 'refuse'),
    reste = deja ? RAPPEL - joursEntre(deja.date, m.date) : 0;
  return reste > 0 && x.montant > deja.montant * 0.6
    ? `La direction a déjà refusé cette demande. Changez de raison, demandez nettement moins ou attendez ${reste} jours.`
    : null;
}
/** De 0 à 1 : la raison donnée correspond-elle à la situation du club ? */
function fondement(m, raison) {
  const c = m.clubs.get(m.moi),
    l = m.effectif(m.moi);
  if (raison === 'renfort') return Math.min(1, (besoins(m, m.moi)[0]?.score ?? 0) / 55);
  if (raison === 'blessures') return Math.min(1, l.filter((j) => j.blessure && !disponible(j)).length / 5);
  if (raison === 'europe') return m.europeDe(m.moi) ? 0.9 : 0.1;
  if (raison === 'titre') return c.bilan && c.bilan.rang < c.bilan.attendu ? 0.9 : 0.35;
  if (raison === 'prolonger')
    return Math.min(
      1,
      l.filter((j) => j.moy >= c.niveau - 1 && joursEntre(m.date, j.contrat?.fin ?? '2099') < 550).length / 3,
    );
  return Math.max(
    0,
    Math.min(1, ((c.jeunes ?? 50) - 30) / 45 + (m.poste.contrat?.pouvoirs?.infrastructures ? 0.25 : 0)),
  );
}
export function demander(m, { usage, raison, montant, minimum = 0 }) {
  const non = refus(m, { usage, raison, montant, minimum });
  if (non) throw new Error(non);
  const id = `dem${++m.compteur}`;
  m.demandes.unshift({
    ...{ id, date: m.date, usage, raison, montant: entier(montant), minimum: entier(minimum), etat: 'attente' },
    reponseLe: ajouterJours(m.date, 2 + (empreinte(`${m.graine}|${id}`) % 3)),
  });
  m.demandes.length = Math.min(m.demandes.length, 12);
  gagner(m, 'communication', 0.2);
  return id;
}
/* ---------- La note de la direction ---------- */
const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v)),
  SPORTIFS = ['classement', 'forme', 'serie', 'humiliation', 'europe', 'trophees', 'echecs', 'moyens'];
/** Argent que le club peut vraiment dégager pour cet usage, quel que soit le nom du manager. */
export function plafondDe(m, usage) {
  const c = m.clubs.get(m.moi),
    libre = capacite(m, c);
  return usage === 'salaires'
    ? Math.round(Math.min(libre * 0.5, c.fin.plafond * POLITIQUES[politiqueDe(m, c.id)].hausse))
    : libre;
}
/**
 * Six éléments sur 100, chacun lu à un seul endroit : la réputation n'entre ni dans les résultats ni dans la relation, et
 * la confiance générale de la direction, qui les mélange, n'est pas reprise ici.
 */
export function elementsDe(m, { usage, raison, montant }) {
  const c = m.clubs.get(m.moi),
    s = siegeDe(m, c),
    { l } = elements(m, c),
    dits = m.carriere.engagements.filter((e) => e.clubId === c.id),
    compte = (etat) => dits.filter((e) => e.etat === etat).length,
    passe = m.demandes.filter((x) => x.bilan).slice(0, 3);
  return {
    finances: 100 * (1 - Math.exp(-0.7 * (plafondDe(m, usage) / montant))),
    reputation: pertinente(m, 'direction'),
    resultats: borner(50 + 1.3 * l.reduce((t, x) => t + (SPORTIFS.includes(x.cle) ? x.v : 0), 0)),
    relation: borner(
      50 +
        Math.min(10, joursEntre(s.depuis, m.date) / 100) -
        s.conflit * 4 +
        compte('tenu') * 8 -
        compte('rompu') * 12 +
        ecart(m, 'communication') * 8,
    ),
    besoin: 100 * fondement(m, raison),
    passe: borner(50 + passe.reduce((t, x) => t + (x.bilan === 'utile' ? 16 : -20), 0)),
  };
}
export const noteDe = (x) => Object.entries(POIDS_DEMANDE).reduce((s, [k, w]) => s + (w * x[k]) / 100, 0);
const DITS = {
  finances: ['Le club a de la marge.', 'La trésorerie couvre mal cette somme.'],
  reputation: ['Votre nom pèse auprès des dirigeants.', 'Vous devez encore faire vos preuves aux yeux des dirigeants.'],
  resultats: ['Les résultats parlent pour vous.', 'Les résultats doivent d’abord rassurer.'],
  relation: ['Vos rapports avec la direction sont bons.', 'Vos rapports avec la direction sont tendus.'],
  besoin: ['Le besoin est réel.', 'Le besoin ne nous paraît pas assez clair aujourd’hui.'],
  passe: ['Les dernières sommes accordées ont servi.', 'Les dernières sommes accordées ont déçu.'],
};
/** Ce qui a le plus pesé, dans un sens ou dans l'autre, à partir du neutre. */
const poids = (x, sens) =>
  Object.entries(POIDS_DEMANDE)
    .map(([k, w]) => [k, w * (x[k] - 50) * sens])
    .filter(([, v]) => v > 80)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
/** Seuils de ce président : le même dossier passe mieux chez l'un que chez l'autre. */
const seuils = (m) => {
  const [plus, flou] = PRESIDENTS[caractere(m, m.clubs.get(m.moi))];
  return { plus, flou: SEUILS_DEMANDE.ecart * flou };
};
/**
 * Avant l'envoi : ce qui aide, ce qui freine et les autres voies, en mots. `limite` : au-delà, le club n'a pas l'argent.
 * Ce n'est pas la réponse : une direction garde sa part d'imprévu.
 */
export function avis(m, x) {
  if (refus(m, x)) return null;
  const e = elementsDe(m, x),
    note = noteDe(e) - seuils(m).plus,
    limite = arrondirMontant(plafondDe(m, x.usage)),
    f = m.clubs.get(m.moi).fin,
    autres = [];
  if (limite < x.montant)
    autres.push(
      limite
        ? `Demander moins : le club peut dégager environ ${vie.euros(limite)}.`
        : 'Vendre un joueur : trois quarts de la somme reviennent au recrutement.',
    );
  else if (note < SEUILS_DEMANDE.partiel) autres.push('Demander moins, ou attendre de meilleurs résultats.');
  if (x.usage === 'salaires' && f.budget - f.engage > 0)
    autres.push('Transférer une part du budget de recrutement vers les salaires.');
  else if (limite >= x.montant) autres.push('Vendre un joueur : trois quarts de la somme reviennent au recrutement.');
  return {
    tendance:
      limite < x.montant * 0.12
        ? 'La somme est hors de portée du club'
        : note >= SEUILS_DEMANDE.accord
          ? 'Plutôt favorable'
          : note >= SEUILS_DEMANDE.partiel - 2
            ? 'Partagée'
            : note >= SEUILS_DEMANDE.report - 2
              ? 'Réservée'
              : 'Plutôt défavorable',
    pour: poids(e, 1).map((k) => DITS[k][0]),
    contre: poids(e, -1).map((k) => DITS[k][1]),
    ...{ limite, autres },
  };
}

/* ---------- La réponse ---------- */
/** Le même dossier reçoit le même accueil toute la demi-saison : redemander ou recharger ne retire pas au sort. */
const humeur = (m, d) =>
  normale(
    generateur(
      m.graine,
      m.moi,
      d.usage,
      d.raison,
      m.annee,
      +m.date.slice(5, 7) < 7 ? 2 : 1,
      d.reporte ? 'suite' : 'demande',
    ),
  );
function decider(m, d) {
  const c = m.clubs.get(m.moi),
    f = c.fin,
    e = elementsDe(m, d),
    { plus, flou } = seuils(m),
    note = noteDe(e) - plus + humeur(m, d) * flou,
    limite = plafondDe(m, d.usage),
    possible = Math.min(d.montant, limite, arrondirMontant(limite)),
    frein = DITS[poids(e, -1)[0] ?? 'finances'][1],
    trop = possible < d.montant * 0.12 || possible < d.minimum;
  if (note < SEUILS_DEMANDE.report || !limite)
    return clore(m, d, limite ? frein : 'La trésorerie est déjà réservée aux transferts prévus et au fonctionnement.');
  if (trop) {
    /* trop peu pour être utile : une autre voie plutôt qu'une demi-mesure */
    d.piste = m.effectif(m.moi).some((j) => j.liste) ? 'vente' : 'ventePossible';
    return clore(
      m,
      d,
      'Nous ne pouvons pas aller jusque-là. Une vente vous rendrait trois quarts de son montant pour recruter.',
    );
  }
  if (note < SEUILS_DEMANDE.condition) {
    if (d.reporte) return clore(m, d, frein);
    d.reporte = ajouterJours(m.date, REPORT);
    return repondreAvec(m, d, 'report', 0, `${frein} Nous en reparlerons.`, [
      `La direction reprendra ce dossier le ${jourMois(d.reporte)}, sans nouvelle demande de votre part.`,
    ]);
  }
  /* une moitié de la somme, un peu plus quand le dossier est bon */
  const partiel = Math.min(
    possible,
    Math.max(d.minimum, arrondirMontant(d.montant * borner(0.4 + (note - SEUILS_DEMANDE.partiel) * 0.07, 0.4, 0.8))),
  );
  if (note < SEUILS_DEMANDE.partiel) return poserCondition(m, d, c, e, partiel);
  const accorde = note >= SEUILS_DEMANDE.accord ? possible : partiel;
  verser(m, d, f, accorde);
  repondreAvec(
    m,
    d,
    accorde < d.montant ? 'partiel' : 'accorde',
    accorde,
    accorde === d.montant
      ? 'La demande est claire et le club en a les moyens.'
      : accorde === possible
        ? 'C’est tout ce que la trésorerie permet aujourd’hui.'
        : `Nous faisons une partie du chemin. ${frein}`,
    [effet(m, d, accorde), 'Nous regarderons dans quelques semaines ce que cet argent a permis.'],
  );
}
const REPORT = 42,
  jourMois = (x) => x.split('-').reverse().join('/');
function verser(m, d, f, accorde) {
  if (d.usage === 'transferts') f.budget += accorde;
  else f.plafond += accorde;
  d.depense = f.depense;
  d.revoirLe = ajouterJours(m.date, 45);
}
/** Ce qui change vraiment : une somme déjà en caisse devient disponible pour recruter, rien n'est créé. */
const effet = (m, d, v) => {
  const f = m.clubs.get(m.moi).fin,
    apres = d.usage === 'transferts' ? f.budget : f.plafond;
  return `${USAGES[d.usage]} : ${vie.euros(apres - v)} avant, ${vie.euros(apres)} maintenant. La somme vient de la trésorerie du club.`;
};
const TITRES = {
  accorde: 'Votre demande est acceptée',
  partiel: 'Votre demande est acceptée en partie',
  refuse: 'Votre demande n’est pas retenue',
  report: 'La direction remet sa décision à plus tard',
  condition: 'La direction pose une condition',
};
function repondreAvec(m, d, etat, accorde, motif, lignes = [], decision = null) {
  Object.assign(d, { etat, accorde, motif });
  vie.poster(m, {
    ...{ type: 'club', de: 'Direction', lien: 'finances?onglet=direction', cle: `${d.id}-${etat}` },
    ...(decision ? { decision, important: true } : {}),
    objet: TITRES[etat],
    corps: [
      ...(accorde ? [`${vie.euros(accorde)} s’ajoutent : ${USAGES[d.usage].toLowerCase()}.`] : []),
      ...[motif, ...lignes],
    ],
  });
}
const clore = (m, d, motif) => repondreAvec(m, d, 'refuse', 0, motif);

/* ---------- Les conditions ---------- */
/** Trois contreparties : vendre d'abord, alléger les salaires, ou viser l'Europe. Chacune se vérifie sur les faits. */
function poserCondition(m, d, c, e, montant) {
  const masse = m.masse(c.id),
    serre = masse > c.fin.plafond * 0.94,
    type = e.finances < 45 ? 'vente' : serre && d.usage === 'transferts' ? 'masse' : 'objectif',
    rang = rangAttendu(m, c.id),
    x = {
      vente: () => ({
        ...{ type, valeur: arrondirMontant(montant * 0.6), echeance: ajouterJours(m.date, 90) },
        texte: 'vendre d’abord des joueurs',
      }),
      masse: () => ({
        ...{ type, valeur: arrondirMontant(masse * 0.95), echeance: ajouterJours(m.date, 90) },
        texte: 'réduire d’abord la masse salariale',
      }),
      objectif: () => ({
        ...(c.division === 2
          ? { type: 'montee', valeur: null }
          : rang <= m.divisions[c.ligue].length * 0.5
            ? { type: 'europe', valeur: null }
            : { type: 'rang', valeur: Math.max(1, rang - 1) }),
        ...{ annee: m.date > `${m.annee + 1}-03-01` ? m.annee + 1 : m.annee, avance: true },
        texte: 'tenir un objectif cette saison',
      }),
    }[type]();
  d.condition = { ...x, montant, limite: ajouterJours(m.date, 10) };
  const quand = x.avance
    ? 'La somme est versée tout de suite, et l’objectif sera jugé.'
    : `La somme est versée dès que c’est fait, avant le ${jourMois(x.echeance)}.`;
  repondreAvec(
    m,
    d,
    'condition',
    0,
    `Nous pouvons ajouter ${vie.euros(montant)}, mais il faudra ${x.texte}.`,
    [`${engagements.texteDe(x)}. ${quand}`, 'Une promesse non tenue coûte cher auprès de la direction.'],
    {
      ...{ suite: { type: 'moyens', id: d.id }, bloquante: false, reponse: null, echeance: d.condition.limite },
      options: [
        { id: 'accepter', nom: 'Accepter la condition', confirmer: `Vous promettez : ${bas(engagements.texteDe(x))}.` },
        { id: 'refuser', nom: 'Refuser', confirmer: 'Vous gardez votre budget actuel, sans rien promettre.' },
      ],
    },
  );
}
const bas = (t) => t[0].toLowerCase() + t.slice(1);
export function repondre(m, suite, choix) {
  const d = m.demandes.find((x) => x.id === suite.id);
  if (d?.etat !== 'condition') return;
  if (choix !== 'accepter')
    return void Object.assign(d, { etat: 'refuse', motif: 'Vous n’avez pas accepté la condition.' });
  const { type, valeur, annee, echeance, montant, avance } = d.condition,
    f = m.clubs.get(m.moi).fin,
    promesse = engagements.promettre(m, {
      ...{ type, valeur, annee, echeance, source: 'direction', ref: d.id },
      ...(type === 'vente' ? { base: f.encaisse } : {}),
    });
  if (avance) {
    const v = Math.min(montant, plafondDe(m, d.usage));
    if (v) verser(m, d, f, v);
    return void Object.assign(d, {
      etat: 'partiel',
      accorde: v,
      motif: `Versé contre une promesse : ${bas(engagements.texteDe(d.condition))}.`,
    });
  }
  Object.assign(d, {
    etat: 'engage',
    motif: `En attente : ${bas(engagements.texteDe(d.condition))}.`,
    promesse: promesse?.id ?? null,
  });
}
/** La condition est remplie ou non : la somme promise suit, dans la limite de ce qui reste possible ce jour-là. */
function suivre(m, d) {
  const e = m.carriere.engagements.find((x) => x.id === d.promesse);
  if (e?.etat === 'encours') return;
  if (e?.etat !== 'tenu')
    return void Object.assign(d, { etat: 'refuse', motif: 'La condition n’a pas été remplie à temps.' });
  const max = plafondDe(m, d.usage),
    v = Math.min(d.condition.montant, max, arrondirMontant(max));
  if (!v) return clore(m, d, 'La trésorerie ne permet plus ce versement.');
  verser(m, d, m.clubs.get(m.moi).fin, v);
  repondreAvec(m, d, v < d.montant ? 'partiel' : 'accorde', v, 'La condition est remplie.', [effet(m, d, v)]);
}
/** Six semaines plus tard : la somme a-t-elle servi, et l'équipe avance-t-elle ? */
function verifier(m, d) {
  const c = m.clubs.get(m.moi),
    s = siegeDe(m, c),
    servi = d.usage === 'salaires' ? m.masse(m.moi) > c.fin.plafond - d.accorde : c.fin.depense > d.depense,
    bien = servi && s.confiance >= 50;
  d.revoirLe = null;
  d.bilan = bien ? 'utile' : 'decevant';
  s.confiance = Math.max(0, Math.min(100, s.confiance + (bien ? 2 : servi ? -3 : -1)));
  vie.poster(m, {
    ...{ type: 'club', de: 'Direction', lien: 'finances?onglet=direction', objet: 'Le point sur les moyens accordés' },
    corps: [
      bien
        ? 'Les moyens supplémentaires ont été bien employés. Votre prochaine demande sera mieux écoutée.'
        : servi
          ? 'L’argent a été dépensé, mais les résultats ne suivent pas encore.'
          : 'La somme accordée n’a pas été utilisée. Nous nous en souviendrons à la prochaine demande.',
    ],
  });
}
export function jour(m) {
  if (!m.moi) return void (m.demandes = []);
  for (const d of m.demandes) {
    if (d.etat === 'attente' && d.reponseLe <= m.date) decider(m, d);
    else if (d.etat === 'report' && d.reporte <= m.date) decider(m, d);
    else if (d.etat === 'condition' && d.condition.limite < m.date)
      Object.assign(d, { etat: 'refuse', motif: 'Vous n’avez pas répondu à la condition à temps.' });
    else if (d.etat === 'engage') suivre(m, d);
    else if (d.revoirLe && d.revoirLe <= m.date) verifier(m, d);
  }
}
