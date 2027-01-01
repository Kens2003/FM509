/**
 * Le marché des transferts. Trois décisions séparées : le club acheteur, le club vendeur, puis le joueur. Les mêmes
 * règles valent pour le joueur humain et pour les clubs dirigés par le jeu. Les notes d'intérêt et le potentiel restent
 * cachés : les écrans reçoivent une réponse et ses raisons. Montants en centimes. Aucun accès à la page.
 */
import { relationAvec } from './presse/relations.js';
import { joursEntre } from '../donnees/services/calculAge.js';
import { empreinte } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { FORMATIONS } from '../tactique/formations.js';
import { VERS_BASE, familiarite } from '../tactique/onze.js';
import { ageDe, salaireDe, statut, valeurDe } from './joueurs.js';
import { equivalent } from './clauses.js';
import { pertinente } from './manager/reputation.js';

const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/* ---------- La place d'un joueur dans un club ---------- */
/** Places que ses postes occupent dans la formation d'un club. */
function placesPour(club, j) {
  const f = FORMATIONS[club.coach.formation].postes,
    compter = (poste) => f.filter((p) => VERS_BASE[p.poste].includes(poste)).length;
  /* aucun rôle pour son poste dans ce système : ses autres postes, et sinon aucune place promise */
  return compter(j.poste) || Math.max(0, ...(j.secondaires ?? []).map(compter));
}
/** Statut réaliste, d'après la concurrence au poste. */
export function statutPour(m, j, clubId) {
  const club = m.clubs.get(clubId),
    rivaux = m.effectif(clubId).filter((x) => x.id !== j.id && x.poste === j.poste),
    devant = rivaux.filter((x) => x.moy > j.moy || (x.moy === j.moy && x.id < j.id)).length,
    n = placesPour(club, j),
    age = ageDe(j, m.date);
  /* un joueur au-dessus du onze moyen trouve toujours sa place */
  if (devant < n || (age > 20 && j.moy >= club.niveau + 1))
    return j.moy >= club.niveau + 6 ? 'icone' : j.moy >= club.niveau ? 'pilier' : 'titulaire';
  if (age <= 20 && devant >= n + 1) return j.potentiel - j.moy >= 8 ? 'espoir' : 'pari';
  return devant < 2 * n ? 'rotation' : devant < 3 * n ? 'joker' : 'profondeur';
}

/* ---------- Le joueur ---------- */
export const POIDS_INTERET = { projet: 25, minutes: 25, salaire: 20, compat: 15, competitions: 10, attaches: 5 };
const NIVEAU_EUROPE = { UCL: 100, UEL: 72, UECL: 58 };
function niveauCompetition(m, clubId) {
  const c = m.clubs.get(clubId);
  return NIVEAU_EUROPE[m.europeDe(clubId)] ?? (c.division === 1 ? 42 : c.division === 2 ? 14 : 30);
}
/** Détail caché, de 0 à 100 par critère. `offre` : { statut, salaire }. */
export function interet(m, j, clubId, offre = {}) {
  const c = m.clubs.get(clubId),
    p = j.perso ?? {},
    actuel = j.contrat?.salaire || salaireDe(j, m.date, c.ligue),
    chez = clubId === j.clubId,
    promis = statut(offre.statut ?? statutPour(m, j, clubId)).part,
    realiste = statut(statutPour(m, j, clubId)).part,
    voulu = 0.35 + (p.ambition ?? 55) / 220,
    formation = FORMATIONS[c.coach.formation].postes,
    d = {
      projet: borner(50 + (c.niveau - j.moy + 2) * 6.5),
      /* une promesse au-dessus de la réalité ne convainc qu'à moitié */
      minutes: borner(50 + (Math.min(promis, (promis + realiste) / 2) - voulu) * 110),
      salaire: borner(50 + Math.log(Math.max(1, offre.salaire ?? actuel) / Math.max(1, actuel)) * 75),
      compat: borner(Math.max(...formation.slice(j.poste === 'GK' ? 0 : 1).map((x) => familiarite(j, x.poste))) - 10),
      competitions: niveauCompetition(m, clubId),
      attaches: chez ? borner(35 + (p.attachementClub ?? 55) * 0.6) : c.pays === m.paysDuClub(j.clubId) ? 50 : 38,
    };
  if (!chez && c.rivaux?.includes(j.clubId)) d.attaches = 2;
  const total = Object.entries(POIDS_INTERET).reduce((s, [k, w]) => s + (d[k] * w) / 100, 0);
  return { ...d, total };
}
const PHRASES = {
  projet: 'le niveau sportif du club',
  minutes: 'le temps de jeu proposé',
  salaire: 'le salaire',
  compat: 'sa place dans le système',
  competitions: 'les compétitions jouées',
  attaches: 'son attachement à son club',
};
/** Le nom de l'entraîneur : il compte un peu, chez nous seulement, et ne remplace ni le projet ni le salaire. */
function appel(m, clubId) {
  if (clubId !== m.moi || !m.carriere) return 0;
  const attendu = (m.clubs.get(clubId).niveau - 62) * 3;
  return borner((pertinente(m, 'joueur') - attendu) / 20, -1, 4);
}
/** Durée de contrat que le joueur préfère : un jeune veut pouvoir bouger, un trentenaire veut de la sécurité. */
export function dureeVoulue(m, j) {
  const age = ageDe(j, m.date);
  return age >= 34 ? 1 : age >= 31 ? 2 : age >= 28 || age <= 20 ? 3 : 4;
}
/** Goûts qui ne se comptent pas en argent : durée et clause de départ. */
function gouts(m, j, offre) {
  let g = 0;
  if (offre.duree) g -= Math.max(0, Math.abs(offre.duree - dureeVoulue(m, j)) - 1) * 1.6;
  if (offre.clause)
    g += offre.clause <= valeurDe(j, m.date) * 1.5 ? 2.5 : offre.clause <= valeurDe(j, m.date) * 3 ? 1 : 0;
  return g;
}
/** Ce que le manager a dit de lui compte un peu, chez nous seulement. */
const lien = (m, j, clubId) => (clubId === m.moi && j.clubId === m.moi ? relationAvec(m, j.id) * 0.18 : 0);
/**
 * Réponse du joueur, comparée à ce qu'il a en restant. { reponse: 'oui' | 'non' | 'contre', motif, salaire? } `offre` :
 * { statut, salaire, duree?, prime?, primes?, clause? } ; les primes comptent pour ce qu'elles rapportent probablement.
 */
