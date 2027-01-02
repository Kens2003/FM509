/**
 * Les sélections vues par les écrans : équipes, joueurs, matchs et compétitions au même format que les clubs, pour que les
 * pages de match, de tactique et de calendrier servent aux deux. Lecture seule : ni niveau caché, ni potentiel.
 */
import { ASSOCIATIONS, NATION, ZONES } from '../../donnees/configuration/associations.js';
import { ajouterJours, joursEntre } from '../../donnees/services/calculAge.js';
import * as X from '../../selections/index.js';
import * as R from './raccordement.js';
import * as T from './traduction.js';
import { completer } from '../../selections/viviers.js';
import { moyenne } from '../../donnees/services/calculMoyenne.js';

/** Maillots : principal, puis second. Une nation absente joue en blanc, avec un second maillot bleu nuit. */
const MAILLOTS = Object.fromEntries(
  `ALB d0021b ffffff|ALG ffffff 0a7d3b|ANG c8102e 111111|ARG 75aadb 1d2b53|AUS ffcd00 00843d|AUT d0021b ffffff|BEL d0021b f2e3a0|BFA 0a8a3c ffffff|BIH 1a3d8f ffffff|BOL 0a7d3b ffffff|BRA fedd00 1f4fa3|CAN d0021b ffffff|CHI d52b1e ffffff|CHN c8102e ffffff|CIV f77f00 ffffff|CMR 0a7d3b d0021b|COD 2a8fd6 d0021b|COL fcd116 1a2a5e|CPV 1a3d8f ffffff|CRC c8102e ffffff|CRO d0021b 1a2a5e|CUW 1a3d8f ffffff|CZE c8102e ffffff|DEN c60c30 ffffff|ECU fcd116 1a2a5e|EGY c8102e ffffff|ENG ffffff c8102e|ESP c60b1e f2e3a0|FIN ffffff 1a3d8f|FRA 21409a ffffff|GAB fcd116 1a3d8f|GER ffffff 111111|GHA ffffff fcd116|GRE ffffff 1a5fb4|GUA 2a8fd6 ffffff|GUI c8102e ffffff|HAI 1f3fa8 c8102e|HON ffffff 2a8fd6|HUN c8102e ffffff|IRL 0a8a3c ffffff|IRN ffffff c8102e|IRQ 0a7d3b ffffff|ISL 1a4fa3 ffffff|ISR 1a5fb4 ffffff|ITA 1f5fbf ffffff|JAM fed100 111111|JOR ffffff c8102e|JPN 1a2f8f ffffff|KOR d0021b 111111|KSA 0a7d3b ffffff|MAR c1272d ffffff|MEX 0a6b3c 111111|MLI fcd116 0a7d3b|NED f36c21 1a2a5e|NGA 0a8a3c ffffff|NIR 0a8a3c ffffff|NOR c8102e ffffff|NZL ffffff 111111|PAN c8102e ffffff|PAR d0021b 1a3d8f|PER ffffff c8102e|POL ffffff c8102e|POR b3122e ffffff|QAT 7a1535 ffffff|ROU fcd116 c8102e|RSA fcd116 0a7d3b|SCO 14284f f2b6c0|SEN ffffff 0a7d3b|SRB c8102e ffffff|SUI d52b1e ffffff|SVK 1a4fa3 ffffff|SVN ffffff 2a8fd6|SWE fecc00 1a4fa3|TUN ffffff c8102e|TUR c8102e ffffff|UKR fcd116 1a5fb4|URU 6db3e8 ffffff|USA ffffff 1a2a5e|UZB ffffff 1a5fb4|VEN 7a1535 ffffff|WAL c8102e fcd116|ZAM 0a8a3c f77f00`
    .split('|')
    .map((t) => t.split(' '))
    .map(([c, a, b]) => [c, [`#${a}`, `#${b}`]]),
);
export const nomsNations = Object.fromEntries(ASSOCIATIONS.map((a) => [R.codePays(a.code), a.nom]));
const memo = new Map();
/** Une nation au format d'un club. */
export function nation(code) {
  const a = NATION.get(code);
  if (!a) return null;
  if (!memo.has(code)) {
    const [principale, seconde] = MAILLOTS[code] ?? ['#f2f2f2', '#1d2b53'];
    memo.set(code, {
      ...{ id: code, nation: true, nom: a.nom, court: a.nom, code, drapeau: R.codePays(code), pays: R.codePays(code) },
      ...{ zone: a.zone, ville: '', stade: null, comp: null, tenue: { principale, seconde, motif: 'uni' } },
    });
  }
  return memo.get(code);
}
export const zones = ZONES;

