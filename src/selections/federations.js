/**
 * Les fédérations : sélectionneurs, objectifs, patience, crises et marché des bancs nationaux. Les attentes sont écrites
 * avant la compétition et ne changent plus ensuite. Un entraîneur n'a jamais deux employeurs. Aucun accès à la page.
 */
import { NATION } from '../donnees/configuration/associations.js';
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import { GRADES, creerCoach } from '../tactique/coach.js';
import { ordre } from './classement.js';
import * as K from './reglages.js';
import { noter } from './journal.js';

const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const normal = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const indice = (g) => Math.max(0, GRADES.indexOf(g));
/** Familles de jeu : deux idées opposées ne se marient pas. */
const FAMILLE = {
  ...{ possession: 'possession', passesCourtes: 'possession', position: 'possession', patiente: 'possession' },
  ...{ combine: 'possession', relance: 'possession', possessionVerticale: 'possession', ailes: 'transitions' },
  ...{
    transitions: 'transitions',
    vertical: 'transitions',
    contre: 'direct',
    direct: 'direct',
    equilibre: 'equilibre',
  },
};
/** Un bloc bas assumé pousse vers le jeu direct, quelle que soit l'animation offensive annoncée. */
const familleDe = (p) =>
  p.defense === 'blocBas' || (p.defense === 'medianCompact' && FAMILLE[p.attaque] !== 'possession')
    ? 'direct'
    : (FAMILLE[p.attaque] ?? 'equilibre');
const ACCORD = {
  possession: { possession: 1, transitions: 0.55, equilibre: 0.5, direct: 0.05 },
  transitions: { possession: 0.55, transitions: 1, equilibre: 0.6, direct: 0.5 },
  direct: { possession: 0.15, transitions: 0.6, equilibre: 0.65, direct: 1 },
  equilibre: { possession: 0.55, transitions: 0.65, equilibre: 1, direct: 0.65 },
};
const DE_FAMILLE = {
  possession: ['position', 'chasse'],
  transitions: ['transitions', 'medianActif'],
  direct: ['direct', 'medianCompact'],
  equilibre: ['equilibre', 'blocMedian'],
};
/** Projet de jeu d'une fédération : [famille, intransigeance]. Connu pour les grandes nations, tiré une fois ailleurs. */
export function projetDe(m, code) {
  if (K.STYLES[code]) return K.STYLES[code];
  const R = generateur(code, 'projet');
  return [['possession', 'transitions', 'direct', 'equilibre'][Math.floor(R() * 4)], 0.15 + R() * 0.25];
}
/** Grade attendu d'un sélectionneur, d'après le rang mondial. */
const gradeVise = (rang) => (rang <= 8 ? 8 : rang <= 20 ? 7 : rang <= 45 ? 6 : rang <= 80 ? 4 : rang <= 130 ? 3 : 1);
export const nomCoach = (m, id) =>
  id === 'moi'
    ? m.manager
    : (m.profils.get(id)?.nom ?? m.nomsCoachs.get(id) ?? m.sel?.nomsCoachs[id] ?? 'Le sélectionneur');

