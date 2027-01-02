/**
 * Le marché des entraîneurs : jugements, départs, intérims, candidats comparés, nominations, et tout ce qui touche au
 * poste du manager humain. Les raisons sont toujours enregistrées. Aucun accès à la page.
 */
import { phase } from './chronique.js';
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { GRADES, creerCoach } from '../tactique/coach.js';
import { forceClub } from './force.js';
import * as affinites from './affinites.js';
import * as climat from './climat.js';
import * as confiance from './confiance.js';
import { travailNeuf } from './entrainement.js';
import * as carriere from './manager/index.js';
import { DELAIS_EMPLOI, NOTE_SECOURS } from './manager/reglages.js';
import { fixerObjectifs } from './objectifs.js';
import * as vie from './vie.js';

export const rangAttendu = (m, id) => {
  const c = m.clubs.get(id),
    l = [...m.divisions[c.ligue]].sort((a, b) => m.clubs.get(b).force - m.clubs.get(a).force || (a < b ? -1 : 1));
  return l.indexOf(id) + 1;
};
const indice = (g) => GRADES.indexOf(g);
const evoluerGrade = (g, n) => GRADES[Math.max(0, Math.min(GRADES.length - 1, indice(g) + n))];
const lundi = (d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 1;
const place = (n) => (n === 1 ? '1re' : `${n}e`);
/** Le manager humain ne peut pas être écarté pendant un défi : l'épreuve se juge sur sa durée. */
export const protege = (m) => m.defi?.statut === 'encours';

/* ---------- Le poste du manager humain ---------- */
export const posteNeuf = () => ({ coach: null, contrat: null, historique: [], candidatures: [], libreDepuis: null });
/** Salaire annuel d'un entraîneur, en centimes : le grade et les moyens du club. */
export const salaireDe = (c, grade) =>
  Math.round((Math.max(9_000_000, c.fin.revenus * 0.0022 * 1.22 ** (indice(grade) - 4)) * 1) / 1e6) * 1e6;
export const gradeDe = (m) => m.clubs.get(m.moi)?.coach?.grade ?? m.poste.coach?.grade ?? 'C';
/** `offre` : conditions négociées au dossier, ou null. */
function signerManager(m, c, ans = 2, offre = null, entree = 'Signature') {
  const s = (c.siege = confiance.siegeNeuf(m.date)),
    an = +m.date.slice(0, 4) + (m.date.slice(5) >= '05-01' ? 1 : 0);
  s.confiance = 66;
  m.poste.contrat = {
    ...{ clubId: c.id, debut: m.date, fin: `${an + ans - 1}-06-30`, salaire: salaireDe(c, c.coach.grade) },
  };
  m.poste.libreDepuis = null;
  m.presse.arrivee = m.date;
  carriere.signer(m, c, { offre, entree });
}
/** Un manager en poste a toujours un contrat, y compris dans une ancienne sauvegarde. */
export function verifierContrat(m, arrive = false) {
  const c = m.clubs.get(m.moi);
  if (!c || m.poste.contrat?.clubId === c.id) return;
  const { arrivee } = m.presse;
  signerManager(m, c, 2, null, 'Club choisi au départ');
  if (!arrive) m.presse.arrivee = arrivee;
}
function quitter(m, c, motif) {
  const s = confiance.siegeDe(m, c);
  m.poste.historique.push({
    ...{ clubId: c.id, debut: m.poste.contrat?.debut ?? s.depuis, fin: m.date, motif, v: s.v, n: s.n, d: s.d },
  });
}
/** Ce qu'un club peut penser du manager, sur l'échelle des niveaux de clubs. `pays` : là où son nom est jugé. */
export const reputation = (m, pays = m.clubs.get(m.moi)?.pays ?? null) =>
  m.carriere ? Math.round(62 + carriere.reputation.pertinente(m, 'emploi', pays) / 4) : reputationDeDepart(m);
/** Même note lue sur une sauvegarde d'avant les huit dimensions : grade, image, titres et derniers renvois. */
export function reputationDeDepart(m) {
  const coach = m.clubs.get(m.moi)?.coach ?? m.poste.coach,
    titres = m.archives.reduce(
      (s, a) =>
        s +
        (a.moi
          ? a.epreuves.filter((e) => e.vainqueur === a.moi).length +
            Object.values(a.classements).filter((l) => l[0][0] === a.moi).length
          : 0),
      0,
    ),
    vire = m.poste.historique.slice(-2).filter((h) => h.motif === 'licencie').length;
  return Math.round(
    60 + indice(coach?.grade ?? 'C') * 3 + (m.presse.image - 50) * 0.12 + Math.min(8, titres * 2) - vire * 2,
  );
}
/** Plus de club : le savoir-faire du manager est gardé, son ancien club cherche quelqu'un. */
function liberer(m, motif, raison) {
  const c = m.clubs.get(m.moi),
    /* comptes, bilan et promesses d'abord : ensuite, le contrat n'existe plus */
    indemnite = carriere.partir(m, motif);
  quitter(m, c, motif);
  m.poste.coach = { ...c.coach };
  Object.assign(m.poste, { contrat: null, candidatures: [], libreDepuis: m.date });
  retirerDossiers(m);
  m.moi = null;
  m.objectifs = null;
  separer(m, c, raison);
  return indemnite;
}
function retirerDossiers(m) {
  for (const o of m.dossiers)
    if (['attente', 'contre', 'acceptee', 'suspendue'].includes(o.statut)) o.statut = 'retiree';
  for (const x of m.messages) if (x.decision && !x.decision.reponse && !x.decision.poste) x.decision.reponse = 'expire';
}
export const refusDemission = (m) =>
  !m.moi ? 'Vous n’avez pas de club.' : protege(m) ? 'Un défi en cours ne permet pas de démissionner.' : null;
export function demissionner(m) {
  const non = refusDemission(m);
  if (non) throw new Error(non);
  const c = m.clubs.get(m.moi);
  liberer(m, 'demission', 'le manager a démissionné');
  vie.finDePoste(m, c, 'demission', null);
}
function licencier(m, c, raison, motif = 'licencie') {
  /* il reste à payer une partie du contrat, comme pour n'importe quel entraîneur */
  vie.finDePoste(m, c, motif, liberer(m, motif, raison), raison);
}
/** Le club est sorti des divisions jouées : le contrat s'arrête, la carrière continue ailleurs. */
export function sortirDuJeu(m) {
  const c = m.clubs.get(m.moi);
  if (!c || c.ligue) return;
  if (protege(m)) Object.assign(m.defi, { statut: 'manque', fin: m.date });
  licencier(m, c, 'le club quitte les divisions professionnelles', 'retrait');
}

/* ---------- La direction face au manager humain ---------- */
const REUNIONS = 45;
/** Points demandés sur les prochains matchs : à la portée d'une équipe de ce rang, un peu en dessous de son rythme. */
function ultimatum(m, c, matchs, dur = 0) {
  const n = m.divisions[c.ligue].length,
    rythme = 2.05 - (1.15 * (rangAttendu(m, c.id) - 1)) / (n - 1);
  return { points: Math.max(2, Math.round(matchs * rythme * 0.72) + dur), matchs, depuis: m.date };
}
export const OPTIONS_REUNION = [
  { id: 'plan', nom: 'Présenter un plan précis', confirmer: 'Vous serez jugé sur vos cinq prochains matchs.' },
  { id: 'temps', nom: 'Demander du temps', confirmer: 'La direction peut accepter, ou fixer une échéance courte.' },
  { id: 'assumer', nom: 'Assumer les résultats', confirmer: 'Vous reconnaissez les torts et acceptez une échéance.' },
  { id: 'contester', nom: 'Contester ce jugement', confirmer: 'Vos rapports avec la direction vont se tendre.' },
];
/** Réponse du manager à la réunion. Rend la phrase de conclusion. */
export function repondreReunion(m, choix) {
  const c = m.clubs.get(m.moi),
    s = c && confiance.siegeDe(m, c);
  if (!s) return null;
  const type = confiance.caractere(m, c),
    clement = ['patiente', 'fidele', 'jeunes'].includes(type),
    excuses = confiance.elements(m, c).l.some((x) => ['blessures', 'nouveau'].includes(x.cle)),
    { ecart, gagner } = carriere.personne;
  let sursis = null;
  /* garder son calme aide un peu à convaincre, jamais à effacer les résultats */
  s.confiance += ecart(m, 'pression') * 3;
  gagner(m, 'pression', 0.4);
  if (choix === 'plan') {
    s.confiance += 7;
    sursis = ultimatum(m, c, 5);
  } else if (choix === 'temps') {
    s.confiance += clement ? 9 : 3;
    if (!clement) sursis = ultimatum(m, c, 4);
  } else if (choix === 'assumer') {
    s.confiance += 5;
    s.conflit = Math.max(0, s.conflit - 3);
    sursis = ultimatum(m, c, 6);
  } else {
    /* contester ne passe que si les circonstances donnent raison au manager */
    s.confiance += excuses ? 6 : -4;
    s.conflit = Math.min(20, s.conflit + (excuses ? 2 : 6) * (1 - ecart(m, 'conflits') * 0.4));
    if (!excuses) sursis = ultimatum(m, c, 4, 1);
  }
  s.confiance = Math.min(100, Math.max(0, s.confiance));
  s.sursis = sursis;
  const suite = sursis
    ? `Il vous faut ${sursis.points} points sur les ${sursis.matchs} prochains matchs.`
    : 'Aucune échéance n’est fixée, mais la direction reste attentive.';
  vie.poster(m, {
    ...{ type: 'club', de: 'Direction', lien: 'manager?onglet=direction', objet: 'Conclusion de la réunion', lu: true },
    corps: [
      {
        plan: 'Votre plan est accepté.',
        temps: clement ? 'Du temps vous est accordé.' : 'Le temps presse, selon la direction.',
      }[choix] ??
        (choix === 'assumer'
          ? 'Votre franchise est appréciée.'
          : excuses
            ? 'La direction reconnaît des circonstances difficiles.'
            : 'Votre réponse a déplu.'),
      suite,
    ],
  });
  return suite;
}
/** Points pris depuis l'échéance fixée par la direction. */
export function suiviSursis(m) {
  const s = m.clubs.get(m.moi)?.siege?.sursis;
  if (!s) return null;
  const l = m.saison.matchs
    .filter((x) => x.score && x.date >= s.depuis && [x.dom, x.ext].includes(m.moi))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, s.matchs);
  const pts = l.reduce((t, x) => {
    const [a, b] = x.dom === m.moi ? x.score : [x.score[1], x.score[0]];
    return t + (a > b ? 3 : a === b ? 1 : 0);
  }, 0);
  return { ...s, joues: l.length, pris: pts };
}
function jugerSursis(m, c, s) {
  const x = suiviSursis(m);
  if (!x) return;
  if (x.pris >= x.points) {
    s.sursis = null;
    s.confiance = Math.min(100, s.confiance + 15);
    s.reunion = m.date;
    vie.poster(m, {
      ...{ type: 'club', de: 'Direction', lien: 'manager?onglet=direction', objet: 'L’objectif fixé est atteint' },
      corps: [`Vous avez pris ${x.pris} points en ${x.joues} matchs. La direction vous renouvelle sa confiance.`],
    });
  } else if (x.joues >= x.matchs || x.points - x.pris > 3 * (x.matchs - x.joues)) {
    s.sursis = null;
    if (!protege(m)) return licencier(m, c, `${x.pris} points pris sur les ${x.points} demandés par la direction`);
    s.confiance = Math.min(s.confiance, 30);
    vie.poster(m, {
      ...{ type: 'club', de: 'Direction', lien: 'manager?onglet=direction', objet: 'L’objectif fixé est manqué' },
      corps: ['Vous gardez votre poste jusqu’au terme du défi, mais la direction est très déçue.'],
    });
  }
}
function semaineDuManager(m, c, p) {
  const { s, d, x, joues } = p,
    reproches = confiance.raisons(x.l, -1);
  /* un nom plus grand que le club obtient un peu de temps ; un salaire au-dessus du tarif en retire */
  const k = m.poste.contrat,
    seuil =
      d.seuil -
      Math.max(-2, Math.min(3, (carriere.reputation.pertinente(m, 'direction') - (c.niveau - 62) * 4) / 25)) +
      (k.salaire > (k.reference ?? k.salaire) * 1.2 ? 2 : 0),
    fragile = s.confiance < seuil + 10;
  if (joues < 5 || s.sursis) return;
  if (p.grave && !protege(m) && s.alerte && joues >= d.matchs && joursEntre(s.alerte, m.date) >= 14)
    return licencier(m, c, `${x.perdus} défaites de suite et une confiance perdue`);
  const attente = s.reunion ? joursEntre(s.reunion, m.date) : 999;
  if (s.confiance < seuil && attente > REUNIONS && x.reste > 3 && s.alerte && joursEntre(s.alerte, m.date) >= 7) {
    s.reunion = m.date;
    return void vie.poster(m, {
      ...{ type: 'club', de: 'Direction', objet: 'La direction vous convoque', lien: 'manager?onglet=direction' },
      ...{ important: true, evenement: { genre: 'licenciement', niveau: 'bloquant' } },
      corps: ['Votre place est discutée. Les dirigeants veulent vous entendre avant de décider.', ...reproches],
      decision: { ...{ reunion: true, bloquante: true, reponse: null }, options: OPTIONS_REUNION },
    });
  }
  if (fragile && (!s.alerte || joursEntre(s.alerte, m.date) > 60)) {
    s.alerte = m.date;
    vie.poster(m, {
      ...{ type: 'club', de: 'Direction', objet: 'La direction s’inquiète', lien: 'manager?onglet=direction' },
      ...{ important: true, evenement: { genre: 'licenciement', niveau: 'info' } },
      corps: ['Les dirigeants attendent une réaction. Rien n’est décidé à ce jour.', ...reproches],
    });
  } else if (!fragile && s.alerte && s.confiance > seuil + 22) {
    s.alerte = null;
    vie.poster(m, {
      ...{ type: 'club', de: 'Direction', objet: 'La direction retrouve confiance', lien: 'manager?onglet=direction' },
      corps: ['Votre place n’est plus discutée.', ...confiance.raisons(x.l, 1, 2)],
    });
  }
}
/** Contrat du manager : proposition en mars, terme au 30 juin. */
function contratDuManager(m, c) {
  const k = m.poste.contrat,
    s = confiance.siegeDe(m, c);
  if (m.date === `${k.fin.slice(0, 4)}-03-02`) {
    if (s.confiance >= 45) {
      const salaire = Math.max(k.salaire, salaireDe(c, c.coach.grade));
      vie.poster(m, {
        ...{ type: 'club', de: 'Direction', objet: 'Une prolongation vous est proposée', lien: 'manager' },
        ...{ important: true, evenement: { genre: 'contrat', niveau: 'choix' } },
        corps: [
          `La direction propose deux saisons de plus, pour ${vie.euros(salaire)} par an.`,
          k.prolongation === false
            ? 'Sans réponse avant le 30 juin, votre contrat s’arrêtera à son terme.'
            : 'Sans réponse avant le 30 juin, votre contrat sera prolongé d’un an aux conditions actuelles.',
        ],
        decision: {
          ...{ prolongation: { salaire, ans: 2 }, bloquante: false, reponse: null, echeance: k.fin },
          options: [
            { id: 'accepter', nom: 'Prolonger', confirmer: 'Votre contrat est prolongé de deux saisons.' },
            { id: 'refuser', nom: 'Aller au terme du contrat', confirmer: 'Vous quitterez le club le 30 juin.' },
          ],
        },
      });
    } else
      vie.poster(m, {
        ...{ type: 'club', sujet: 'echeance', de: 'Direction', objet: 'Votre contrat se termine en juin' },
        lien: 'manager',
        corps: ['La direction attend la fin de saison pour se prononcer.'],
      });
  }
  if (m.date <= k.fin) return;
  const refuse = (k.refus || k.prolongation === false) && !protege(m);
  if (refuse) return licencier(m, c, 'le contrat du manager est arrivé à son terme', 'terme');
  if (s.confiance < 32 && !protege(m)) return licencier(m, c, 'le contrat du manager n’a pas été renouvelé', 'terme');
  k.fin = `${+k.fin.slice(0, 4) + 1}-06-30`;
}
export function repondreProlongation(m, x, choix) {
  const k = m.poste.contrat;
  if (!k) return;
  if (choix === 'accepter') {
    k.fin = `${+k.fin.slice(0, 4) + x.decision.prolongation.ans}-06-30`;
    const { salaire } = x.decision.prolongation;
    carriere.contrat.changerSalaire(m, salaire, Math.max(k.reference ?? 0, salaire));
    delete k.refus;
  } else k.refus = true;
}