/* ---------- Joueurs ---------- */
/** Fiche d'un joueur hors des championnats, complétée pour la traduction commune. */
function enFiche(m, j) {
  completer(j);
  const absent = m.sel.absents[j.id] > m.date ? m.sel.absents[j.id] : null;
  return {
    ...j,
    ...{ nationalite: j.nation, pied: 'D', niveau: j.moy, moy: moyenne(j.notes, j.poste) ?? j.moy, clubId: null },
    ...{ proprietaireId: null, pret: null, numero: null, contrat: null, jaunes: {}, suspensions: {}, liste: false },
    ...{ minutes: 0, matchsEquipe: 0, reprise: null, potentiel: j.moy, charges: [], comps: [] },
    blessure: absent && { type: 'Blessure', debut: m.date, fin: absent, retourMin: absent, retourMax: absent },
  };
}
/** Joueur vu par les écrans, d'où qu'il vienne. `groupe` : numéro et suspension propres à la sélection. */
export function joueur(s, id, groupe = null) {
  const m = s.monde,
    j = m.sel && X.personne(m, id);
  if (!j) return null;
  const u = j.exterieur
    ? Object.assign(T.joueur(m, enFiche(m, j)), { exterieur: true, clubNom: j.club, valeur: null, contrat: null })
    : { ...s.joueurClub(id) };
  if (!groupe) return u;
  return Object.assign(u, {
    ...{ numero: groupe.numero ?? u.numero, appele: true, transit: null, appel: null },
    suspendu: m.sel.suspensions[id]?.[groupe.famille] > 0 ? { [groupe.famille]: 1 } : null,
  });
}
/** Joueurs d'une nation : le groupe réuni, sinon la liste que ferait son sélectionneur aujourd'hui. */
export function groupe(s, code) {
  const m = s.monde,
    a = m.sel.appels[code],
    prochain = [...(m.sel.saison.matchs ?? [])].find((x) => !x.score && (x.dom === code || x.ext === code)),
    famille = X.convocations.familleDe(a?.comp ?? prochain?.comp ?? 'AM-0'),
    l = a?.liste ?? X.convocations.selectionner(m, code).liste;
  return {
    reuni: Boolean(a),
    objet: a?.objet ?? null,
    jusque: a?.fin ?? null,
    joueurs: l.map((x, i) => {
      const caps = X.convocations.capesDe(m, x.id);
      return {
        j: joueur(s, x.id, { numero: a ? x.numero : i + 1, famille }),
        ...{ raisons: x.raisons, selections: caps[0], buts: caps[1], passes: caps[2] },
      };
    }),
  };
}

/* ---------- Matchs et compétitions ---------- */
const brancher = (s, x) => {
  if (x.brut?.resume) x.archive = true;
  if (!Object.hasOwn(x, 'cr'))
    Object.defineProperty(x, 'cr', {
      configurable: true,
      get() {
        return s.compteRendu(this);
      },
    });
  return x;
};
export const match = (s, id) => {
  const x = s.monde?.sel?.saison.parId.get(id);
  return x ? brancher(s, x) : null;
};
export const matchsDe = (s, code) =>
  s.monde.sel.saison.matchs
    .filter((x) => x.dom === code || x.ext === code)
    .map((x) => brancher(s, x))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
