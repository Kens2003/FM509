/**
 * Les clubs dirigés par le jeu sur le marché : ils cherchent un renfort, se disputent une cible, remplacent un départ,
 * prêtent, ou attendent une vente. Chaque dossier passe par les mêmes contrôles que ceux du manager. Les décisions
 * laissent une trace courte, avec la raison d'un refus et la solution choisie ensuite. Montants en centimes. Aucun accès
 * à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { empreinte, generateur } from '../donnees/services/hasard.js';
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { familiarite } from '../tactique/onze.js';
import { estRival, phase } from './chronique.js';
import { disponible } from './finances.js';
import { ageDe, statut, valeurDe } from './joueurs.js';
import {
  avisDuJoueur,
  avisDuVendeur,
  besoins,
  prixDeVente,
  prixDemande,
  salaireAttendu,
  statutPour,
} from './marche.js';

const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
/**
 * `activite` : chance qu'un club étudie un dossier un jour ordinaire ; `fin` : multiplicateur des derniers jours.
 * `besoin` : note à partir de laquelle il bouge ; `envie` : seuil d'un club riche, qui recrute aussi pour progresser.
 * `max` et `large` : taille d'effectif au-delà de laquelle il n'achète plus, ou seulement s'il lui manque un poste.
 */
const REGLAGES = {
  ...{ activite: 0.27, fin: 2.2, besoin: 23, envie: 17, max: 32, large: 26 },
  ...{ surenchere: 0.18, prets: 0.03, releve: 0.4, interne: 0.35, traces: 60 },
};

/* ---------- Mémoire des décisions ---------- */
const fenetre = (m) => `${m.annee}-${m.date.slice(5, 7) >= '06' && m.date.slice(5, 7) <= '10' ? 'ete' : 'hiver'}`;
function memoire(m) {
  const quand = fenetre(m);
  if (m.mercato?.fenetre !== quand) m.mercato = { fenetre: quand, compte: {}, traces: m.mercato?.traces ?? [] };
  return m.mercato;
}
/** Compte une issue : besoin, budget, prix, interet, salaire, reglement, achat, libre, pret, attente, interne. */
export function compter(m, issue) {
  const { compte } = memoire(m);
  compte[issue] = (compte[issue] ?? 0) + 1;
}
function tracer(m, x) {
  const { traces } = memoire(m);
  traces.push({ date: m.date, ...x });
  if (traces.length > REGLAGES.traces) traces.splice(0, traces.length - REGLAGES.traces);
}

/* ---------- Une journée ---------- */
export function jour(m) {
  for (const c of m.clubs.values()) {
    if (c.id === m.moi || !c.ligue) continue;
    const h = m.horizon(c.id),
      R = generateur(m.graine, c.id, m.date, 'marche');
    if (!h.ouvert) {
      if (R() < 0.004) recruter(m, c, R, { libres: true });
      continue;
    }
    if (/-(02|16)$/.test(m.date)) degraisser(m, c);
    if (c.aRemplacer?.length && R() < REGLAGES.releve) remplacer(m, c, R);
    if (R() < REGLAGES.activite * (h.jours < 6 ? REGLAGES.fin : 1)) recruter(m, c, R);
    if (R() < REGLAGES.prets) preter(m, c, R);
  }
  if (m.moi && m.horizon(m.moi).ouvert) solliciter(m);
}
/** Deux fois par mois, un club trop fourni rend disponibles ceux qui ne jouent pas. */
function degraisser(m, c) {
  const l = m.effectif(c.id).filter((j) => !j.pret && !j.fictif && j.poste !== 'GK');
  if (l.length <= 24) return;
  let n = Math.min(4, l.length - 24) - l.filter((j) => j.liste).length;
  for (const j of [...l].sort((a, b) => a.moy - b.moy)) {
    if (n <= 0) return;
    if (j.liste || ageDe(j, m.date) <= 21 || statut(statutPour(m, j, c.id)).part > 0.25) continue;
    j.liste = true;
    n--;
  }
}