/* ---------- Trouver un nouveau club ---------- */
/** Un club quitté depuis moins d'un an et demi ne rappelle pas le même manager. */
export const quitteRecemment = (m, id) =>
  m.poste.historique.some((h) => h.clubId === id && joursEntre(h.fin, m.date) < 500);
/** Clubs qui cherchent un entraîneur et regarderaient le dossier du manager. */
export function postesOuverts(m) {
  return [...m.clubs.values()]
    .filter((c) => c.ligue && c.interim && c.id !== m.moi && !quitteRecemment(m, c.id))
    .map((c) => ({
      clubId: c.id,
      motif: c.interim.motif,
      jusque: c.interim.jusque,
      ...carriere.emplois.regarder(m, c),
      candidature: m.poste.candidatures.find((x) => x.clubId === c.id) ?? null,
    }))
    .sort((a, b) => m.clubs.get(b.clubId).niveau - m.clubs.get(a.clubId).niveau);
}
export function refusCandidature(m, clubId) {
  const c = m.clubs.get(clubId);
  if (!c?.interim || !c.ligue || clubId === m.moi || quitteRecemment(m, clubId))
    return 'Ce poste n’est plus disponible.';
  if (m.sel?.poste) return 'Vous dirigez une sélection : quittez-la d’abord.';
  if (protege(m)) return 'Un défi en cours ne permet pas de changer de club.';
  const ferme = carriere.eligibilite.refus(m, c);
  if (ferme) return ferme;
  if (m.carriere.pause) return 'Vous êtes en pause. Mettez-y fin pour candidater.';
  if (m.poste.candidatures.some((x) => x.clubId === clubId)) return 'Votre candidature est déjà envoyée.';
  if (carriere.emplois.dossierDuClub(m, clubId)) return 'Vous êtes déjà en discussion avec ce club.';
  if (joursEntre(m.date, c.interim.jusque) < 1) return 'Le club est sur le point d’annoncer son choix.';
  return m.poste.candidatures.filter((x) => !x.reponse).length >= 3 ? 'Trois candidatures sont déjà en attente.' : null;
}
/** `baisse` : accepter de gagner moins qu'avant. `publique` : le dire à la presse, avec ce que cela coûte. */
export function postuler(m, clubId, { baisse = false, publique = false } = {}) {
  const non = refusCandidature(m, clubId);
  if (non) throw new Error(non);
  const c = m.clubs.get(clubId);
  m.poste.candidatures.push({
    ...{ clubId, date: m.date, reponse: null },
    ...(baisse ? { baisse } : {}),
    ...(publique ? { publique } : {}),
    le: [ajouterJours(m.date, 3), c.interim.jusque].sort()[0],
  });
  carriere.emplois.annoncer(m, c, publique);
}
function candidatures(m) {
  for (const x of m.poste.candidatures) {
    if (x.reponse || x.le > m.date) continue;
    const c = m.clubs.get(x.clubId),
      R = generateur(m.graine, x.clubId, x.date, 'candidature'),
      plus = x.publique ? 6 : 0,
      juge = carriere.emplois.evaluer(m, c, { baisse: x.baisse, plus }),
      /* un entretien s'obtient plus facilement qu'un contrat */
      chance = carriere.emplois.probabilite(juge.note + 8),
      /* envoyée avant que le club ne change de catégorie, ou dans une ancienne sauvegarde */
      ferme = carriere.eligibilite.refus(m, c);
    x.reponse = !c.interim ? 'pourvu' : !ferme && R() < chance ? 'oui' : 'non';
    if (x.reponse === 'oui') {
      carriere.emplois.inviter(m, c, 'candidature', { baisse: x.baisse, public: x.publique, plus });
    } else {
      const frein = juge.raisons.find((y) => y.v < -3);
      if (x.publique && x.reponse === 'non' && !ferme) carriere.emplois.echecPublic(m, c, x.date);
      vie.poster(m, {
        ...{ type: 'club', sujet: 'candidature', de: c.nom, objet: `${c.nom} ne retient pas votre candidature` },
        corps: [
          x.reponse === 'pourvu'
            ? 'Le poste vient d’être pourvu.'
            : (ferme ?? frein?.texte ?? 'Les dirigeants ont préféré un autre profil.'),
        ],
      });
    }
  }
  m.poste.candidatures = m.poste.candidatures.filter((x) => joursEntre(x.date, m.date) < 40);
}
/** Un club qui vient de se séparer de son entraîneur peut s'intéresser au manager humain. */
function proposer(m, c) {
  if (!m.carriere || protege(m) || m.carriere.pause || carriere.eligibilite.refus(m, c)) return;
  const moi = m.clubs.get(m.moi),
    r = reputation(m),
    R = generateur(m.graine, c.id, m.date, 'poste');
  if (quitteRecemment(m, c.id)) return;
  if (moi ? Math.abs(c.niveau - moi.niveau) > 6 || c.niveau > r + 2 || R() > 0.1 : c.niveau > r + 1 || R() > 0.6)
    return;
  if (m.messages.some((x) => x.decision?.poste && !x.decision.reponse && joursEntre(x.date, m.date) < 12)) return;
  carriere.emplois.offrir(m, c, 'Le club cherche un manager et pense à vous.', 'approche');
}
/**
 * Une carrière ne s'arrête jamais : après six semaines sans club ni offre, une équipe modeste se manifeste, parmi les seuls
 * clubs que le diplôme ouvre. Sans diplôme, personne n'écrit, et l'attente ne commence qu'à son obtention.
 */