export const tousLesMatchs = (s) => s.monde.sel.saison.matchs.map((x) => brancher(s, x));
/** Une édition au format d'une compétition de clubs. */
export function competition(s, id) {
  const m = s.monde;
  if (!m?.sel) return null;
  if (/^AM-/.test(id))
    return { id, nom: 'Match amical', court: 'Amical', type: 'coupe', clubs: [], international: true };
  const e = m.sel.editions[id] ?? m.sel.archives.find((a) => a.id === id);
  return e
    ? { id, nom: e.nom, court: e.nom, type: 'coupe', clubs: e.participants ?? [], international: true, pays: null }
    : null;
}
const ETATS = { attente: 'À venir', cours: 'En cours', fini: 'Terminée' };
/** Éditions, des plus proches aux plus anciennes. */
export const editions = (s) =>
  Object.values(s.monde.sel.editions)
    .map((e) => ({
      ...{
        id: e.id,
        nom: e.nom,
        zone: e.zone,
        type: e.type,
        annee: e.annee,
        etat: ETATS[e.etat],
        finale: Boolean(e.dates),
      },
      ...{ dates: e.dates ?? null, hotes: e.hotes, vainqueur: e.vainqueur ?? null, qualifies: e.qualifies ?? null },
    }))
    .sort((a, b) => b.annee - a.annee || (a.id < b.id ? -1 : 1));
const ORIGINE = {
  officiel: 'Règlement publié',
  continuite: 'Règle de continuité du jeu',
};
/** Tout ce qu'il faut pour afficher une édition : groupes, tours, classement des buteurs, règle et hôtes. */
export function edition(s, id) {
  const m = s.monde,
    e = m.sel.editions[id];
  if (!e) return null;
  const l = (m.sel.parComp.get(id) ?? []).map((x) => brancher(s, x)),
    /* les feuilles d'un ancien exercice ne sont plus là : les scores gardés suffisent */
    matchs = l.length ? l : (e.resultats ?? []).map((x, i) => ({ ...x, id: `${id}-r${i}`, archive: true })),
    noms = Object.keys(e.groupes ?? {}),
    tours = [...new Set(matchs.filter((x) => !noms.includes(x.tour)).map((x) => x.tour))];
  return {
    ...{
      id,
      nom: e.nom,
      type: e.type,
      annee: e.annee,
      etat: ETATS[e.etat],
      dates: e.dates ?? null,
      finale: Boolean(e.dates),
    },
    ...{ hotes: e.hotes, hoteFictif: e.type === 'CDM' && X.editions.hoteFictif('CDM', e.annee) },
    regle: ORIGINE[e.regles?.statut] ?? null,
    source: X.reglages.SOURCES[e.regles?.source] ?? null,
    groupes: noms.map((nom) => ({
      nom,
      lignes: X.editions.tableDe(m, e, nom),
      matchs: matchs.filter((x) => x.tour === nom),
    })),
    tours: tours.map((nom) => ({ nom, matchs: matchs.filter((x) => x.tour === nom) })),
    matchs,
    palmares: e.joueurs ? X.appels.palmaresDe(m, e) : null,
    ...{ prix: e.prix ?? null, vainqueur: e.vainqueur ?? null, finaliste: e.finaliste ?? null },
    ...{ troisieme: e.troisieme ?? null, qualifies: e.qualifies ?? null, barragistes: e.barragistes ?? null },
    tirage: e.dates && e.ouverte ? { graine: m.sel.graine } : null,
  };
}

/* ---------- Mondial 2026 : une archive, dévoilée jour après jour ---------- */
export function mondial2026(s) {
  const d = s.monde.sel.donnees.mondial2026,
    /* le résultat n'est connu que le lendemain */
    l = d.matchs.map(([date, tour, dom, ext, a, b, fin], i) => {
      const joue = date < s.date;
      return {
        ...{ id: `CDM-2026-${i}`, date, tour, dom, ext, archive: true, score: joue ? [a, b] : null },
        ...{ ap: joue && fin !== null, tab: joue && Array.isArray(fin) ? fin : null },
      };
    }),
    connus = l.filter((x) => x.score || /^Group/.test(x.tour)),
    fini = l.every((x) => x.score);
  return { hotes: d.hotes, matchs: connus, prix: fini ? d.prix : null, fini };
}