/* ---------- Un départ à compenser ---------- */
/** Un club vient de perdre un joueur qui comptait : il lui faut une réponse. */
export function depart(m, j, de, role) {
  const c = m.clubs.get(de);
  if (!c?.ligue || de === m.moi || statut(role).part < 0.42) return;
  (c.aRemplacer ??= []).push({
    ...{ poste: j.poste, moy: j.moy, joueurId: j.id, date: m.date, suite: m.transferts.at(-1).id, essais: 0 },
  });
  if (c.aRemplacer.length > 4) c.aRemplacer.shift();
}
const joue = (j, m) => ageDe(j, m.date) <= 21;
/** Solution interne d'abord si elle existe, puis le marché, puis un prêt ; sinon, on attend. */
function remplacer(m, c, R) {
  const x = c.aRemplacer[0],
    fini = () => c.aRemplacer.shift(),
    parti = { clubId: c.id, joueurId: x.joueurId, suite: x.suite };
  if (joursEntre(x.date, m.date) > 45 || x.essais >= 8) {
    fini();
    compter(m, 'attente');
    return tracer(m, { ...parti, issue: 'attente' });
  }
  if (!x.essais++) {
    const interne = m
      .effectif(c.id)
      .filter((j) => !j.pret && familiarite(j, posteTactique(m, c, x.poste)) >= 85)
      .sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1))
      .find((j) => j.moy >= x.moy - 2 || (joue(j, m) && j.moy >= x.moy - 6));
    if (interne && R() < REGLAGES.interne) {
      fini();
      compter(m, 'interne');
      return tracer(m, { ...parti, issue: 'interne', choisi: interne.id });
    }
  }
  const op =
    recruter(m, c, R, { voulu: x }) ??
    (x.essais >= 5 ? emprunter(m, c, besoinDe(m, c, x), R, { suite: x.suite }) : null);
  if (!op) return;
  fini();
  tracer(m, { ...parti, issue: op.type, choisi: op.joueurId, montant: op.montant });
}
const besoinDe = (m, c, x) => {
  const l = besoins(m, c.id),
    b = l.find((y) => y.base === x.poste) ?? l[0];
  return b && { ...b, base: x.poste, score: Math.max(60, b.score) };
};
const posteTactique = (m, c, base) => besoins(m, c.id).find((y) => y.base === base)?.poste ?? 'MC';