export function avisDuJoueur(m, j, clubId, proposee) {
  const annuel = equivalent(j, { ...proposee, salaire: proposee.salaire ?? 0 }),
    offre = proposee.salaire === undefined ? proposee : { ...proposee, salaire: annuel },
    vise = interet(m, j, clubId, offre),
    reste = j.clubId ? interet(m, j, j.clubId) : null,
    nom = appel(m, clubId),
    /* sans club, il compare à une simple attente */
    seuil = reste ? reste.total : 36,
    ecart =
      vise.total -
      seuil +
      (j.liste ? 6 : 0) +
      (ageDe(j, m.date) > 32 ? 3 : 0) +
      gouts(m, j, offre) +
      lien(m, j, clubId) +
      nom,
    pire = Object.keys(POIDS_INTERET)
      .map((k) => [k, (vise[k] - (reste?.[k] ?? 45)) * POIDS_INTERET[k]])
      .sort((a, b) => a[1] - b[1])[0][0],
    attendu = salaireAttendu(m, j, clubId);
  /* aucun salaire ne compense un projet trop éloigné ; un grand nom obtient au moins une discussion */
  if (vise.projet < 14 - Math.max(0, nom) * 1.5 && ecart < 12)
    return { reponse: 'non', motif: `Refus : ${PHRASES.projet} ne lui convient pas.` };
  const connu = nom >= 2 ? ' Votre nom a compté.' : '';
  /* des primes, même énormes, ne remplacent pas un salaire fixe dérisoire */
  if (proposee.salaire !== undefined && proposee.salaire < attendu * 0.6)
    return { reponse: 'contre', salaire: attendu, motif: 'Le salaire fixe proposé est bien trop bas.' };
  if (offre.salaire < attendu * 0.93 && ecart > -14)
    return { reponse: 'contre', salaire: attendu, motif: 'Il demande un salaire plus élevé.' };
  if (ecart >= 1.5) return { reponse: 'oui', motif: `Il accepte de rejoindre le club.${connu}` };
  if (ecart > -7) {
    const salaire = arrondirMontant(attendu * (1.08 - ecart * 0.025));
    if (offre.salaire >= salaire) return { reponse: 'oui', motif: 'Il accepte de rejoindre le club.' };
    return { reponse: 'contre', salaire, motif: `Il hésite et demande un effort sur le salaire.${connu}` };
  }
  return { reponse: 'non', motif: `Refus : ${PHRASES[pire]} ne le convainc pas.` };
}
/** Salaire annuel qu'il attend dans ce club : son niveau, sans baisse forte par rapport à aujourd'hui. */
export function salaireAttendu(m, j, clubId) {
  const c = m.clubs.get(clubId),
    juste = salaireDe(j, m.date, c.ligue),
    actuel = j.clubId ? (j.contrat?.salaire ?? 0) : 0;
  return arrondirMontant(
    clubId === j.clubId ? Math.max(juste, actuel) : Math.max(juste, Math.min(actuel, juste * 1.6) * 0.95),
  );
}

