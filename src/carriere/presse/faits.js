/**
 * Ce qu'un journaliste peut savoir : les faits réels de la carrière au moment de l'entretien. Chaque fait nomme un sujet
 * de questions.js, son poids et ses valeurs (identifiants et nombres seulement). Rien n'est supposé : un fait qui ne se
 * vérifie pas dans les données n'est pas rendu. Aucun accès à la page.
 */
import { lire as lireTemps } from '../tempsDeJeu.js';
import { ajouterJours, joursEntre } from '../../donnees/services/calculAge.js';
import { classer } from '../../saison/classement.js';
import { rangAttendu } from '../banc.js';
import { estRival } from '../chronique.js';
import { ageDe, statut } from '../joueurs.js';
import { lireObjectifs } from '../objectifs.js';
import { ecartSupporters } from './relations.js';

const ordinal = (n) => (n === 1 ? 'premier' : `${n}e`),
  place = (n) => (n === 1 ? '1re' : `${n}e`),
  MOIS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' ');
export const jourEnClair = (d) => `${+d.slice(8)}${d.endsWith('-01') ? 'er' : ''} ${MOIS[+d.slice(5, 7) - 1]}`;

/** Nos matchs joués, du plus ancien au plus récent. */
export const nosMatchs = (m) =>
  m.saison.matchs
    .filter((x) => x.score && (x.dom === m.moi || x.ext === m.moi))
    .sort((a, b) => (a.date + (a.heure ?? '') < b.date + (b.heure ?? '') ? -1 : 1));
/** Une rencontre vue de notre banc. */
export function vueDe(m, x) {
  const camp = x.dom === m.moi ? 0 : 1,
    [a, b] = camp ? [x.score[1], x.score[0]] : x.score,
    t = x.tab ? (camp ? [x.tab[1], x.tab[0]] : x.tab) : null;
  return { x, camp, a, b, adverse: camp ? x.dom : x.ext, issue: Math.sign(a - b), qualifie: t ? t[0] > t[1] : a > b };
}
const lireCr = (m, x) =>
  m.saison.compteRendu(
    x,
    (id) => ({ nom: m.joueurs.get(id)?.nom ?? '', num: 0 }),
    (id) => m.clubs.get(id)?.nom ?? '',
  );
const classementDuClub = (m, ligue) => {
  const e = m.edition(ligue);
  return classer(m.divisions[ligue], m.saison.championnats.get(ligue).matchs, {
    points: e.points,
    departage: e.departage,
  });
};