/* ---------- Recruter ---------- */
function noterCible(m, j, c, besoin) {
  const prix = j.clubId ? prixDemande(m, j) : 0,
    age = ageDe(j, m.date);
  return (
    0.3 * borner(50 + (j.moy - Math.max(besoin.moy, c.niveau - 4)) * 9) +
    0.18 * borner(100 - (100 * prix) / Math.max(1, disponible(c.fin))) +
    0.18 * familiarite(j, besoin.poste) +
    0.14 * borner(60 + (c.niveau - j.moy) * 8 + (j.liste ? 20 : 0)) +
    0.1 * borner((j.potentiel - j.moy) * 8 + (27 - age) * 4) +
    0.1 * besoin.score +
    /* en crise ou en reconstruction, on préfère la jeunesse aux noms installés */
    (['crise', 'reconstruction'].includes(phase(m, c.id)) ? borner(28 - age, -6, 8) * 1.2 : 0)
  );
}
/** Un club cherche un renfort. Rend l'opération réussie, ou null. `voulu` : départ à remplacer. */
export function recruter(m, c, R, { libres = false, voulu = null } = {}) {
  const taille = m.effectif(c.id).length,
    /* deux gardiens de bon niveau suffisent : on n'en change pas pour le plaisir */
    l = besoins(m, c.id).filter(
      (b) =>
        b.poste !== 'G' ||
        b.moy < c.niveau - 5 ||
        m.effectif(c.id).filter((j) => j.poste === 'GK').length < 2 ||
        R() < 0.12,
    ),
    besoin = voulu ? besoinDe(m, c, voulu) : l[R() < 0.6 ? 0 : R() < 0.7 ? 1 : 2],
    riche = disponible(c.fin) > c.fin.revenus * 0.1,
    seuil = libres ? 45 : (riche ? REGLAGES.envie : REGLAGES.besoin) + (taille > REGLAGES.large ? 14 : 0);
  if (!besoin || besoin.score < seuil || taille >= REGLAGES.max) {
    if (!libres) compter(m, 'besoin');
    return null;
  }
  const vus = m.parPoste(besoin.base),
    cibles = [];
  let chers = 0;
  for (let k = 0; k < 130 && cibles.length < 20; k++) {
    const j = vus[Math.floor(R() * vus.length)];
    if (!j || cibles.includes(j) || j.clubId === c.id || j.clubId === m.moi || j.pret || j.retraite || j.fictif)
      continue;
    if (libres && j.clubId) continue;
    if (j.moy < c.niveau - 5 || j.moy > c.niveau + 8 || (j.recrute && joursEntre(j.recrute, m.date) < 300)) continue;
    /* un renfort doit apporter quelque chose : du niveau tout de suite, ou de l'avenir */
    if (voulu ? j.moy < voulu.moy - 5 : j.moy < besoin.moy - 1 && ageDe(j, m.date) > 22) continue;
    if (j.clubId && valeurDe(j, m.date) * 0.85 > disponible(c.fin)) {
      chers++;
      continue;
    }
    /* déjà deux joueurs au moins aussi bons à ce poste : l'achat n'apporterait rien, sauf pour l'avenir */
    if (
      !voulu &&
      ageDe(j, m.date) > 23 &&
      m.effectif(c.id).filter((x) => x.poste === j.poste && x.moy >= j.moy).length >= 2
    )
      continue;
    cibles.push(j);
  }
  if (!cibles.length) {
    compter(m, chers ? 'budget' : 'besoin');
    /* sans moyens, il regarde les prêts ou attend une vente */
    return chers && R() < 0.35 ? emprunter(m, c, besoin, R) : null;
  }
  let raison = null;
  for (const j of cibles
    .map((x) => [noterCible(m, x, c, besoin), x])
    .sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1))
    .slice(0, 5)
    .map((x) => x[1])) {
    const r = tenter(m, c, j, R, voulu?.suite);
    if (!r.refus) return r;
    raison = r.refus;
    compter(m, raison);
  }
  if (raison && raison !== 'reglement' && taille < REGLAGES.large && R() < 0.25) return emprunter(m, c, besoin, R);
  return null;
}
/**
 * Un club ne vend pas son noyau au premier venu. Un joueur important ne part que si quelque chose l'explique : contrat
 * court, caisse vide, club plus grand, ou joueur mis en vente. Jamais plus de deux titulaires par période, et presque
 * jamais vers un rival. La réponse vaut pour toute la période : insister ne change rien.
 */
function vendeurOuvert(m, c, j) {
  const v = m.clubs.get(j.clubId),
    tire = (empreinte(`${m.graine}|${v.id}|${j.id}|${c.id}|${fenetre(m)}|vente`) % 1000) / 1000,
    part = statut(j.contrat?.statut ?? statutPour(m, j, v.id)).part;
  if (estRival(m, v.id, c.id)) return part < 0.42 ? tire < 0.3 : tire < 0.01;
  if (j.liste || part < 0.42) return true;
  const perdus = m.transferts.filter(
    (t) => t.annee === m.annee && t.de === v.id && t.type === 'Transfert' && t.role >= 0.42,
  ).length;
  if (perdus >= 2) return false;
  const reste = j.contrat ? joursEntre(m.date, j.contrat.fin) / 365 : 0,
    chance =
      (part >= 0.7 ? 0.07 : 0.2) +
      (reste < 1.1 ? 0.3 : reste < 2 ? 0.1 : 0) +
      (v.fin.caisse < v.fin.revenus * 0.06 ? 0.2 : 0) +
      borner((c.niveau - v.niveau) * 0.035, -0.1, 0.3) +
      (c.division < v.division ? 0.1 : 0);
  /* deux grands du même championnat se renforcent rarement l'un l'autre */
  return tire < chance * (c.ligue === v.ligue && Math.min(c.niveau, v.niveau) >= 82 ? 0.3 : 1);
}
/** Un joueur qui compte dans son club ne descend pas de plusieurs étages, sauf s'il est poussé dehors ou âgé. */
const recul = (m, c, j) =>
  Boolean(j.clubId) &&
  !j.liste &&
  ageDe(j, m.date) < 32 &&
  m.clubs.get(j.clubId).niveau - c.niveau > (statut(j.contrat?.statut).part >= 0.42 ? 3.5 : 7);