/* ---------- Le vendeur ---------- */
/** Caractère d'un club en affaires, fixe pour toute la carrière : de 0, arrangeant, à 1, très dur. */
export const fermete = (m, clubId) => (empreinte(`${m.graine}|${clubId}|affaires`) % 1000) / 999;
/**
 * Prix que le club attend. La valeur n'est que le départ : s'y ajoutent le rôle du joueur, l'écart avec son remplaçant,
 * son contrat, l'argent du club, son caractère, la fin de la période et une petite part d'humeur, stable sur un mois.
 */
export function prixDemande(m, j) {
  const c = m.clubs.get(j.clubId),
    s = j.contrat?.statut ?? statutPour(m, j, j.clubId),
    reste = j.contrat ? joursEntre(m.date, j.contrat.fin) / 365 : 0,
    h = m.horizon(j.clubId);
  let mieux = 40;
  for (const x of m.effectif(j.clubId)) if (x.id !== j.id && x.poste === j.poste && x.moy > mieux) mieux = x.moy;
  let f = 0.84 + statut(s).part * 0.6;
  f *= 1 + borner(j.moy - mieux, -4, 9) * 0.016;
  if (ageDe(j, m.date) <= 21 && ['espoir', 'rotation', 'titulaire', 'pilier'].includes(s)) f *= 1.12;
  f *= reste < 1 ? 0.93 : reste > 3 ? 1.04 : 1;
  f *= c.fin.caisse < 0 ? 0.88 : c.fin.caisse < c.fin.revenus * 0.08 ? 0.95 : 1.02;
  if (h.ouvert && h.jours <= 6) f *= statut(s).part >= 0.6 ? 1.07 : 0.95;
  f *= 0.95 + fermete(m, j.clubId) * 0.12;
  f *= 0.98 + (empreinte(`${m.graine}|${j.id}|${m.date.slice(0, 7)}|humeur`) % 100) / 2500;
  if (j.liste) f *= 0.82;
  /* un club qui a déjà trouvé son remplaçant devient plus souple ; sans solution, il se crispe */
  const r = j.releve?.date === decade(m.date) ? j.releve.id : undefined;
  if (r !== undefined && statut(s).part >= 0.6) f *= r ? 0.94 : 1.05;
  return arrondirMontant(Math.max(10_000_000, valeurDe(j, m.date) * f));
}
/** Dix jours d'un mois : le temps qu'une étude du marché reste valable. */
export const decade = (date) => `${date.slice(0, 7)}-${Math.min(2, Math.floor((+date.slice(8) - 1) / 10))}`;
/**
 * Dès qu'une offre arrive pour un joueur important, son club cherche déjà qui pourrait le remplacer : un joueur du
 * marché à sa portée, ou une solution interne. Rend l'identifiant trouvé, ou null ; l'étude vaut dix jours.
 */
export function chercherReleve(m, j) {
  const quand = decade(m.date);
  if (j.releve?.date === quand) return j.releve.id;
  const c = m.clubs.get(j.clubId),
    vus = m.parPoste(j.poste),
    moyens = c.fin.budget - c.fin.engage + valeurDe(j, m.date) * 0.75;
  let mieux = null;
  for (const x of m.effectif(c.id))
    if (x.id !== j.id && x.poste === j.poste && x.moy >= j.moy - 2 && (!mieux || x.moy > mieux.moy)) mieux = x;
  for (let k = 0; !mieux && k < 45 && vus.length; k++) {
    const x = vus[empreinte(`${m.graine}|${j.id}|${quand}|releve${k}`) % vus.length];
    if (x.clubId === c.id || x.pret || x.fictif || x.retraite || x.clubId === m.moi) continue;
    if (x.moy < j.moy - 3 || x.moy > j.moy + 3 || valeurDe(x, m.date) > moyens) continue;
    mieux = x;
  }
  j.releve = { date: quand, id: mieux?.id ?? null };
  return j.releve.id;
}
/** Un joueur que son club ne compte pas laisser partir demande un vrai effort. */
export const prixDeVente = (m, j) =>
  Math.round(prixDemande(m, j) * ((j.contrat?.statut ?? '') === 'icone' && !j.liste ? 1.22 : 1));