/* ---------- Le dernier match ---------- */
function duMatch(m, x, dire) {
  const v = vueDe(m, x),
    cr = lireCr(m, x),
    { a, b, camp, adverse: adv, issue } = v,
    c = m.clubs.get(m.moi),
    score = `${a}-${b}`,
    ici = { adv, score },
    joues = nosMatchs(m),
    k = joues.indexOf(x),
    passes = joues.slice(0, k).map((y) => vueDe(m, y)),
    e = m.epreuves[x.comp],
    derby = estRival(m, m.moi, adv);
  /* le résultat lui-même */
  if (Math.abs(a - b) >= 3) dire(a > b ? 'victoireLarge' : 'defaiteLourde', 9, { ...ici, n: Math.abs(a - b) });
  dire(issue > 0 ? 'victoire' : issue < 0 ? 'defaite' : 'nul', 6, ici);
  if (derby) {
    dire('derby', 7, ici);
    if (issue) dire(issue > 0 ? 'derbyGagne' : 'derbyPerdu', 8, ici);
  }
  /* le fil du score */
  if (cr) {
    let [p, q, pire, mieux] = [0, 0, 0, 0];
    for (const g of [...cr.buts].sort((y, z) => y.min - z.min)) {
      g.camp === camp ? p++ : q++;
      pire = Math.min(pire, p - q);
      mieux = Math.max(mieux, p - q);
    }
    const der = [...cr.buts].sort((y, z) => y.min - z.min).at(-1);
    if (issue > 0 && pire < 0) dire('remontee', pire < -1 ? 10 : 8, ici);
    if (issue <= 0 && mieux > 0) dire('avanceGachee', mieux > 1 ? 9 : 7, ici);
    if (der?.min >= 85) {
      const nous = der.camp === camp,
        qui = !der.csc && der.id ? { j: der.id } : null;
      if (nous && !issue && qui) dire('egalisationTardive', 9, { ...ici, ...qui, min: der.min });
      if (nous && a - b === 1 && qui) dire('victoireTardive', 9, { ...ici, ...qui, min: der.min });
      if (!nous && b - a === 1) dire('defaiteTardive', 9, { ...ici, min: der.min });
    }
    duJeu(m, v, cr, ici, dire);
    desJoueurs(m, v, cr, ici, dire);
  }
  if (a + b >= 6) dire('festivalButs', 5, { ...ici, n: a + b });
  if (!b) {
    dire('cageInviolee', 3, ici);
    let n = 1;
    for (const y of [...passes].reverse()) {
      if (y.b) break;
      n++;
    }
    if (n >= 3) dire('cageSerie', 6, { n });
  }
  /* fin d'une série */
  const compter = (test) => {
      let n = 0;
      for (const y of [...passes].reverse()) {
        if (!test(y)) break;
        n++;
      }
      return n;
    },
    sansDefaite = compter((y) => y.issue >= 0),
    sansGagner = compter((y) => y.issue <= 0);
  if (issue < 0 && sansDefaite >= 6) dire('finSerie', 8, { ...ici, n: sansDefaite });
  if (issue > 0 && sansGagner >= 4) dire('finMauvaiseSerie', 9, { ...ici, n: sansGagner });
  /* adversaire mieux ou moins bien classé, en championnat */
  if (x.comp === c.ligue && issue && k >= 8) {
    const cl = classementDuClub(m, c.ligue),
      rang = (id) => cl.findIndex((y) => y.clubId === id);
    if (issue > 0 && rang(adv) < rang(m.moi)) dire('victoiresFortes', 6, ici);
    if (issue < 0 && rang(adv) - rang(m.moi) >= 5) dire('fauxPas', 7, ici);
  }
  /* coupes, Europe et barrages */
  if (e) {
    if (x.tab) dire('tirsAuBut', 8, ici);
    if (e.vainqueur === m.moi && x.tour === 'Finale') dire('finaleGagnee', 14, ici);
    else if (x.tour === 'Finale' && e.vainqueur) dire('finalePerdue', 13, ici);
    else if (x.tour) {
      const suite = m.saison.autres.some((y) => y.comp === x.comp && !y.score && (y.dom === m.moi || y.ext === m.moi)),
        retour = m.saison.autres.some((y) => y.comp === x.comp && y.tour === x.tour && !y.score && y.dom === adv),
        apres = m.saison.autres.some((y) => y.comp === x.comp && y.journee > x.journee);
      if (suite && !retour) dire('qualification', 9, ici);
      if (!suite && apres) {
        dire('elimination', 10, ici);
        if ((m.clubs.get(adv)?.niveau ?? 0) < c.niveau - 7) dire('eliminationHumiliante', 11, ici);
      }
    }
    if (e.type === 'europe') dire('europe', 5, { comp: e.id });
  }
}
/** Tirs, systèmes et choix. */
function duJeu(m, v, cr, ici, dire) {
  const nous = cr.equipes[v.camp],
    eux = cr.equipes[1 - v.camp],
    t = nous.stats.tirs,
    te = eux.stats.tirs;
  if (nous.stats.cadres === 0) dire('sansCadre', 9, ici);
  if (t >= 19) dire('tresOffensif', 5, { ...ici, n: t });
  if (v.issue <= 0 && t >= 12 && t >= te * 1.7) dire('domination', 8, { ...ici, n: t, n2: te });
  if (v.issue > 0 && te >= 12 && te >= t * 1.7) dire('dominePourtant', 7, ici);
  const l = (cr.systemes?.[v.camp] ?? []).map((s) => s.formation).filter(Boolean);
  if (l.length > 1 && l.at(-1) !== l[0]) dire('changementSysteme', 5, { forme: l.at(-1) });
  if (nous.joueurs.some((p) => p.rouge)) dire('rougeNous', 8, { j: nous.joueurs.find((p) => p.rouge).id });
  if (eux.joueurs.some((p) => p.rouge) && v.issue > 0) dire('rougeEux', 5, ici);
  /* un des trois meilleurs, disponible et resté sur le banc */
  if (v.issue <= 0) {
    const titulaires = new Set(nous.joueurs.filter((p) => p.debut === 0).map((p) => p.id)),
      absent = [...m.effectif(m.moi)]
        .filter((j) => !j.fictif)
        .sort((p, q) => q.moy - p.moy)
        .slice(0, 3)
        .find((j) => !titulaires.has(j.id) && !j.blessure && !(j.suspensions[v.x.comp] > 0) && j.cond > 55);
    if (absent && titulaires.size === 11) dire('choixControverse', 7, { ...ici, j: absent.id });
  }
}
/** Les hommes du match. */
function desJoueurs(m, v, cr, ici, dire) {
  const nous = cr.equipes[v.camp],
    ailleurs = cr.buts.filter((g) => g.csc && g.camp !== v.camp && g.id);
  for (const p of nous.joueurs) {
    const j = m.joueurs.get(p.id);
    if (!j) continue;
    const base = { ...ici, j: j.id };
    if (p.buts >= 3) dire('triple', 11, { ...base, n: p.buts });
    else if (p.buts === 2) dire('double', 6, base);
    if (p.passesD >= 2) dire('passeur', 6, { ...base, n: p.passesD });
    if (p.buts && p.debut > 0 && v.issue >= 0) dire('changementDecisif', 8, base);
    if (j.poste === 'GK' && p.note >= 7.8) dire('gardienDecisif', 7, base);
    if (p.note < 5.2 && p.fin - p.debut > 45) dire('mauvaisMatch', 5, base);
    if (ageDe(j, m.date) <= 20 && (p.buts || p.note >= 7.8))
      dire('jeuneRevelation', 8, { ...base, n: ageDe(j, m.date) });
    if (p.penalties > cr.buts.filter((g) => g.pen && g.id === j.id).length) dire('penaltyManque', 8, base);
    if (m.presse.blesses[j.id] && joursEntre(m.presse.blesses[j.id], m.date) >= 28) dire('retourBlessure', 6, base);
    if (
      p.buts &&
      j.recrute &&
      j.recrute >= `${m.annee}-07-01` &&
      butsDe(m, j.id)
        .slice(0, -1)
        .every((n) => !n)
    )
      dire('premiersPas', 7, base);
  }
  for (const g of ailleurs) dire('csc', 7, { ...ici, j: g.id });
  /* tir manqué dans la séance : écrit dans les faits d'un match dirigé en direct */
  for (const f of cr.faits.filter((y) => y.type === 'tir' && y.camp === v.camp && / manque son tir/.test(y.texte))) {
    const p = nous.joueurs.find((y) => f.texte.startsWith(y.nom));
    if (p?.id) dire('penaltyManque', 8, { ...ici, j: p.id });
  }
  if (cr.homme?.camp === v.camp && cr.homme.id && cr.homme.note >= 7.5)
    dire('hommeDuMatch', 4, { ...ici, j: cr.homme.id });
}
/** Buts d'un joueur, match après match, quand il a joué pour nous. */
const BUTS = new WeakMap();
function tableButs(m) {
  const joues = nosMatchs(m),
    cle = `${m.moi}|${joues.length}|${joues.at(-1)?.id}`,
    memo = BUTS.get(m.saison);
  if (memo?.cle === cle) return memo.t;
  const t = new Map();
  for (const x of joues) {
    const cr = lireCr(m, x),
      camp = x.dom === m.moi ? 0 : 1;
    for (const p of cr?.equipes[camp].joueurs ?? []) {
      if (!t.has(p.id)) t.set(p.id, []);
      t.get(p.id).push({ buts: p.buts, note: p.note, minutes: p.fin - p.debut });
    }
  }
  BUTS.set(m.saison, { cle, t });
  return t;
}
/** Dernières notes d'un joueur dans nos matchs, vingt minutes de jeu au moins. */
export const notesRecentes = (m, id, n) =>
  (tableButs(m).get(id) ?? [])
    .filter((x) => x.minutes >= 20)
    .slice(-n)
    .map((x) => x.note);