function relancerCarriere(m) {
  const { libreDepuis } = m.poste;
  if (m.moi || !libreDepuis || !m.carriere || m.carriere.pause || joursEntre(libreDepuis, m.date) < 42) return;
  if (m.messages.some((x) => x.decision?.poste && joursEntre(x.date, m.date) < 30)) return;
  /* une discussion déjà ouverte vaut une proposition */
  if (carriere.emplois.ouverts(m).length) return;
  const passes = m.carriere.emplois.filter((x) => x.origine === 'secours' && x.date >= libreDepuis);
  if (passes.some((x) => joursEntre(x.date, m.date) < 30)) return;
  const r = reputation(m),
    dernier = m.poste.historique.at(-1)?.clubId,
    possibles = [...m.clubs.values()].filter((x) => x.ligue && x.id !== dernier && !carriere.eligibilite.refus(m, x)),
    niveaux = possibles.map((x) => x.niveau).sort((a, b) => a - b),
    /* un inconnu ne trouve personne à sa portée : restent les clubs les plus modestes */
    portee = Math.max(r, niveaux[Math.min(7, niveaux.length - 1)] ?? 0),
    [c] = possibles
      .filter((x) => x.niveau <= portee)
      .sort(
        (a, b) =>
          (b.interim ? 1 : 0) - (a.interim ? 1 : 0) ||
          (a.siege?.confiance ?? 60) - (b.siege?.confiance ?? 60) ||
          (a.id < b.id ? -1 : 1),
      );
  if (!c) return;
  /* un premier entretien, bien engagé ; s'il ne donne rien, la fois suivante est une proposition ferme */
  if (!passes.length) {
    const { note } = carriere.emplois.evaluer(m, c);
    return carriere.emplois.inviter(m, c, 'secours', { plus: Math.max(0, NOTE_SECOURS - note) });
  }
  carriere.emplois.offrir(m, c, 'Le club veut changer d’entraîneur et pense à vous.', 'secours', {
    jours: DELAIS_EMPLOI.entretien,
  });
}