/* ---------- Classement et sélectionneurs ---------- */
export function classement(s) {
  const S = s.monde.sel;
  return ASSOCIATIONS.map(({ code, zone }) => ({
    ...{ code, zone, rang: S.rangs[code], points: Math.round(S.points[code]), suspendue: S.suspendues.includes(code) },
    ...{ depart: S.rangsAn?.[code] ?? S.rangs[code], ...selectionneur(s, code) },
  })).sort((a, b) => a.rang - b.rang);
}
export function selectionneur(s, code) {
  const m = s.monde,
    c = m.sel.coachs[code];
  return {
    coach: c.interim ? null : X.federations.nomCoach(m, c.coach.id),
    ...{
      coachId: m.profils.has(c.coach.id) ? c.coach.id : null,
      interim: Boolean(c.interim),
      depuis: c.depuis,
      fin: c.fin,
    },
    ...{ formation: c.coach.formation, jeu: T.jeu(c.coach), grade: c.coach.grade, bilan: [c.v, c.n, c.d] },
  };
}
const MOTS = [
  [70, 'Totale'],
  [52, 'Bonne'],
  [38, 'Fragile'],
  [22, 'Faible'],
  [-1, 'Rompue'],
];
export const motConfiance = (v) => MOTS.find(([k]) => v >= k)[1];
/** Une nation complète : identité, parcours, sélectionneurs, records et rivaux. */
export function fiche(s, code) {
  const m = s.monde,
    S = m.sel;
  if (!NATION.has(code)) return null;
  const c = S.coachs[code],
    stats = Object.entries(S.stats)
      .filter(([id, x]) => x[0] && nationDuJoueur(m, id) === code)
      .map(([id, x]) => ({
        j: joueur(s, id),
        nom: X.personne(m, id)?.nom,
        selections: x[0],
        buts: x[1],
        passes: x[2],
      })),
    depart = S.donnees.nations[code].appeles
      .filter(([id]) => !S.stats[id])
      .map(([id, caps, buts]) => ({
        j: joueur(s, id),
        nom: X.personne(m, id)?.nom,
        selections: caps,
        buts,
        passes: null,
      })),
    tous = [...stats, ...depart].filter((x) => x.nom);
  return {
    ...nation(code),
    ...{ rang: S.rangs[code], points: Math.round(S.points[code]), suspendue: S.suspendues.includes(code) },
    ...selectionneur(s, code),
    confiance: motConfiance(c.confiance),
    parcours: [...(c.parcours ?? [])].reverse(),
    bancs: [...(S.bancs[code] ?? [])].reverse(),
    capes: [...tous].sort((a, b) => b.selections - a.selections).slice(0, 12),
    buteurs: [...tous]
      .filter((x) => x.buts)
      .sort((a, b) => b.buts - a.buts)
      .slice(0, 12),
    rivaux: X.reglages.RIVALITES.filter((p) => p.includes(code)).map(([a, b]) => (a === code ? b : a)),
    titres: S.archives.filter((a) => a.vainqueur === code).reverse(),
    faits: [...S.journal]
      .reverse()
      .filter((f) => f.nations.includes(code))
      .slice(0, 25),
  };
}
const nationDuJoueur = (m, id) =>
  m.sel.liens[id]?.nation ?? m.sel.appelesDepart.get(id)?.code ?? X.personne(m, id)?.nation;
/** Internationaux qui ont joué pendant la carrière, totaux d'avant compris. */
export function records(s) {
  const m = s.monde;
  return Object.entries(m.sel.stats)
    .map(([id, x]) => ({
      ...{ id, j: joueur(s, id), nom: X.personne(m, id)?.nom, nation: nationDuJoueur(m, id) },
      ...{ selections: x[0], buts: x[1], passes: m.sel.capesDepart.get(id)?.[0] ? null : x[2] },
    }))
    .filter((x) => x.nom && x.nation)
    .sort((a, b) => b.buts - a.buts || b.selections - a.selections)
    .slice(0, 600);
}
export const journal = (s, n = 80) => [...s.monde.sel.journal].reverse().slice(0, n);
export const archives = (s) => [...s.monde.sel.archives].reverse();
/** Carrière internationale d'un joueur de club, pour sa fiche. */
export function international(s, id) {
  const m = s.monde,
    S = m.sel;
  if (!S) return null;
  const lien = S.liens[id] ?? null,
    depart = S.appelesDepart.get(id),
    code = lien?.nation ?? depart?.code ?? null,
    caps = X.convocations.capesDe(m, id),
    j = m.joueurs.get(id);
  if (!code) return null;
  return {
    ...{ nation: nation(code), selections: caps[0], buts: caps[1], passes: caps[2], retraite: S.retraites[id] ?? null },
    appel: j?.appel ?? null,
  };
}