const butsDe = (m, id) => (tableButs(m).get(id) ?? []).map((x) => x.buts);

/* ---------- Le prochain match ---------- */
function avantLeMatch(m, x, dire) {
  const adv = x.dom === m.moi ? x.ext : x.dom,
    c = m.clubs.get(m.moi),
    cl = c.ligue && x.comp === c.ligue ? classementDuClub(m, c.ligue) : null,
    y = cl?.find((z) => z.clubId === adv);
  dire('avantMatch', 6, { adv, ...(y?.mj ? { placeAdv: ordinal(y.place) } : {}) });
  if (estRival(m, m.moi, adv)) dire('avantDerby', 12, { adv });
  if (x.tour === 'Finale') dire('avantFinale', 14, { adv });
  if (/^Demi/.test(x.tour ?? '')) dire('avantDemi', 12, { adv });
  if (m.europeDe(m.moi) === x.comp) dire('europe', 7, { comp: x.comp });
  if (cl) {
    const reste = m.saison.championnats
      .get(c.ligue)
      .matchs.filter((z) => !z.score && (z.dom === m.moi || z.ext === m.moi)).length;
    if (reste === 1) dire('derniereJournee', 10, { adv });
    else if (reste <= 6 && enjeu(m, cl)) dire('avantDecisif', 10, { adv, n: reste });
  }
  if (m.archives.some((a) => a.moi === adv)) dire('ancienClub', 12, { adv });
  const coach = m.clubs.get(adv)?.coach?.id;
  if (coach && (m.presse.rivaux[coach] ?? 0) > 0) dire('rivalitePersonnelle', 10, { adv, coach });
}
/** Vrai si le titre, l'Europe ou le maintien se jouent encore à six points près. */
function enjeu(m, cl) {
  const e = m.edition(m.clubs.get(m.moi).ligue),
    i = cl.findIndex((x) => x.clubId === m.moi),
    seuils = [1, cl.length - (e.relegations?.directes?.length ?? 3)];
  return seuils.some((s) => cl[s - 1] && Math.abs(cl[s - 1].pts - cl[i].pts) <= 6);
}