/* ---------- Installation ---------- */
/** Un sélectionneur par nation : celui qui était en poste, retrouvé dans le catalogue quand il y figure. */
export function installer(m) {
  const S = m.sel,
    parNom = new Map([...m.profils.values()].map((p) => [normal(p.nom), p])),
    enClub = new Set([...m.clubs.values()].map((c) => c.coach.id)),
    rangs = ordre(S.points),
    pris = new Set(),
    /* les bancs du Mondial 2026 font foi : ailleurs, le même homme n'est arrivé que plus tard */
    codes = [...NATION.keys()].sort(
      (a, b) => (S.donnees.nations[b].mondial2026 ? 1 : 0) - (S.donnees.nations[a].mondial2026 ? 1 : 0),
    );
  for (const code of codes) {
    const releve = S.donnees.nations[code].coach,
      nom = releve && !pris.has(normal(releve)) ? releve : null,
      p = nom ? parNom.get(normal(nom)) : null,
      rang = rangs.indexOf(code) + 1,
      libre = p && !enClub.has(p.id);
    const id = libre ? p.id : `N${code}0`;
    if (!libre) S.nomsCoachs[id] = nom ?? 'Sélectionneur intérimaire';
    if (nom) pris.add(normal(nom));
    S.coachs[code] = banc(m, code, creerLocal(id, libre ? p : null, code, rang, m), m.date, 2);
  }
}
function creerLocal(id, profil, code, rang, m) {
  if (profil) return creerCoach(id, profil);
  const [famille] = projetDe(m, code),
    R = generateur(id, 'local'),
    /* un entraîneur sans fiche suit souvent l'école de son pays */
    f = R() < 0.65 ? famille : ['possession', 'transitions', 'direct', 'equilibre'][Math.floor(R() * 4)],
    [attaque, defense] = DE_FAMILLE[f];
  return creerCoach(id, {
    ...{ attaque, defense, formation: ['4-2-3-1', '4-3-3', '4-4-2', '5-3-2', '4-1-4-1'][Math.floor(R() * 5)] },
    grade: GRADES[borner(gradeVise(rang) - 1 + Math.round(R() * 1.4 - 0.7), 0, 9)],
  });
}
/** Fin du contrat : l'été de la prochaine grande échéance. */
function banc(m, code, coach, date, ans) {
  const an = +date.slice(0, 4) + (date.slice(5) >= '07-15' ? 1 : 0),
    fin = an + ans - (an % 2 === 0 ? 0 : 1);
  return {
    ...{ coach, depuis: date, fin: `${Math.max(fin, an)}-07-31`, cohesion: 58, confiance: 62, alerte: 0 },
    ...{ v: 0, n: 0, d: 0, objectif: null, interim: null },
  };
}

