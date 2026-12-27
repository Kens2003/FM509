/**
 * Le marché des transferts. Trois décisions séparées : le club acheteur, le club vendeur, puis le joueur. Les mêmes
 * règles valent pour le joueur humain et pour les clubs dirigés par le jeu. Les notes d'intérêt et le potentiel restent
 * cachés : les écrans reçoivent une réponse et ses raisons. Montants en centimes. Aucun accès à la page.
 */
import { relationAvec } from './presse/relations.js';
import { joursEntre } from '../donnees/services/calculAge.js';
import { empreinte, generateur } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { FORMATIONS } from '../tactique/formations.js';
import { VERS_BASE, familiarite } from '../tactique/onze.js';
import { ageDe, salaireDe, statut, valeurDe } from './joueurs.js';
import { equivalent } from './clauses.js';
import { disponible } from './finances.js';

const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/* ---------- La place d'un joueur dans un club ---------- */
/** Places que ses postes occupent dans la formation d'un club. */
function placesPour(club, poste) {
  const f = FORMATIONS[club.coach.formation].postes;
  return Math.max(1, f.filter((p) => VERS_BASE[p.poste][0] === poste || VERS_BASE[p.poste].includes(poste)).length);
}
/** Statut réaliste, d'après la concurrence au poste. */
export function statutPour(m, j, clubId) {
  const club = m.clubs.get(clubId),
    rivaux = m.effectif(clubId).filter((x) => x.id !== j.id && x.poste === j.poste),
    devant = rivaux.filter((x) => x.moy > j.moy || (x.moy === j.moy && x.id < j.id)).length,
    n = placesPour(club, j.poste),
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
    /* sans club, il compare à une simple attente */
    seuil = reste ? reste.total : 36,
    ecart =
      vise.total -
      seuil +
      (j.liste ? 6 : 0) +
      (ageDe(j, m.date) > 32 ? 3 : 0) +
      gouts(m, j, offre) +
      lien(m, j, clubId),
    pire = Object.keys(POIDS_INTERET)
      .map((k) => [k, (vise[k] - (reste?.[k] ?? 45)) * POIDS_INTERET[k]])
      .sort((a, b) => a[1] - b[1])[0][0],
    attendu = salaireAttendu(m, j, clubId);
  /* aucun salaire ne compense un projet trop éloigné */
  if (vise.projet < 14 && ecart < 12)
    return { reponse: 'non', motif: `Refus : ${PHRASES.projet} ne lui convient pas.` };
  if (offre.salaire < attendu * 0.93 && ecart > -14)
    return { reponse: 'contre', salaire: attendu, motif: 'Il demande un salaire plus élevé.' };
  if (ecart >= 1.5) return { reponse: 'oui', motif: 'Il accepte de rejoindre le club.' };
  if (ecart > -7) {
    const salaire = arrondirMontant(attendu * (1.08 - ecart * 0.025));
    if (offre.salaire >= salaire) return { reponse: 'oui', motif: 'Il accepte de rejoindre le club.' };
    return { reponse: 'contre', salaire, motif: 'Il hésite et demande un effort sur le salaire.' };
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
  return arrondirMontant(Math.max(10_000_000, valeurDe(j, m.date) * f));
}
/** Un joueur que son club ne compte pas laisser partir demande un vrai effort. */
export const prixDeVente = (m, j) =>
  Math.round(prixDemande(m, j) * ((j.contrat?.statut ?? '') === 'icone' && !j.liste ? 1.22 : 1));
/** `o` : { type, montant, bonus, acheteur, tour }. { reponse, contre?, motif } */
export function avisDuVendeur(m, j, o) {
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
function noterCible(m, j, clubId, besoin) {
  const c = m.clubs.get(clubId),
    prix = j.clubId ? prixDemande(m, j) : 0,
    age = ageDe(j, m.date);
  return (
    0.3 * borner(50 + (j.moy - Math.max(besoin.moy, c.niveau - 4)) * 9) +
    0.18 * borner(100 - (100 * prix) / Math.max(1, disponible(c.fin))) +
    0.18 * familiarite(j, besoin.poste) +
    0.14 * borner(60 + (c.niveau - j.moy) * 8 + (j.liste ? 20 : 0)) +
    0.1 * borner((j.potentiel - j.moy) * 8 + (27 - age) * 4) +
    0.1 * besoin.score
  );
}
/** Chance qu'un club se penche sur le marché aujourd'hui : plus forte au début et à la fin de la période. */
const ACTIVITE = 0.4;
export function jourDeMarche(m) {
  for (const c of m.clubs.values()) {
    if (c.id === m.moi || !c.ligue) continue;
    const h = m.horizon(c.id),
      R = generateur(m.graine, c.id, m.date, 'marche');
    if (!h.ouvert) {
      if (R() < 0.004) recruter(m, c, R, true);
      continue;
    }
    if (R() < ACTIVITE * (h.jours < 6 ? 2.6 : 1)) recruter(m, c, R, false);
    if (R() < 0.02) preter(m, c, R);
  }
  if (m.moi && m.horizon(m.moi).ouvert) solliciter(m);
}
/** Un club cherche un renfort. Rend l'opération réussie, ou null. */
export function recruter(m, c, R, libresSeulement) {
  const besoin = besoins(m, c.id)[R() < 0.7 ? 0 : 1];
  if (!besoin || besoin.score < (libresSeulement ? 45 : 30) || m.effectif(c.id).length >= 32) return null;
  const vus = m.parPoste(besoin.base),
    cibles = [];
  for (let k = 0; k < 120 && cibles.length < 18; k++) {
    const j = vus[Math.floor(R() * vus.length)];
    if (!j || cibles.includes(j) || j.clubId === c.id || j.clubId === m.moi || j.pret || j.retraite || j.fictif)
      continue;
    if (libresSeulement && j.clubId) continue;
    if (j.moy < c.niveau - 5 || j.moy > c.niveau + 8 || (j.recrute && joursEntre(j.recrute, m.date) < 300)) continue;
    if (j.clubId && prixDemande(m, j) > disponible(c.fin)) continue;
    cibles.push(j);
  }
  for (const j of cibles
    .map((x) => [noterCible(m, x, c.id, besoin), x])
    .sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1))
    .slice(0, 3)
    .map((x) => x[1])) {
    const s = statutPour(m, j, c.id);
    let montant = j.clubId ? arrondirMontant(prixDemande(m, j) * (0.88 + R() * 0.12)) : 0,
      salaire = salaireAttendu(m, j, c.id),
      ok = !j.clubId;
    for (let tour = 1; !ok && tour <= 3; tour++) {
      const a = avisDuVendeur(m, j, { type: 'Achat', montant, tour });
      if (a.reponse === 'oui') ok = true;
      else if (a.reponse === 'contre' && a.contre <= disponible(c.fin)) montant = a.contre;
      else break;
    }
    if (!ok) continue;
    for (let tour = 0; tour < 2; tour++) {
      const a = avisDuJoueur(m, j, c.id, { statut: s, salaire });
      if (a.reponse === 'oui') {
        const op = {
            ...{ id: `op-${m.date}-${c.id}-${j.id}`, type: j.clubId ? 'achat' : 'libre', joueurId: j.id, de: j.clubId },
            ...{
              vers: c.id,
              montant,
              salaire,
              duree: ageDe(j, m.date) > 31 ? 1 + Math.floor(R() * 2) : 3 + Math.floor(R() * 3),
              statut: s,
              ...(montant > 1_500_000_000
                ? {
                    versements: 1 + Math.floor(R() * 3),
                    revente: ageDe(j, m.date) <= 22 && R() < 0.4 ? 10 : 0,
                    bonus: R() < 0.3 ? { matchs: arrondirMontant(montant * 0.05) } : {},
                  }
                : {}),
            },
          },
          refus = m.appliquer(op);
        return refus.length ? null : op;
      }
      if (a.reponse !== 'contre' || a.salaire > salaire * 1.25) break;
      salaire = a.salaire;
    }
  }
  return null;
}
/** Un jeune sans temps de jeu part en prêt là où il jouera. */
function preter(m, c, R) {
  const l = m
    .effectif(c.id)
    .filter(
      (j) =>
        !j.pret &&
        !j.blessure &&
        !j.recrute &&
        ageDe(j, m.date) <= 22 &&
        ['pari', 'espoir', 'profondeur'].includes(statutPour(m, j, c.id)),
    );
  if (!l.length || m.effectif(c.id).length < 23) return null;
  const j = l[Math.floor(R() * l.length)],
    clubs = [...m.clubs.values()].filter((x) => x.ligue && x.id !== c.id && x.id !== m.moi && m.horizon(x.id).ouvert);
  let mieux = null;
  for (let k = 0; k < 14; k++) {
    const x = clubs[Math.floor(R() * clubs.length)];
    if (!x || m.effectif(x.id).length >= 30 || Math.abs(x.niveau - j.moy) > 7) continue;
    const s = statutPour(m, j, x.id),
      note = noterPret(m, j, x, s);
    if (statut(s).part >= 0.4 && (!mieux || note > mieux.note)) mieux = { x, s, note };
  }
  if (!mieux) return null;
  const op = {
    ...{
      id: `op-${m.date}-${c.id}-${j.id}-pret`,
      type: 'pret',
      joueurId: j.id,
      de: c.id,
      vers: mieux.x.id,
      montant: 0,
    },
    ...{ salaire: j.contrat.salaire, part: 0.5, finPret: m.finSaison(), statut: mieux.s },
  };
  return m.appliquer(op).length ? null : op;
}
/** Meilleure destination d'un prêt. */
export function noterPret(m, j, c, s = statutPour(m, j, c.id)) {
  return (
    0.28 * statut(s).part * 100 +
    0.22 * (c.division === 1 ? 80 : 55) +
    0.2 * borner(100 - Math.abs(c.niveau - j.moy) * 9) +
    0.15 * (c.jeunes ?? 50) +
    0.1 * (c.coach.formation ? 70 : 50) +
    0.05 * (c.fin.caisse > 0 ? 80 : 20)
  );
}
/** Un club extérieur fait une offre pour un joueur du club dirigé par l'humain. */
function solliciter(m) {
  const R = generateur(m.graine, m.date, 'offre-recue'),
    l = m
      .effectif(m.moi)
      .filter((j) => !j.pret && !j.intransferable && !(j.recrute && joursEntre(j.recrute, m.date) < 200));
  const enVente = l.filter((j) => j.liste);
  if (!l.length || R() > 0.07 + (enVente.length ? 0.14 : 0)) return;
  const j = enVente.length && R() < 0.7 ? enVente[Math.floor(R() * enVente.length)] : l[Math.floor(R() * l.length)];
  const encours = m.dossiers.filter(
    (o) => o.joueurId === j.id && ['attente', 'contre', 'acceptee', 'suspendue'].includes(o.statut),
  );
  /* deux clubs au plus peuvent se disputer le même joueur */
  if (encours.length > 1) return;
  const prix = prixDemande(m, j),
    clubs = [...m.clubs.values()].filter(
      (c) =>
        c.ligue &&
        c.id !== m.moi &&
        encours[0]?.clubId !== c.id &&
        !(m.memoires[`recue|${j.id}|${c.id}`] && joursEntre(m.memoires[`recue|${j.id}|${c.id}`].date, m.date) < 60) &&
        disponible(c.fin) >= prix * 0.8 &&
        Math.abs(c.niveau - j.moy) < 6 &&
        m.horizon(c.id).ouvert,
    );
  for (let k = 0; k < 6 && clubs.length; k++) {
    const c = clubs[Math.floor(R() * clubs.length)],
      s = statutPour(m, j, c.id),
      a = avisDuJoueur(m, j, c.id, { statut: s, salaire: salaireAttendu(m, j, c.id) });
    if (a.reponse === 'non') continue;
    m.recevoirOffre(j, c, arrondirMontant(prix * (0.72 + R() * 0.34)));
    return;
  }
}