/* ---------- La saison ---------- */
function deLaSaison(m, dire) {
  const c = m.clubs.get(m.moi);
  if (!c.ligue) return;
  const cl = classementDuClub(m, c.ligue),
    i = cl.findIndex((x) => x.clubId === m.moi),
    x = cl[i],
    tous = nosMatchs(m).map((y) => vueDe(m, y)),
    total = m.edition(c.ligue).nombreJournees,
    reste = total - x.mj,
    comp = c.ligue,
    base = { place: ordinal(i + 1), comp },
    suite = (test) => {
      let n = 0;
      for (const y of [...tous].reverse()) {
        if (!test(y)) break;
        n++;
      }
      return n;
    };
  if (x.mj <= 1 && m.date.slice(5) >= '07-15' && m.date.slice(5) < '10-01') dire('debutSaison', 7, {});
  const [v, d, inv, sg] = [
    suite((y) => y.issue > 0),
    suite((y) => y.issue < 0),
    suite((y) => y.issue >= 0),
    suite((y) => y.issue <= 0),
  ];
  if (v >= 3) dire('serieVictoires', 5 + Math.min(5, v - 2), { n: v });
  else if (inv >= 6) dire('invaincu', 6, { n: inv });
  if (d >= 3) dire('serieDefaites', 7 + Math.min(5, d - 2), { n: d });
  else if (sg >= 4) dire('sansVictoire', 7, { n: sg });
  if (x.mj >= 8 && reste > 0) {
    const e = m.edition(c.ligue),
      attendu = rangAttendu(m, m.moi),
      premier = cl[0].pts - x.pts,
      sauve = cl.length - (e.relegations?.directes?.length ?? 3);
    if (!i) dire('enTete', 7, base);
    else if (x.mj > total * 0.5 && premier <= 7 && i < 4)
      dire('courseTitre', 8, { ...base, n: reste, ecart: premier <= 1 ? 'un point' : `${premier} points` });
    else if (c.division === 1 && i >= 3 && i < 8 && x.mj > total * 0.5 && attendu > 2) dire('courseEurope', 6, base);
    if (i + 1 > sauve || (x.mj > total * 0.5 && cl[sauve] && x.pts - cl[sauve].pts <= 3 && i + 1 > sauve - 4))
      dire('maintien', 9, base);
    if (attendu - (i + 1) >= cl.length * 0.25) dire('surprise', 6, base);
    if (i + 1 - attendu >= cl.length * 0.25) dire('deception', 7, { ...base, place: place(i + 1) });
  }
  if (!reste && x.mj) {
    if (!i) dire('titreChampion', 15, {});
    else {
      const e = m.edition(c.ligue);
      if (e.promotions?.directes?.includes(i + 1)) dire('promotion', 14, {});
      if (e.relegations?.directes?.includes(i + 1)) dire('relegation', 13, {});
    }
    const rangs = m.archives
      .filter((a) => a.moi === m.moi && a.classements[c.ligue])
      .map((a) => a.classements[c.ligue].findIndex((y) => y[0] === m.moi) + 1);
    if (rangs.length && i && i + 1 < Math.min(...rangs)) dire('saisonHistorique', 11, { place: place(i + 1) });
    dire('bilanSaison', 9, { place: place(i + 1) });
  }
  for (const o of lireObjectifs(m).filter((y) => y.comp)) {
    if (o.statut === 'atteint') dire('objectifAtteint', 4, {});
    if (o.statut === 'manque') dire('objectifManque', 5, {});
  }
  memoire(m, i, cl, tous, dire);
  const f = m.clubs.get(m.moi).coach.formation;
  dire('idees', 1, { forme: f });
  const pro = m.saison.matchs
    .filter((y) => !y.score && (y.dom === m.moi || y.ext === m.moi))
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  if (pro) dire('suite', 1, { prochain: pro.dom === m.moi ? pro.ext : pro.dom });
}