/* ---------- Notre sélection ---------- */
const euros = R.enEuros;
export function poste(s) {
  const m = s.monde,
    S = m.sel,
    p = S?.poste;
  if (!p) return null;
  const c = S.coachs[p.nation],
    r = X.poste.prochainRassemblement(m);
  return {
    ...{
      nation: nation(p.nation),
      depuis: p.depuis,
      fin: c.fin,
      salaire: euros(p.salaire),
      confiance: motConfiance(c.confiance),
    },
    ...{ rang: S.rangs[p.nation], rangs: p.rangs, bilan: [c.v, c.n, c.d], liste: p.liste },
    ...{ rassemblement: r, reuni: Boolean(S.appels[p.nation]), demission: X.poste.refusDemission(m) },
    parcours: [...(c.parcours ?? [])].reverse(),
  };
}
/** Joueurs que l'on peut appeler, triés par niveau, avec la raison d'un refus. */
export function vivier(s) {
  const m = s.monde,
    code = m.sel.poste.nation,
    r = X.poste.prochainRassemblement(m);
  return X.vivierDe(m, code)
    .sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1))
    .slice(0, 90)
    .map((j) => {
      const caps = X.convocations.capesDe(m, j.id);
      return {
        j: joueur(s, j.id),
        ...{ selections: caps[0], buts: caps[1], refus: X.convocations.indisponible(m, j, code, r?.comp ?? null) },
      };
    });
}
/** Dates FIFA encore libres pour un amical, à quinze jours au moins. */
export function creneauxLibres(s) {
  const m = s.monde,
    n = m.sel.poste.nation,
    an = +m.date.slice(0, 4),
    agenda = [...(m.sel.agenda.get(n) ?? [])];
  return [...X.reglages.fenetresDe(an), ...X.reglages.fenetresDe(an + 1)]
    .filter((f) => joursEntre(m.date, f.debut) >= 15)
    .flatMap((f) => f.creneaux.slice(0, 2))
    .filter((c) => !agenda.some((d) => Math.abs(joursEntre(d, c.date)) < 3))
    .filter((c) => c.date < ajouterJours(m.date, 300))
    .map((c) => ({ ...c, demande: m.sel.propositions.find((p) => p.creneau === c.id) ?? null }));
}

/* ---------- Emplois ---------- */
const ETAPES = {
  etude: 'À l’étude',
  entretien: 'Entretien',
  offre: 'Offre',
  signe: 'Signé',
  refus: 'Refusé',
  retire: 'Retiré',
};
export function emplois(s) {
  const m = s.monde,
    S = m.sel;
  if (!S) return null;
  return {
    libres: Object.entries(S.coachs)
      .filter(([, c]) => c.interim)
      .map(([code, c]) => {
        const refus = X.poste.refusPostuler(m, code);
        return {
          ...{ code, rang: S.rangs[code], motif: c.interim.motif, jusque: c.interim.jusque, refus },
          diplome: X.poste.diplomeRequis(S.rangs[code]),
          salaire: euros(X.poste.salaireDe(S.rangs[code])),
          chances: refus && !/déjà ouvert/.test(refus) ? null : X.poste.motChances(X.poste.evaluer(m, code).note),
        };
      })
      .sort((a, b) => a.rang - b.rang),
    dossiers: [...(S.propositionsPoste ?? [])].reverse().map((d) => ({
      ...d,
      nomEtape: ETAPES[d.etape],
      offre: d.offre && { ...d.offre, salaire: euros(d.offre.salaire) },
    })),
    parcours: [...(S.parcours ?? [])].reverse(),
    questions: X.poste.QUESTIONS,
  };
}