/* ---------- Les clubs du jeu ---------- */
/** Entraîneurs du catalogue sans club. */
/** Entraîneurs qui ont déjà un employeur, club ou sélection. */
const occupes = (m) =>
  new Set([
    ...[...m.clubs.values()].map((c) => c.coach.id),
    ...Object.values(m.sel?.coachs ?? {}).map((c) => c.coach.id),
  ]);
function libres(m) {
  const pris = occupes(m);
  return [...m.profils.values()].filter((p) => !pris.has(p.id) && p.id !== 'moi');
}
/** Une proposition de poste ne reste pas ouverte après la nomination d'un autre entraîneur. */
function expirer(m) {
  for (const x of m.messages)
    /* une proposition suivie par un dossier se ferme avec lui */
    if (
      x.decision?.poste &&
      !x.decision.dossier &&
      !x.decision.reponse &&
      x.decision.echeance &&
      x.decision.echeance <= m.date
    )
      x.decision.reponse = 'expire';
}
/** Le suivi quotidien : nominations prêtes, jugement du lundi, poste du manager. */
export function banc(m) {
  for (const c of m.clubs.values()) if (c.interim && c.interim.jusque <= m.date && c.id !== m.moi) nommer(m, c);
  const moi = m.clubs.get(m.moi);
  if (moi) {
    verifierContrat(m);
    contratDuManager(m, moi);
    if (m.moi) jugerSursis(m, moi, confiance.siegeDe(m, moi));
  }
  if (m.carriere) candidatures(m);
  expirer(m);
  if (!lundi(m.date)) return;
  relancerCarriere(m);
  const ctx = confiance.lireSemaine(m);
  for (const [ligue, clubs] of Object.entries(m.divisions)) {
    const t = ctx.tableaux.get(ligue);
    if (!t.cl[0].mj || t.cl.every((x) => x.mj >= t.journees)) continue;
    for (const id of clubs) {
      const c = m.clubs.get(id);
      if (c.interim) continue;
      const p = confiance.peser(m, c, ctx);
      c.bilan = { date: m.date, rang: p.x.rang, attendu: p.x.attendu };
      if (id === m.moi) semaineDuManager(m, c, p);
      else juger(m, c, p);
    }
  }
}
const motifDe = (p) => {
  const l = p.x.l.filter((x) => x.v < 0).sort((a, b) => a.v - b.v),
    a = (cle) => l.some((x) => x.cle === cle),
    rang = `${place(p.x.rang)} place`;
  if (p.x.perdus >= 4) return `${p.x.perdus} défaites de suite`;
  if (a('humiliation')) return `${rang} et une défaite humiliante de trop`;
  if (a('moyens')) return `${rang} malgré de gros investissements`;
  if (l[0]?.cle === 'echecs') return 'des objectifs manqués plusieurs saisons de suite';
  if (l[0]?.cle === 'conflit') return 'un désaccord avec la direction';
  return p.x.rang > p.x.attendu ? `${rang} alors que le club visait mieux` : 'des résultats en baisse';
};
function juger(m, c, p) {
  const { s, d } = p,
    R = generateur(m.graine, c.id, m.date, 'banc');
  /* un entraîneur au caractère fort supporte mal le départ d'un joueur majeur */
  if (
    c.coach.patience < 35 &&
    m.transferts.some(
      (t) =>
        t.de === c.id &&
        t.type === 'Transfert' &&
        joursEntre(t.date, m.date) < 7 &&
        m.joueurs.get(t.joueurId)?.moy >= c.niveau,
    )
  )
    s.conflit = Math.min(12, s.conflit + 5);
  /* un projet de reconstruction demande du temps : la direction patiente davantage */
  const patience = ['reconstruction', 'redressement'].includes(phase(m, c.id)) ? 0.65 : 1;
  if (p.menace && R() < d.risque * patience * (p.grave ? 1.8 : 1)) return separer(m, c, motifDe(p));
  if (p.fragile && !s.alerte && p.joues >= 5) {
    s.alerte = m.date;
    /* mis sous pression, un entraîneur souple change son système ; un autre insiste */
    if (c.coach.souplesse > 55 && c.coach.variante !== c.coach.formation) {
      [c.coach.formation, c.coach.variante] = [c.coach.variante, c.coach.formation];
      c.coach.motif = 'Système revu pour relancer l’équipe';
      c.coach.maitrise = Math.max(45, c.coach.maitrise - 8);
      s.change = m.date;
    }
    vie.bancMenace(m, c, nomDe(m, c.coach.id), s.change === m.date ? c.coach.formation : null);
  } else if (!p.fragile && s.alerte && s.confiance > d.seuil + 18) s.alerte = null;
}
/** Le club se sépare de son entraîneur : intérim, candidats examinés, trace dans l'histoire du club. */
export function separer(m, c, motif) {
  const ancien = c.coach,
    s = confiance.siegeDe(m, c),
    R = generateur(m.graine, c.id, m.date, 'interim'),
    vif = ['exigeante', 'instable', 'resultats'].includes(confiance.caractere(m, c)),
    nom = nomDe(m, ancien.id);
  inscrire(c, { id: ancien.id, nom, debut: s.depuis, fin: m.date, motif, v: s.v, n: s.n, d: s.d });
  c.interim = {
    ...{ id: `I${c.id}`, depuis: m.date, motif },
    jusque: ajouterJours(m.date, (vif ? 5 : 9) + Math.floor(R() * 8)),
    candidats: candidats(m, c, ancien),
  };
  /* l'adjoint garde le système en place, sans le même savoir-faire */
  c.coach = {
    ...ancien,
    id: `I${c.id}`,
    grade: evoluerGrade(ancien.grade, -2),
    maitrise: Math.max(40, ancien.maitrise - 10),
  };
  /* un départ libère un peu le jeu : c'est tout ce que vaut l'effet de surprise */
  for (const j of m.effectif(c.id)) j.forme = Math.min(95, j.forme + 3);
  vie.banc(m, c, 'depart', { id: ancien.id, nom, motif, mandat: { v: s.v, n: s.n, d: s.d, debut: s.depuis } });
  if (c.ligue) proposer(m, c);
}
function inscrire(c, x) {
  c.bancs = [...(c.bancs ?? []), x].slice(-10);
}
export const nomDe = (m, id) =>
  id === 'moi'
    ? m.manager
    : (m.profils.get(id)?.nom ?? m.nomsCoachs?.get(id) ?? (id?.[0] === 'I' ? 'L’entraîneur adjoint' : null));