/* ---------- Les joueurs, le marché, le club ---------- */
/** Joueurs dont le temps de jeu est nettement sous la promesse du contrat. */
export const mecontents = (m) =>
  m
    .effectif(m.moi)
    .filter((j) => {
      if (j.fictif || j.blessure || !j.contrat) return false;
      /* la même lecture que le message du joueur : ses derniers matchs possibles */
      const x = lireTemps(j);
      if (x) return x.matchs >= 6 && x.ecart < -0.2;
      return j.matchsEquipe >= 7 && statut(j.contrat.statut).part - j.minutes / (90 * j.matchsEquipe) > 0.28;
    })
    .sort((a, b) => b.moy - a.moy);
function desHommes(m, dire) {
  const eff = m.effectif(m.moi),
    t = tableButs(m);
  for (const j of eff) {
    const l = t.get(j.id) ?? [],
      buts = l.reduce((s, x) => s + x.buts, 0),
      cinq = l.slice(-5).reduce((s, x) => s + x.buts, 0);
    if (cinq >= 4) dire('buteurForme', 7, { j: j.id, n: cinq });
    if (j.poste === 'ST' && l.length >= 6) {
      let n = 0;
      for (const x of [...l].reverse()) {
        if (x.buts) break;
        if (x.minutes >= 30) n++;
      }
      if (n >= 6) dire('attaquantPanne', 6, { j: j.id, n });
    }
    if ([9, 14, 19, 24, 29, 39, 49].includes(buts)) dire('recordProche', 6, { j: j.id, n: buts + 1 });
    if (j.blessure && joursEntre(j.blessure.debut, m.date) <= 6 && j.blessure.gravite >= 45)
      dire('blessureGrave', 8, { j: j.id });
    if (j.contrat && !j.pret && j.moy >= m.clubs.get(m.moi).niveau - 2) {
      const reste = joursEntre(m.date, j.contrat.fin);
      if (reste > 0 && reste < 240) dire('contratExpirant', 5, { j: j.id });
      if (j.contrat.debut && j.contrat.debut !== j.recrute && joursEntre(j.contrat.debut, m.date) <= 10)
        if (j.contrat.debut > m.debutMonde && j.contrat.debut <= m.date) dire('prolongation', 6, { j: j.id });
    }
    if (j.liste) dire('joueurListe', 4, { j: j.id });
  }
  duCentre(m, dire);
  const m1 = mecontents(m);
  if (m1.length) dire('joueurMecontent', 6, { j: m1[0].id });
  if (m1.length >= 3) dire('plusieursMecontents', 7, { n: m1.length });
  const blesses = eff.filter((j) => j.blessure).length;
  if (blesses >= 5) dire('infirmerie', 7, { n: blesses });
  /* un cadre : longue présence ou statut fort, sans parler d'un capitaine que la base ne donne pas */
  const [capitaine] = m.clubs.get(m.moi).fiche.sportif?.capitaines ?? [];
  const cadre = eff
    .filter((j) => ageDe(j, m.date) >= 29 && ['icone', 'pilier', 'titulaire'].includes(j.contrat?.statut))
    .sort((a, b) => (b.id === capitaine) - (a.id === capitaine) || b.moy - a.moy || (a.id < b.id ? -1 : 1))[0];
  if (cadre) {
    const l = (t.get(cadre.id) ?? []).slice(-4);
    if (l.length === 4 && l.every((x) => x.note < 6.4)) dire('cadreConteste', 6, { j: cadre.id });
    else dire('cadre', 2, { j: cadre.id });
  }
  const jeunes = eff.filter((j) => j.jeuneDuClub === m.moi || m.fiches.get(j.id)?.profilSportif.formeAuClub).length;
  if (jeunes >= 4) dire('formation', 3, { n: jeunes });
  const titulaires = eff
    .filter((j) => !j.blessure)
    .sort((a, b) => b.moy - a.moy)
    .slice(0, 14);
  if (titulaires.reduce((s, j) => s + j.cond, 0) / titulaires.length < 72) dire('fatigue', 5, {});
  const recents = nosMatchs(m).filter((x) => x.date > ajouterJours(m.date, -9)).length;
  if (recents >= 3) dire('calendrierCharge', 5, { n: recents });
  /* récompenses déjà publiques */
  for (const r of m.recompenses) {
    if (r.etat === 'nommes' && r.nommes)
      for (const n of r.nommes) if (m.joueurs.get(n.id)?.clubId === m.moi) dire('nomme', 5, { j: n.id, prix: 'prix' });
    if (['revele', 'archive'].includes(r.etat) && r.classement?.length && r.annee === m.annee - 1) {
      const un = r.classement.find((y) => y.position === 1)?.id;
      if (m.joueurs.get(un)?.clubId === m.moi && m.date < `${m.annee}-12-01`)
        dire('recompense', 12, { j: un, prix: 'prix' });
    }
  }
}
/** Le centre de formation et les joueurs écartés du groupe. */
function duCentre(m, dire) {
  const f = m.formation;
  if (f?.clubId !== m.moi) return;
  const jeunes = m.jeunesDe(m.moi);
  for (const j of jeunes)
    if (j.sanction && joursEntre(j.sanction.depuis, m.date) <= 40)
      dire('ecarte', j.moy >= m.clubs.get(m.moi).niveau - 2 ? 9 : 5, { j: j.id });
  for (const j of m.effectif(m.moi))
    if (f.monte.includes(j.id) && j.charges.length && j.minutes < 900) dire('jeunePromu', 6, { j: j.id });
  const [b] = jeunes.filter((j) => !j.sanction).sort((x, y) => (y.statsJeunes?.b ?? 0) - (x.statsJeunes?.b ?? 0));
  if ((b?.statsJeunes?.b ?? 0) >= 8) dire('buteurJeunes', 4, { j: b.id, n: b.statsJeunes.b });
  if (f.titre === m.moi) dire('jeunesChampions', 7, {});
}
function duMarche(m, dire) {
  const recents = m.transferts.filter((t) => joursEntre(t.date, m.date) <= 12 && joursEntre(t.date, m.date) >= 0),
    record = Math.max(
      0,
      ...m.transferts.filter((t) => t.vers === m.moi && !recents.includes(t)).map((t) => t.montant ?? 0),
    );
  for (const t of recents) {
    const j = m.joueurs.get(t.joueurId);
    if (!j) continue;
    if (t.vers === m.moi && ['Transfert', 'Libre'].includes(t.type)) {
      if (t.montant >= 4_000_000_000 && t.montant > record) dire('recrueRecord', 11, { j: j.id, montant: t.montant });
      dire('recrue', j.moy >= m.clubs.get(m.moi).niveau - 3 ? 9 : 5, { j: j.id });
    }
    if (t.vers === m.moi && t.type === 'Prêt' && t.de) dire('pretEntrant', 5, { j: j.id, autre: t.de });
    if (t.de === m.moi && t.type === 'Prêt') dire('pretSortant', 4, { j: j.id, autre: t.vers });
    if (t.de === m.moi && t.vers && t.type === 'Transfert')
      dire('departStar', j.moy >= m.clubs.get(m.moi).niveau - 1 ? 11 : 4, { j: j.id, autre: t.vers });
  }
  for (const o of m.dossiers) {
    const v = { j: o.joueurId, autre: o.clubId };
    if (!o.clubId || !m.joueurs.has(o.joueurId)) continue;
    const vieux = o.date ? joursEntre(o.date, m.date) : 0;
    if (o.sens === 'recue' && o.statut === 'refusee' && vieux <= 15 && m.joueurs.get(o.joueurId).clubId === m.moi)
      dire('offreRefusee', 6, v);
    if (o.sens === 'recue' && ['attente', 'contre'].includes(o.statut)) dire('interetConcurrent', 6, v);
    if (o.sens === 'envoyee' && ['attente', 'contre'].includes(o.statut) && o.tour >= 2) dire('negociation', 5, v);
  }
  for (const a of m.articles)
    if (a.rumeur && a.joueurs[0] && m.joueurs.get(a.joueurs[0])?.clubId === m.moi)
      dire('rumeur', 5, { j: a.joueurs[0] });
  const h = m.horizon(m.moi);
  if (h.ouvert && h.jours <= 7 && h.jours > 1) dire('finMarche', 6, { n: h.jours });
}
function duClub(m, dire) {
  const c = m.clubs.get(m.moi),
    s = c.siege,
    f = c.fin;
  if (s?.sursis) dire('sursis', 11, { n: s.sursis.points });
  else if (s && s.confiance < 40) dire('pression', 9, {});
  else if (s && s.confiance > 82) dire('confianceForte', 5, {});
  if (m.presse.arrivee && joursEntre(m.presse.arrivee, m.date) <= 21) dire('nouveauPoste', 12, {});
  if (f.caisse < f.revenus * 0.02) dire('financesDures', 6, {});
  if (f.depense >= 8_000_000_000) dire('investissements', 5, { montant: f.depense });
  if (ecartSupporters(m) < -18) dire('supportersHostiles', 7, {});
  if (ecartSupporters(m) > 25) dire('supportersHeureux', 5, {});
  /* bancs du même championnat, ces dix derniers jours */
  for (const x of m.journal.slice(-60)) {
    if (!x.type?.startsWith('banc-') || x.clubId === m.moi || joursEntre(x.date, m.date) > 10) continue;
    if (m.clubs.get(x.clubId)?.ligue !== c.ligue || !x.qui) continue;
    const v = { autre: x.clubId, qui: x.qui };
    if (x.type === 'banc-depart') dire('rivalLicencie', 6, v);
    if (x.type === 'banc-arrivee') dire('nouveauCoach', 5, v);
  }
  const p = m.messages.find((x) => x.decision?.poste && joursEntre(x.date, m.date) <= 12);
  if (p) dire('offreEmploi', 7, { autre: p.decision.poste });
}