/* ---------- Objectifs et jugement ---------- */
const PALIERS = ['groupes', 'seizièmes', 'huitièmes', 'quarts', 'demi-finales', 'finale', 'titre'];
export const OBJECTIFS = {
  qualification: 'Se qualifier pour la phase finale',
  participer: 'Faire bonne figure dans le groupe',
  seizièmes: 'Sortir des groupes',
  huitièmes: 'Atteindre les huitièmes de finale',
  quarts: 'Atteindre les quarts de finale',
  'demi-finales': 'Atteindre le dernier carré',
  finale: 'Atteindre la finale',
  titre: 'Gagner le tournoi',
  progresser: 'Gagner des places au classement mondial',
};
/** Objectif d'une phase finale, d'après la place de la nation parmi les participants. Fixé une fois, avant le tirage joué. */
export function objectifPour(m, e, code) {
  const r = ordre(m.sel.points, e.participants).indexOf(code) + 1,
    n = e.participants.length;
  if (n === 48)
    return r <= 2
      ? 'finale'
      : r <= 5
        ? 'demi-finales'
        : r <= 10
          ? 'quarts'
          : r <= 18
            ? 'huitièmes'
            : r <= 32
              ? 'seizièmes'
              : 'participer';
  return r <= 2
    ? 'finale'
    : r <= 4
      ? 'demi-finales'
      : r <= 8
        ? 'quarts'
        : r <= 15 && n >= 24
          ? 'huitièmes'
          : 'participer';
}
/** Parcours d'une nation dans une phase finale : dernier tour atteint. */
export function parcoursDe(m, e, code) {
  if (e.vainqueur === code) return 'titre';
  const T = { 'Seizièmes de finale': 1, 'Huitièmes de finale': 2, 'Quarts de finale': 3, 'Demi-finales': 4, Finale: 5 };
  let v = 0;
  for (const x of e.resultats ?? m.sel.parComp.get(e.id) ?? [])
    if (x.dom === code || x.ext === code) v = Math.max(v, T[x.tour] ?? 0);
  return PALIERS[v];
}
const valeurDe = (x) => (x === 'participer' ? 0 : PALIERS.indexOf(x));
/** Une édition s'achève : la fédération compare le parcours à l'objectif écrit avant. */
export function juger(m, e) {
  const S = m.sel;
  if (e.participants && e.objectifs)
    for (const code of e.participants) {
      const c = S.coachs[code],
        fait = parcoursDe(m, e, code),
        ecart = valeurDe(fait) - valeurDe(e.objectifs[code]),
        poids = e.type === 'CDM' ? 1.3 : 1;
      (e.parcours ??= {})[code] = fait;
      if (!c) continue;
      c.confiance = borner(c.confiance + (fait === 'titre' ? 40 : ecart >= 0 ? 8 + ecart * 9 : ecart * 15) * poids);
      (c.parcours ??= []).push([e.nom, fait, e.objectifs[code]]);
      c.parcours = c.parcours.slice(-8);
      if (code === S.poste?.nation) S.poste.bilan = { nom: e.nom, fait, objectif: e.objectifs[code] };
      if (c.confiance < 32) decider(m, code, `${NOM_PARCOURS[fait]} (${e.nom})`);
    }
  /* une qualification manquée pèse selon le rang : une petite nation n'y est pas tenue */
  if (e.qualifies && ['QEURO', 'QCAN'].includes(e.type)) rates(m, e, e.qualifies);
  if (e.type === 'BARRAGES') {
    const Y = e.annee,
      tous = Object.keys(K.QUOTAS).flatMap((z) => S.editions[`QCDM-${z}-${Y}`]?.qualifies ?? []);
    if (tous.length) rates(m, e, [...tous, ...e.qualifies, ...e.hotes], 48);
  }
}
const NOM_PARCOURS = {
  groupes: 'une élimination dès les groupes',
  seizièmes: 'une élimination en seizièmes de finale',
  huitièmes: 'une élimination en huitièmes de finale',
  quarts: 'une élimination en quarts de finale',
  'demi-finales': 'une demi-finale perdue',
  finale: 'une finale perdue',
  titre: 'un titre',
};
function rates(m, e, qualifies, places = qualifies.length) {
  const S = m.sel,
    zone = e.type === 'BARRAGES' ? null : e.zone,
    l = ordre(
      S.points,
      [...NATION.keys()].filter((c) => (!zone || NATION.get(c).zone === zone) && !S.suspendues.includes(c)),
    );
  l.forEach((code, i) => {
    const c = S.coachs[code];
    if (!c) return;
    if (qualifies.includes(code)) {
      /* une qualification inattendue se fête */
      if (i >= places) {
        c.confiance = borner(c.confiance + 22);
        noter(m, {
          genre: 'exploitQualif',
          nations: [code],
          texte: `${NATION.get(code).nom} se qualifie contre toute attente : ${e.nom}.`,
          poids: 3,
        });
      } else c.confiance = borner(c.confiance + 5);
      return;
    }
    if (i >= places * 0.75) return;
    S.echecs[code] = (S.echecs[code] ?? 0) + 1;
    c.confiance = borner(c.confiance - 34);
    noter(m, {
      ...{ genre: S.echecs[code] > 1 ? 'crise' : 'echec', nations: [code], poids: 3 },
      texte:
        S.echecs[code] > 1
          ? `${NATION.get(code).nom} manque une deuxième qualification de suite : crise à la fédération.`
          : `${NATION.get(code).nom} manque la qualification : ${e.nom}.`,
    });
    if (c.confiance < 34) decider(m, code, 'la qualification manquée');
  });
  for (const c of qualifies) delete S.echecs[c];
}
/** Après chaque match : la confiance suit les résultats attendus, pas chaque défaite. */
export function apresMatch(m, x, attendus) {
  [x.dom, x.ext].forEach((code, i) => {
    const c = m.sel.coachs[code];
    if (!c) return;
    const e = x.score[i] - x.score[1 - i],
      r = e > 0 ? 1 : e ? 0 : 0.5;
    c[e > 0 ? 'v' : e ? 'd' : 'n']++;
    /* l'année du sélectionneur : résultats, résultats attendus, niveau des adversaires, victoires contre plus fort */
    const an = (c.an ??= { j: 0, r: 0, a: 0, adverse: 0, grands: 0 });
    an.j++;
    an.r += r;
    an.a = Math.round((an.a + attendus[i]) * 1000) / 1000;
    an.adverse += Math.round(m.sel.points[[x.dom, x.ext][1 - i]]);
    if (r === 1 && attendus[i] < 0.42 && !/^AM-/.test(x.comp)) an.grands++;
    c.confiance = borner(c.confiance + (r - attendus[i]) * (/^AM-/.test(x.comp) ? 2 : 7));
  });
}
/** Étapes d'une crise : inquiétude, avertissement, puis décision. Jamais pendant une phase finale. */
export function suivre(m) {
  const S = m.sel,
    enTournoi = new Set(
      Object.values(S.editions)
        .filter((e) => e.etat === 'cours' && e.dates && e.dates[0] <= m.date)
        .flatMap((e) => e.participants ?? []),
    );
  for (const [code, c] of Object.entries(S.coachs)) {
    if (c.interim) {
      if (c.interim.jusque <= m.date) nommer(m, code);
      continue;
    }
    if (enTournoi.has(code) || S.appels[code]) continue;
    if (c.fin <= m.date) {
      if (c.confiance >= 52) {
        c.fin = `${+c.fin.slice(0, 4) + 2}-07-31`;
        continue;
      }
      decider(m, code, 'la fin du contrat');
      continue;
    }
    if (c.confiance < 30 && joursEntre(c.depuis, m.date) > 200) {
      c.alerte++;
      if (c.alerte === 1)
        noter(m, {
          genre: 'pression',
          nations: [code],
          texte: `${NATION.get(code).nom} : ${nomCoach(m, c.coach.id)} sous pression.`,
          poids: 1,
        });
      else if (c.alerte >= 4 && c.confiance < 22) decider(m, code, 'une série de mauvais résultats');
    } else if (c.confiance > 45) c.alerte = 0;
  }
}
/** Fin d'un mandat : un adjoint assure l'intérim, puis la fédération compare des candidats. */
export function decider(m, code, motif, depart = motif) {
  const S = m.sel,
    c = S.coachs[code];
  if (c.interim) return;
  const sortant = c.coach.id,
    nom = nomCoach(m, sortant);
  (S.bancs[code] ??= []).push({ id: sortant, nom, debut: c.depuis, fin: m.date, motif, v: c.v, n: c.n, d: c.d });
  S.bancs[code] = S.bancs[code].slice(-8);
  noter(m, {
    ...{ genre: 'depart', nations: [code], poids: 2, coach: nom },
    texte: `${NATION.get(code).nom} se sépare de ${nom} après ${motif}.`,
  });
  if (sortant === 'moi') S.finMandat?.(depart);
  const R = generateur(S.graine, code, m.date, 'interim');
  Object.assign(c, {
    coach: { ...c.coach, id: `I${code}`, grade: GRADES[Math.max(0, indice(c.coach.grade) - 2)] },
    ...{ an: null, depuis: m.date, confiance: 55, alerte: 0, cohesion: Math.max(48, c.cohesion - 8), v: 0, n: 0, d: 0 },
    interim: { depuis: m.date, motif, jusque: ajouterJours(m.date, 18 + Math.floor(R() * 25)) },
  });
}