/** `o` : { type, montant, bonus, acheteur, tour }. { reponse, contre?, motif } */
export function avisDuVendeur(m, j, o) {
  if (o.type === 'Achat') chercherReleve(m, j);
  const prix = prixDemande(m, j),
    vaut = o.montant + (o.valeurBonus ?? 0) + (o.apport ?? 0),
    clause = j.contrat?.clause;
  if (j.poste === 'GK' && m.effectif(j.clubId).filter((x) => x.poste === 'GK').length <= 2)
    return { reponse: 'non', motif: 'Le club n’a pas assez de gardiens pour vendre.' };
  if (clause && o.type === 'Achat' && o.montant >= clause)
    return { reponse: 'oui', motif: 'La clause de départ est atteinte.' };
  if (o.type !== 'Achat') {
    const s = j.contrat?.statut ?? statutPour(m, j, j.clubId),
      utile = ['icone', 'pilier', 'titulaire'].includes(s) && !j.liste,
      frais = arrondirMontant(prix * 0.06);
    if (utile) return { reponse: 'non', motif: 'Le club compte sur lui cette saison.' };
    if (o.type === 'Prêt avec obligation' && (o.option ?? 0) < prix * (o.condition ? 1 : 0.9))
      return {
        reponse: o.tour >= 3 ? 'non' : 'contre',
        contre: frais,
        option: prix,
        motif: o.condition
          ? 'Avec une condition, le club veut le prix complet.'
          : 'L’obligation d’achat est trop basse.',
      };
    if (vaut >= frais * 0.8) return { reponse: 'oui', motif: 'Le prêt convient au club.' };
    return { reponse: o.tour >= 3 ? 'non' : 'contre', contre: frais, motif: 'Le club demande une indemnité de prêt.' };
  }
  const cible = prixDeVente(m, j);
  if (vaut >= cible * 0.97) return { reponse: 'oui', motif: 'Le montant convient au club.' };
  if (vaut < cible * 0.45 || o.tour >= 3)
    return {
      reponse: 'non',
      motif: vaut < cible * 0.45 ? 'L’offre est trop loin de ses attentes.' : 'Le club met fin aux discussions.',
    };
  /* la contre-offre se rapproche à chaque tour */
  return {
    reponse: 'contre',
    contre: arrondirMontant(Math.max(vaut, cible * (1.06 - o.tour * 0.03)) - (o.apport ?? 0)),
    motif: 'Le club attend davantage.',
  };
}

/* ---------- L'acheteur dirigé par le jeu ---------- */
/** Besoins d'un club par poste : [{ poste, score, raison }], du plus pressant au moins pressant. */
export function besoins(m, clubId) {
  const c = m.clubs.get(clubId),
    l = m.effectif(clubId),
    postes = FORMATIONS[c.coach.formation].postes.map((p) => p.poste),
    r = [];
  for (const p of new Set(postes)) {
    const n = postes.filter((x) => x === p).length,
      bons = l.filter((j) => familiarite(j, p) >= 85).sort((a, b) => b.moy - a.moy),
      titulaires = bons.slice(0, n),
      moy = titulaires.length ? titulaires.reduce((s, j) => s + j.moy, 0) / titulaires.length : 45,
      score =
        0.3 * borner((c.niveau + 1 - moy) * 12) +
        0.25 * borner(((2 * n + (p === 'G' ? 1 : 0) - bons.length) / n) * 60) +
        0.2 * borner((n - titulaires.filter((j) => familiarite(j, p) >= 95).length) * 60) +
        0.1 *
          borner(bons.filter((j) => j.liste || (j.contrat && joursEntre(m.date, j.contrat.fin) < 200)).length * 35) +
        0.1 * borner(bons.filter((j) => j.blessure && j.blessure.gravite > 50).length * 60) +
        0.05 * borner(titulaires.filter((j) => ageDe(j, m.date) > 31).length * 60);
    r.push({ poste: p, base: VERS_BASE[p][0], score, moy });
  }
  return r.sort((a, b) => b.score - a.score || (a.poste < b.poste ? -1 : 1));
}