/* ---------- Ce que le manager a déjà dit ---------- */
function memoire(m, i, cl, tous, dire) {
  for (const x of m.presse.memoire) {
    const age = joursEntre(x.date, m.date),
      quand = x.date;
    if (age < 25 || age > 400) continue;
    if (x.quoi === 'ambition' && cl[i].mj >= 10) {
      const attendu = rangAttendu(m, m.moi),
        v = { quand, place: ordinal(i + 1) };
      if (i + 1 >= attendu + 4) dire('rappelAmbitionMal', 9, v);
      if (i + 1 < attendu || !i) dire('rappelAmbitionBien', 6, v);
    }
    const j = x.j && m.joueurs.get(x.j);
    if (j?.clubId === m.moi) {
      const l = tableButs(m).get(j.id) ?? [];
      if (x.quoi === 'soutien' && x.panne && l.length) {
        const depuis = l.slice(-5).reduce((s, y) => s + y.buts, 0);
        dire(depuis >= 2 ? 'rappelSoutienOui' : 'rappelSoutienNon', depuis >= 2 || !depuis ? 8 : 0, { j: j.id });
      }
      if (x.quoi === 'critique' && age < 150) dire('rappelCritique', 6, { quand, j: j.id });
    }
    if (x.quoi === 'jeunes' && tous.length >= 6) {
      const jeune = m
        .effectif(m.moi)
        .find((y) => ageDe(y, m.date) <= 20 && y.matchsEquipe && y.minutes / (90 * y.matchsEquipe) > 0.4);
      jeune ? dire('rappelJeunesTenu', 6, { j: jeune.id }) : dire('rappelJeunes', 6, { quand });
    }
  }
}

/**
 * Tous les faits du jour, du plus fort au plus faible. `x` : match concerné ; `genre` : 'avant', 'apres' ou 'point'. Un
 * même sujet n'est rendu qu'une fois par personne.
 */
export function relever(m, { genre = 'point', x = null } = {}) {
  const l = new Map(),
    dire = (s, p, v) => {
      if (!p) return;
      const k = `${s}|${v.j ?? ''}|${v.autre ?? ''}`;
      if (!l.has(k) || l.get(k).p < p) l.set(k, { s, p, v });
    };
  if (genre === 'apres' && x) duMatch(m, x, dire);
  if (genre === 'avant' && x) avantLeMatch(m, x, dire);
  const calme = (s, p, v) => dire(s, genre === 'point' ? p : p * 0.62, v);
  deLaSaison(m, calme);
  desHommes(m, calme);
  duMarche(m, calme);
  duClub(m, calme);
  for (const s of ['vestiaire', 'metier', 'arrivants']) dire(s, 1, {});
  return [...l.values()].sort((a, b) => b.p - a.p || (a.s < b.s ? -1 : 1));
}