/** Va au bout d'un dossier. Rend l'opération, ou { refus } : prix, budget, interet, salaire, reglement, surenchere. */
function tenter(m, c, j, R, suite = null) {
  const s = statutPour(m, j, c.id),
    /* l'agent est approché avant le club : inutile de payer pour un joueur qui ne viendra pas */
    avis = avisDuJoueur(m, j, c.id, { statut: s, salaire: salaireAttendu(m, j, c.id) });
  if (avis.reponse === 'non' || recul(m, c, j)) return { refus: 'interet' };
  let montant = 0;
  if (j.clubId) {
    if (!vendeurOuvert(m, c, j)) return { refus: 'prix' };
    montant = arrondirMontant(prixDemande(m, j) * (0.86 + R() * 0.14));
    let ok = false;
    for (let tour = 1; !ok && tour <= 3; tour++) {
      if (montant > disponible(c.fin)) return { refus: 'budget' };
      const a = avisDuVendeur(m, j, { type: 'Achat', montant, tour });
      if (a.reponse === 'oui') ok = true;
      else if (a.reponse === 'contre') montant = a.contre;
      else return { refus: 'prix' };
    }
    if (!ok) return { refus: 'prix' };
    if (montant >= 500_000_000 && R() < REGLAGES.surenchere) {
      const rival = encherir(m, c, j, montant, R);
      if (rival.gagne && vendeurOuvert(m, rival.club, j)) {
        const op = conclure(m, rival.club, j, rival.montant, R, null);
        if (!op.refus) {
          compter(m, 'surenchere');
          tracer(m, {
            ...{ clubId: c.id, joueurId: j.id, issue: 'surenchere', rival: rival.club.id, montant: rival.montant },
          });
          return { refus: 'surenchere' };
        }
      } else if (!rival.gagne) montant = rival.montant;
    }
  }
  return conclure(m, c, j, montant, R, suite);
}
/** Somme qu'un club accepte de mettre pour une cible : son besoin, son caractère, ses moyens. */
export function plafondPour(m, c, j) {
  const besoin = besoins(m, c.id).find((b) => b.base === j.poste)?.score ?? 15;
  return Math.min(
    disponible(c.fin),
    Math.round(
      prixDeVente(m, j) *
        (0.94 + besoin / 330 + (empreinte(`${m.graine}|${c.id}|${j.id}|${m.annee}|envie`) % 100) / 500),
    ),
  );
}
/** Clubs qui pourraient vraiment se mêler d'un dossier : besoin, moyens et joueur d'accord. Le plus motivé d'abord. */
export function rivauxPour(m, j, sauf, R, { minimum = 0, n = 14 } = {}) {
  const tous = [...m.clubs.values()].filter(
      (x) =>
        x.ligue &&
        x.id !== m.moi &&
        !sauf.includes(x.id) &&
        x.id !== j.clubId &&
        Math.abs(x.niveau - j.moy) <= 6 &&
        disponible(x.fin) >= minimum &&
        !x.surveillance?.interdit &&
        m.effectif(x.id).length < REGLAGES.max &&
        m.horizon(x.id).ouvert,
    ),
    l = [];
  for (let k = 0; k < n && tous.length; k++) {
    const [x] = tous.splice(Math.floor(R() * tous.length), 1),
      max = plafondPour(m, x, j);
    if (max < minimum) continue;
    const a = avisDuJoueur(m, j, x.id, { statut: statutPour(m, j, x.id), salaire: salaireAttendu(m, j, x.id) });
    if (a.reponse !== 'non' && !recul(m, x, j)) l.push({ club: x, max });
  }
  return l.sort((a, b) => b.max - a.max || (a.club.id < b.club.id ? -1 : 1));
}
function encherir(m, c, j, montant, R) {
  const [rival] = rivauxPour(m, j, [c.id], R, { minimum: Math.round(montant * 1.03), n: 8 }),
    max = Math.max(montant, plafondPour(m, c, j));
  if (!rival) return { gagne: false, montant };
  if (rival.max > max) return { gagne: true, club: rival.club, montant: arrondirMontant(max * 1.02) };
  return { gagne: false, montant: Math.min(max, arrondirMontant(rival.max * 1.02)) };
}
/** Un concurrent battu ailleurs signe le joueur pour son compte. */
export const conclureAchat = (m, c, j, montant) =>
  disponible(c.fin) >= montant && !conclure(m, c, j, montant, generateur(m.graine, m.date, j.id, c.id), null).refus;