/* ---------- Marché des sélectionneurs ---------- */
/** Poids d'un recrutement, sur 100. */
export const POIDS = {
  ...{ style: 30, reputation: 20, vecu: 15, langue: 10, stars: 10, disponibilite: 10, personnalite: 5 },
};
/** Entraîneurs pris : un club, une sélection, et le manager humain nulle part ailleurs. */
export const occupes = (m) =>
  new Set([
    ...[...m.clubs.values()].map((c) => c.coach.id),
    ...Object.values(m.sel?.coachs ?? {}).map((c) => c.coach.id),
  ]);
/** { note, refus, detail } : `refus` est une raison qui ferme la porte, quelle que soit la note. */
export function evaluer(m, code, p) {
  const S = m.sel,
    [famille, dur] = projetDe(m, code),
    accord = ACCORD[famille][familleDe(p)],
    rang = ordre(S.points).indexOf(code) + 1,
    vise = gradeVise(rang),
    g = indice(p.grade),
    vecu = Object.values(S.bancs)
      .flat()
      .filter((b) => b.id === p.id).length,
    langues = K.languesDe(code),
    sien = p.pays ? K.languesDe(p.pays) : [],
    R = generateur(S.graine, code, p.id, 'avis'),
    /* idées opposées et fédération attachée à son jeu : la porte est fermée, sauf évolution avérée de l'entraîneur */
    refus =
      accord < 0.2 && dur >= 0.6 && !p.evolution
        ? 'Ses idées sont à l’opposé du jeu voulu par la fédération.'
        : g > vise + 3
          ? 'Il vise un poste plus prestigieux.'
          : (S.bancs[code] ?? []).slice(-2).some((b) => b.id === p.id)
            ? 'Il vient de quitter ce poste.'
            : null,
    detail = {
      style: accord * (1 - dur * 0.3) + 0.3 * dur * (accord > 0.8 ? 1 : 0),
      reputation: borner(1 - Math.abs(g - vise) * 0.18, 0, 1),
      vecu: Math.min(1, 0.25 + vecu * 0.3 + (p.origine === 'selection' ? 0.5 : 0)),
      langue: p.pays === code ? 1 : sien.some((l) => langues.includes(l)) ? 0.8 : 0.35,
      stars: rang <= 20 ? g / 9 : 0.6,
      disponibilite: 1,
      personnalite: 0.3 + R() * 0.7,
    };
  return {
    note: Math.round(Object.entries(POIDS).reduce((s, [k, w]) => s + w * detail[k], 0) * 10) / 10,
    ...{ refus, detail },
  };
}
export function candidatsPour(m, code, n = 5) {
  const pris = occupes(m);
  return [...m.profils.values()]
    .filter((p) => !pris.has(p.id) && p.id !== 'moi')
    .map((p) => ({ p, ...evaluer(m, code, p) }))
    .filter((x) => !x.refus)
    .sort((a, b) => b.note - a.note || (a.p.id < b.p.id ? -1 : 1))
    .slice(0, n);
}
export function nommer(m, code) {
  const S = m.sel,
    rang = ordre(S.points).indexOf(code) + 1,
    l = candidatsPour(m, code),
    R = generateur(S.graine, code, m.date, 'nomination');
  let coach = null;
  /* hors des cent premières nations, le banc revient le plus souvent à un technicien du pays */
  if (rang <= 100 || R() < 0.2)
    for (const x of l)
      if (x.note >= 52 && R() < 0.75) {
        coach = creerCoach(x.p.id, x.p);
        break;
      }
  if (!coach) {
    const id = `N${code}${(S.compteurCoachs = (S.compteurCoachs ?? 0) + 1)}`;
    S.nomsCoachs[id] = S.identite(code, generateur(S.graine, id))?.nom ?? 'Un technicien local';
    coach = creerLocal(id, null, code, rang, m);
  }
  const avant = S.coachs[code];
  S.coachs[code] = { ...banc(m, code, coach, m.date, 2), cohesion: avant.cohesion, parcours: avant.parcours };
  noter(m, {
    ...{ genre: 'arrivee', nations: [code], poids: 2, coach: nomCoach(m, coach.id) },
    texte: `${nomCoach(m, coach.id)} devient sélectionneur : ${NATION.get(code).nom}.`,
  });
}