/** Trois ou quatre entraîneurs comparés : niveau, idées, effectif, caractère, salaire. */
export function candidats(m, c, ancien) {
  const vise = Math.max(1, Math.min(9, Math.round((c.niveau - 60) / 3))),
    direction = confiance.caractere(m, c),
    recents = new Set((c.bancs ?? []).slice(-4).map((x) => x.id)),
    R = generateur(m.graine, c.id, m.date, 'nomination'),
    pris = new Set([...m.clubs.values()].flatMap((x) => (x.interim?.candidats ?? []).slice(0, 1).map((y) => y.id))),
    l = libres(m)
      .filter((p) => p.id !== ancien?.id && !recents.has(p.id) && !pris.has(p.id) && !affinites.impossible(m, c, p))
      .map((p) => {
        const ecart = indice(p.grade) - vise,
          niveau = 10 - Math.abs(ecart) * (ecart > 0 ? 2.6 : 2.2),
          idees = (c.culture.attaque === p.attaque ? 3 : 0) + (c.culture.defense === p.defense ? 1.5 : 0),
          local = p.pays && p.pays === c.pays ? 1 : 0;
        return { p, note: niveau + idees + local + R() * 3, niveau, idees };
      })
      .sort((a, b) => b.note - a.note || (a.p.id < b.p.id ? -1 : 1))
      .slice(0, 8);
  const eff = m.effectif(c.id),
    complet = eff.filter((j) => j.poste !== 'GK').length >= 10 && eff.some((j) => j.poste === 'GK');
  for (const x of l) {
    const coach = creerCoach(x.p.id, x.p),
      salaire = salaireDe(c, x.p.grade);
    /* son système convient-il aux joueurs déjà là ? */
    x.jeu = complet ? forceClub(eff, coach.formation, 70).moyOnze - c.niveau : 0;
    x.caractere =
      direction === 'jeunes'
        ? (coach.jeunes - 50) / 12
        : direction === 'patiente' || direction === 'fidele'
          ? (coach.patience - 50) / 18
          : (coach.audace - 50) / 25;
    x.cout = direction === 'prudente' ? -salaire / (c.fin.revenus * 0.002) : 0;
    x.note += x.jeu * 1.4 + x.caractere + x.cout;
    x.salaire = salaire;
    x.formation = coach.formation;
  }
  const meilleurs = l.sort((a, b) => b.note - a.note || (a.p.id < b.p.id ? -1 : 1)).slice(0, 4);
  return meilleurs.map((x) => ({
    ...{ id: x.p.id, nom: x.p.nom, grade: x.p.grade, attaque: x.p.attaque, formation: x.formation },
    ...{ note: Math.round(x.note * 10) / 10, salaire: x.salaire },
    atout:
      x.idees >= 3
        ? 'Ses idées ressemblent à celles du club'
        : x.jeu > -0.6
          ? 'Son système convient à l’effectif'
          : x.caractere > 1
            ? direction === 'jeunes'
              ? 'Il fait confiance aux jeunes'
              : 'Son caractère plaît aux dirigeants'
            : 'Son expérience correspond au niveau du club',
  }));
}
/** Un adjoint tient le banc : jusqu'à l'été s'il ne reste que quelques mois, sinon le temps de trouver mieux. */
function prolongerInterim(m, c, refus) {
  const i = c.interim,
    mois = +m.date.slice(5, 7);
  i.essais = (i.essais ?? 0) + 1;
  i.refus = [...(i.refus ?? []), ...refus].slice(-6);
  i.jusque = mois >= 2 && mois <= 4 ? `${m.date.slice(0, 4)}-06-05` : ajouterJours(m.date, 9);
  i.candidats = candidats(m, c, null).filter((x) => !i.refus.some((r) => r.id === x.id));
  vie.interimProlonge(m, c, refus);
}
export function nommer(m, c) {
  /* un candidat a pu signer ailleurs entre-temps */
  const pris = occupes(m),
    liste = c.interim?.candidats?.length ? c.interim.candidats : candidats(m, c, null),
    refus = [];
  let choisi = null;
  for (const x of liste) {
    if (pris.has(x.id) || !m.profils.has(x.id)) continue;
    const r = affinites.repondre(m, c, m.profils.get(x.id));
    if (r.oui) {
      choisi = { ...x, atout: r.raison ?? x.atout };
      break;
    }
    refus.push({ id: x.id, nom: x.nom, raison: r.raison });
  }
  /* deux recherches au plus ; ensuite, la direction prend le meilleur profil disponible, même moins prestigieux */
  if (!choisi && (c.interim?.essais ?? 0) < 2 && c.interim) return prolongerInterim(m, c, refus);
  choisi ??=
    liste.find((x) => !pris.has(x.id) && m.profils.has(x.id) && !['A', 'A+'].includes(x.grade)) ??
    candidats(m, c, null).find((x) => !['A', 'A+'].includes(x.grade)) ??
    candidats(m, c, null)[0];
  c.interim = null;
  if (!choisi) return;
  climat.relancer(c);
  const an = +m.date.slice(0, 4) + (m.date.slice(5) >= '05-01' ? 1 : 0);
  c.coach = { ...creerCoach(choisi.id, m.profils.get(choisi.id)), maitrise: 45 };
  c.siege = confiance.siegeNeuf(m.date);
  c.contratCoach = { debut: m.date, fin: `${an + 1}-06-30`, salaire: choisi.salaire };
  vie.banc(m, c, 'arrivee', {
    id: choisi.id,
    nom: choisi.nom,
    examines: liste.filter((x) => x.id !== choisi.id && !refus.some((r) => r.id === x.id)),
    ...{ choisi, refus },
  });
}
/** Fin de saison : le grade suit les résultats, la culture du club évolue lentement, les saisons ratées s'ajoutent. */
export function bilanEntraineurs(m, finals) {
  for (const [ligue, l] of Object.entries(finals))
    l.forEach((id, i) => {
      const c = m.clubs.get(id),
        n = m.divisions[ligue].length,
        ecart = rangAttendu(m, id) - (i + 1),
        seuil = n * 0.2,
        sens = ecart >= seuil ? 1 : ecart <= -seuil ? -1 : 0,
        s = confiance.siegeDe(m, c),
        titres =
          Object.values(m.epreuves).filter((e) => e.vainqueur === id && e.type !== 'barrage').length + (i ? 0 : 1),
        relegue = m.edition(ligue).relegations?.directes?.includes(i + 1);
      c.bilan = { date: m.date, rang: i + 1, attendu: i + 1 + ecart };
      const avant = c.coach.grade;
      c.coach.grade = evoluerGrade(avant, sens);
      c.coach.maitrise = Math.min(92, c.coach.maitrise + 6);
      /* il change peu, et garde la trace de ce qui l'a fait changer */
      if (sens < 0 && c.coach.souplesse > 60 && c.coach.variante !== c.coach.formation) {
        [c.coach.formation, c.coach.variante] = [c.coach.variante, c.coach.formation];
        c.coach.motif = `Système revu après une ${i + 1}e place`;
      }
      if (c.culture.attaque === c.coach.attaque) c.culture.attache = Math.min(95, c.culture.attache + 4);
      else if ((c.culture.attache -= 8) < 30)
        c.culture = { attaque: c.coach.attaque, defense: c.coach.defense, attache: 45 };
      if (avant !== c.coach.grade && c.id === m.moi) vie.grade(m, avant, c.coach.grade);
      /* titre inattendu, maintien miraculeux, échecs répétés : la direction s'en souvient */
      s.titres = Math.round((s.titres * 0.5 + titres) * 100) / 100;
      s.echecs = sens < 0 && !titres ? s.echecs + 1 : Math.max(0, s.echecs - 1);
      const attenduBas = i + 1 + ecart > n * 0.8;
      s.confiance = Math.max(
        0,
        Math.min(
          100,
          s.confiance + titres * 12 + (sens > 0 ? 10 : sens < 0 ? -6 : 3) + (attenduBas && !relegue ? 8 : 0),
        ),
      );
      s.sursis = null;
      s.alerte = null;
      const d = confiance.DIRECTIONS[confiance.caractere(m, c)];
      if (c.id === m.moi || c.interim) return;
      if (s.confiance < d.seuil + 4 && (s.echecs >= 2 || relegue || sens < 0))
        separer(
          m,
          c,
          relegue
            ? 'la descente du club'
            : s.echecs >= 2
              ? 'des objectifs manqués plusieurs saisons de suite'
              : `${place(i + 1)} place en fin de saison`,
        );
    });
}
/** Le manager humain rejoint un autre club. Son ancien club nomme un successeur. */
export function changerDeClub(m, vers) {
  const nouveau = m.clubs.get(vers),
    ancien = m.moi ? m.clubs.get(m.moi) : null,
    moi = ancien?.coach ?? m.poste.coach;
  if (!nouveau?.ligue || vers === m.moi) throw new Error('Ce poste n’est plus disponible.');
  if (m.sel?.poste) throw new Error('Vous dirigez une sélection : quittez-la d’abord.');
  const ferme = carriere.eligibilite.refus(m, nouveau);
  if (ferme) throw new Error(ferme);
  const dossier = carriere.emplois.dossierDuClub(m, vers),
    offre = dossier?.etape === 'offre' ? dossier.offre : null;
  if (ancien) {
    carriere.partir(m, 'parti');
    quitter(m, ancien, 'parti');
  }
  if (nouveau.coach.id[0] !== 'I') {
    const s = confiance.siegeDe(m, nouveau);
    inscrire(nouveau, {
      ...{ id: nouveau.coach.id, nom: nomDe(m, nouveau.coach.id), debut: s.depuis, fin: m.date },
      ...{ motif: 'remplacé par la direction', v: s.v, n: s.n, d: s.d },
    });
  }
  nouveau.coach = { ...(moi ?? creerCoach('moi')), id: 'moi', maitrise: 45 };
  nouveau.interim = null;
  retirerDossiers(m);
  m.moi = vers;
  m.travail = travailNeuf();
  m.poste.coach = null;
  m.poste.candidatures = [];
  signerManager(m, nouveau, 2, offre, dossier ? carriere.emplois.nomOrigine(dossier) : 'Signature');
  carriere.prendreFonction(m);
  if (offre) carriere.emplois.installer(m, dossier);
  carriere.emplois.toutFermer(m, 'Vous avez signé ailleurs.');
  fixerObjectifs(m);
  if (ancien) {
    inscrire(ancien, { id: 'moi', nom: m.manager, ...m.poste.historique.at(-1), motif: 'parti dans un autre club' });
    ancien.coach = creerCoach(`I${ancien.id}`, null, { formation: moi.formation });
    ancien.interim = {
      id: `I${ancien.id}`,
      depuis: m.date,
      motif: 'le départ du manager',
      jusque: ajouterJours(m.date, 6),
      candidats: candidats(m, ancien, null),
    };
  }
}