/** Contrat du joueur, puis enregistrement. */
function conclure(m, c, j, montant, R, suite) {
  const s = statutPour(m, j, c.id),
    age = ageDe(j, m.date);
  let salaire = salaireAttendu(m, j, c.id);
  for (let tour = 0; tour < 3; tour++) {
    const a = avisDuJoueur(m, j, c.id, { statut: s, salaire });
    if (a.reponse === 'non') return { refus: 'interet' };
    if (a.reponse === 'contre') {
      if (a.salaire > salaireAttendu(m, j, c.id) * 1.3) return { refus: 'salaire' };
      salaire = a.salaire;
      continue;
    }
    const gros = montant > 1_000_000_000,
      op = {
        ...{ id: `op-${m.date}-${c.id}-${j.id}`, type: j.clubId ? 'achat' : 'libre', joueurId: j.id, de: j.clubId },
        ...{ vers: c.id, montant, salaire, statut: s },
        duree: age > 31 ? 1 + Math.floor(R() * 2) : 3 + Math.floor(R() * 3),
        ...(gros
          ? {
              versements: 1 + Math.floor(R() * 3),
              revente: age <= 22 && R() < 0.4 ? 10 : 0,
              bonus: R() < 0.3 ? { matchs: arrondirMontant(montant * 0.05) } : {},
            }
          : {}),
        ...(suite ? { suite } : {}),
      },
      refus = m.appliquer(op);
    if (refus.length) return { refus: refus.includes('salaire') ? 'salaire' : 'reglement' };
    compter(m, op.type);
    return op;
  }
  return { refus: 'salaire' };
}

/* ---------- Prêts ---------- */
/** Sans moyens pour acheter, un club demande un joueur peu utilisé ailleurs. */
export function emprunter(m, c, besoin, R, { suite = null } = {}) {
  const vus = m.parPoste(besoin.base);
  let mieux = null;
  for (let k = 0; k < 70 && vus.length; k++) {
    const j = vus[Math.floor(R() * vus.length)];
    if (!j.clubId || j.clubId === c.id || j.clubId === m.moi || j.pret || j.fictif || j.retraite || j.blessure)
      continue;
    if (Math.abs(j.moy - c.niveau) > 6 || ageDe(j, m.date) > 27 || j.recrute || !m.clubs.get(j.clubId)?.ligue) continue;
    if (statut(j.contrat?.statut).part > 0.25 || m.effectif(j.clubId).length < 23) continue;
    const s = statutPour(m, j, c.id),
      note = noterPret(m, j, c, s);
    if (statut(s).part >= 0.4 && (!mieux || note > mieux.note)) mieux = { j, s, note };
  }
  if (!mieux) return null;
  return enregistrerPret(m, mieux.j, c, mieux.s, suite);
}
function enregistrerPret(m, j, c, s, suite = null) {
  const op = {
    ...{ id: `op-${m.date}-${j.clubId}-${j.id}-pret`, type: 'pret', joueurId: j.id, de: j.clubId, vers: c.id },
    ...{ montant: 0, salaire: j.contrat.salaire, part: 0.5, finPret: m.finSaison(), statut: s },
    ...(suite ? { suite } : {}),
  };
  if (m.appliquer(op).length) return null;
  compter(m, 'pret');
  return op;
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
  return mieux && enregistrerPret(m, j, mieux.x, mieux.s);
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

/* ---------- Nos joueurs ---------- */
const ENCOURS = ['attente', 'contre', 'acceptee', 'suspendue'];
/** Trois clubs au plus se disputent le même joueur. */
const DISPUTE = 3;
/**
 * Offres pour nos joueurs. Un joueur sur la liste attire davantage, à un prix proche de celui affiché ; un prix très
 * au-dessus du marché refroidit les clubs. Tous ont déjà parlé à l'agent : le joueur est prêt à les rejoindre.
 */
export function solliciter(m, heure = null) {
  const l = m
    .effectif(m.moi)
    .filter((j) => !j.pret && !j.intransferable && !(j.recrute && joursEntre(j.recrute, m.date) < 200));
  if (!l.length) return;
  const R = generateur(m.graine, m.date, heure ?? '', 'offre-recue');
  for (const j of l.filter((x) => x.liste)) {
    const trop = j.prixListe ? j.prixListe / prixDemande(m, j) : 1;
    if (R() < (trop > 1.6 ? 0.04 : trop > 1.25 ? 0.12 : 0.24) * (heure ? 0.35 : 1)) approcher(m, j, R);
  }
  if (R() < (heure ? 0.01 : 0.07)) approcher(m, l[Math.floor(R() * l.length)], R);
}
function approcher(m, j, R) {
  const encours = m.dossiers.filter((o) => o.joueurId === j.id && o.sens === 'recue' && ENCOURS.includes(o.statut));
  if (encours.length >= DISPUTE) return;
  const prix = prixDemande(m, j),
    recent = (c) => {
      const x = m.memoires[`recue|${j.id}|${c}`];
      return x && joursEntre(x.date, m.date) < 60;
    },
    sauf = [...m.clubs.keys()].filter((c) => encours.some((o) => o.clubId === c) || recent(c)),
    [choisi] = rivauxPour(m, j, sauf, R, { minimum: Math.round(prix * 0.7), n: 9 }).filter(
      ({ club }) =>
        avisDuJoueur(m, j, club.id, {
          ...{ statut: statutPour(m, j, club.id), salaire: arrondirMontant(salaireAttendu(m, j, club.id) * 1.15) },
        }).reponse === 'oui',
    );
  if (!choisi) return;
  /* il vise un peu sous sa limite, sans jamais dépasser le prix affiché */
  let montant = arrondirMontant(Math.min(choisi.max, prix * (0.76 + R() * 0.32)));
  if (j.prixListe) montant = Math.min(j.prixListe, arrondirMontant(Math.max(montant, j.prixListe * (0.8 + R() * 0.2))));
  montant = Math.min(montant, choisi.max);
  if (montant > 0) m.recevoirOffre(j, choisi.club, montant);
}

/* ---------- Lecture ---------- */
/** Histoires du marché : un départ, sa réponse, et la suite de la chaîne. Les plus récentes d'abord. */
export function chaines(m, n = 6) {
  const parId = new Map(m.transferts.filter((t) => t.annee === m.annee).map((t) => [t.id, t])),
    suivants = new Set([...parId.values()].map((t) => t.suite).filter(Boolean)),
    r = [];
  for (const t of [...parId.values()].reverse()) {
    if (!t.suite || suivants.has(t.id)) continue;
    const l = [t];
    while (l[0].suite && parId.has(l[0].suite) && l.length < 6) l.unshift(parId.get(l[0].suite));
    if (l.length > 1) r.push(l);
    if (r.length >= n) break;
  }
  return r;
}
