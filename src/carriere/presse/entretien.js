/**
 * Le déroulé d'un entretien : invitation, questions qui s'enchaînent, réponses au choix, relances, fin, refus, délégation.
 * Tout est calculé sur place, sans service extérieur, et vient de la graine : le même monde donne le même entretien. La
 * sauvegarde ne garde que des identifiants de modèles et les valeurs des faits. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../../donnees/services/calculAge.js';
import { generateur } from '../../donnees/services/hasard.js';
import { nomDe } from '../banc.js';
import { equipe, qualite } from '../personnel.js';
import { LIBELLES } from '../recompenses/ballonOr.js';
import * as vie from '../vie.js';
import { appliquer, mesurer, retenir, verifierPromesses } from './consequences.js';
import { jourEnClair, relever } from './faits.js';
import { JOURNALISTES, PROFILS_PRESSE, affinite } from './journalistes.js';
import { RELANCES, SUJETS } from './questions.js';
import { RELANCES_SUITE, SUITE } from './questionsSuite.js';
import { changer, oublier } from './relations.js';
import { REGISTRES } from './reponses.js';
import { composer, formes, lire } from './texte.js';

/* ---------- Bibliothèque ---------- */
const QUESTIONS = new Map(),
  PAR_SUJET = new Map(),
  PAR_TON = new Map(),
  REPONSES = new Map(),
  PAR_REGISTRE = new Map();
for (const [sujet, x] of Object.entries(SUJETS)) {
  const l = lire(x.texte + (SUITE[sujet] ?? ''), ' > ').map((q) => ({ ...q, sujet, theme: x.theme, signe: x.signe }));
  PAR_SUJET.set(sujet, l);
  l.forEach((q) => QUESTIONS.set(q.id, q));
}
for (const [ton, t] of Object.entries(RELANCES)) {
  const l = lire(t + (RELANCES_SUITE[ton] ?? ''), ' > ').map((q) => ({
    ...q,
    sujet: 'relance',
    theme: 'relance',
    signe: 0,
  }));
  PAR_TON.set(ton, l);
  l.forEach((q) => QUESTIONS.set(q.id, q));
}
for (const [registre, t] of Object.entries(REGISTRES)) {
  const l = lire(t, ' : ').map(({ cle, ...r }) => ({ ...r, ton: cle, registre }));
  PAR_REGISTRE.set(registre, l);
  l.forEach((r) => REPONSES.set(r.id, r));
}
/** Taille de la bibliothèque, pour les contrôles et la documentation. */
export function compter() {
  const q = [...QUESTIONS.values()],
    accroches = Object.values(PROFILS_PRESSE).reduce((s, p) => s + p.accroches.length + 1, 0),
    formulations = q.reduce((s, x) => s + formes(x.texte), 0);
  return {
    sujets: Object.keys(SUJETS).length,
    questions: q.length,
    formulations,
    /* avec les entrées en matière propres à chaque journaliste */
    combinaisons: formulations * accroches,
    registres: PAR_REGISTRE.size,
    reponses: REPONSES.size,
  };
}
export const bibliotheque = { QUESTIONS, PAR_SUJET, PAR_TON, REPONSES, PAR_REGISTRE };

/* ---------- Écrire les faits ---------- */
/** Valeurs d'un fait (identifiants) → mots. */
function mots(m, v) {
  const club = (id) => m.clubs.get(id)?.nom ?? 'ce club',
    r = { club: club(m.moi) };
  for (const [k, x] of Object.entries(v))
    r[k] =
      k === 'j'
        ? (m.joueurs.get(x)?.nom ?? 'ce joueur')
        : ['adv', 'autre', 'prochain'].includes(k)
          ? club(x)
          : k === 'coach'
            ? (nomDe(m, x) ?? 'leur entraîneur')
            : k === 'montant'
              ? vie.euros(x)
              : k === 'comp'
                ? (m.epreuves[x]?.nom ?? m.base.championnats.get(x)?.nomCourt ?? 'cette compétition')
                : k === 'quand'
                  ? jourEnClair(x)
                  : k === 'prix'
                    ? `le ${LIBELLES.prix}`
                    : x;
  if (v.qui) r.coach = v.qui;
  return r;
}
/** Une question n'est posée, et une réponse proposée, que si tous ses faits sont connus. */
const FOURNIS = new Set(['club']);
export const connue = (x, v) =>
  x.trous.every((k) => FOURNIS.has(k) || v[k] !== undefined || (k === 'coach' && v.qui !== undefined));

/** Une question écrite avec des faits, pour les contrôles. */
export const ecrire = (m, q, v, R) => composer(q.texte, mots(m, v), R);

/* ---------- Choisir ---------- */
/* une question ne revient pas avant six conférences ; elles comptent dix questions au plus */
const INTERDITES = 60,
  RECENTES = 110,
  DITES = 70;
const hasard = (m, e, ...cle) => generateur(m.graine, e.id, e.etapes.length, ...cle);
/** Meilleur élément d'une liste notée ; la note 0 l'écarte. */
const meilleur = (l, noter) => l.reduce((a, x) => ((x = [noter(x), x]), x[0] > a[0] ? x : a), [0, null])[1];

/** Une réponse oriente la suite : ce que la salle a retenu pèse sur le choix du sujet suivant. */
const ORIENTE = {
  ambition: { competition: 2.6, club: 1.8 },
  critique: { joueur: 2.6, club: 1.8 },
  pique: { emotion: 2.2, confreres: 2.4 },
  soutien: { joueur: 2, formation: 1.6 },
  assume: { resultat: 2, tactique: 1.6 },
  prudence: { mercato: 2.2 },
  evasif: { club: 2, mercato: 2 },
  analyse: { tactique: 2.6, terrain: 1.8 },
  ferme: { club: 1.8, joueur: 1.5 },
  emotion: { emotion: 2.2, memoire: 1.8 },
  humour: { emotion: 1.6, formation: 1.6 },
  merci: { formation: 1.6, club: 1.4 },
};
function questionSuivante(m, e) {
  const n = e.etapes.length,
    R = hasard(m, e, `question|${e.etapes.at(-1)?.t ?? ''}`),
    profil = PROFILS_PRESSE[JOURNALISTES[e.qui].profil],
    posees = new Set(e.etapes.map((x) => x.q)),
    recentes = m.presse.recents,
    fraicheur = (id) => {
      const i = recentes.lastIndexOf(id);
      const age = recentes.length - i;
      return i < 0 ? 1 : age <= INTERDITES ? 1e-6 : 0.02 + (0.4 * age) / RECENTES;
    },
    der = e.etapes.at(-1);
  if (n >= e.prevu - 1) {
    const q = meilleur(PAR_SUJET.get('cloture'), (x) => fraicheur(x.id) * (0.8 + R() * 0.4));
    return { q, v: {}, s: 'cloture' };
  }
  /* la réponse précédente peut appeler une relance, jamais deux de suite sauf réponse évasive */
  if (der?.t) {
    const deja = der.s === 'relance',
      chance = der.t === 'evasif' ? profil.insiste + 0.25 : deja ? 0 : profil.insiste;
    if (R() < chance) {
      const q = meilleur(PAR_TON.get(der.t) ?? [], (x) =>
        posees.has(x.id) || !connue(x, der.v) ? 0 : fraicheur(x.id) * (0.7 + R() * 0.6),
      );
      if (q) return { q, v: der.v, s: 'relance' };
    }
  }
  const vus = (test) => e.etapes.filter(test).length,
    l = [];
  for (const f of e.faits)
    for (const q of PAR_SUJET.get(f.s) ?? []) if (!posees.has(q.id) && connue(q, f.v)) l.push({ q, f });
  const choix = meilleur(l, ({ q, f }) => {
    const meme = vus((x) => x.s === f.s),
      personne = f.v.j ? vus((x) => x.v.j === f.v.j) : 0,
      theme = vus((x) => QUESTIONS.get(x.q)?.theme === q.theme);
    /* on ouvre sur le fait principal */
    if (!n && f.s !== e.sujet) return 0;
    return (
      (f.p + 1) *
      affinite(JOURNALISTES[e.qui].profil, q.theme) *
      (ORIENTE[der?.t]?.[q.theme] ?? 1) *
      fraicheur(q.id) *
      /* un joueur est nommé la première fois que l'on parle de lui */
      (f.v.j && !personne && !q.trous.includes('j') ? 0.01 : 1) *
      0.42 ** meme *
      0.7 ** personne *
      0.82 ** theme *
      (0.7 + R() * 0.6)
    );
  });
  return choix ? { q: choix.q, v: choix.f.v, s: choix.f.s } : null;
}
/** Quatre ou cinq réponses de tons tous différents, en laissant de côté ce que le manager a dit récemment. */
function proposer(m, e, q, v) {
  const R = hasard(m, e, 'reponses'),
    dites = m.presse.dites ?? [],
    offertes = new Set(e.etapes.flatMap((x) => x.o)),
    l = (PAR_REGISTRE.get(q.cle) ?? [])
      .filter((r) => connue(r, v))
      .map((r) => [R() * (offertes.has(r.id) ? 0.2 : 1) * (dites.includes(r.id) ? 0.35 : 1), r])
      .sort((a, b) => b[0] - a[0])
      .map((x) => x[1]),
    vise = R() < 0.55 ? 5 : 4,
    r = [];
  for (const x of l) if (r.length < vise && r.every((y) => y.ton !== x.ton)) r.push(x);
  return r.map((x) => x.id);
}
/** Pose la question suivante, ou termine. */
function avancer(m, e) {
  const s = e.etapes.length < e.prevu ? questionSuivante(m, e) : null;
  if (!s) return finir(m, e, 'fini');
  e.etapes.push({ q: s.q.id, s: s.s, v: s.v, o: proposer(m, e, s.q, s.v), r: null });
  const p = m.presse;
  p.recents.push(s.q.id);
  if (p.recents.length > RECENTES) p.recents.splice(0, p.recents.length - RECENTES);
}

/* ---------- Inviter ---------- */
const GARDES = 14,
  FILE = 2;
const ouvert = (e) => ['invite', 'cours'].includes(e.statut);
export const enCours = (m) => m.presse.entretiens.find(ouvert) ?? null;
const OBJETS = {
  avant: 'Conférence avant',
  apres: 'Conférence après',
  point: 'Point presse',
  groupe: 'Présentation des recrues',
};
const ANGLES = 5;
const angles = (faits) =>
  new Set(faits.flatMap((f) => (PAR_SUJET.get(f.s) ?? []).filter((q) => connue(q, f.v)).map((q) => q.id))).size;
export function inviter(m, { genre, x = null, faits = relever(m, { genre, x }) }) {
  if (!m.moi || !faits.length) return null;
  /* une invitation ne périme jamais ; les suivantes attendent leur tour, sans s'empiler */
  if (m.presse.entretiens.filter(ouvert).length >= FILE) return null;
  /* pas d'invitation sans cinq questions différentes à poser */
  if (angles(faits) < ANGLES) return null;
  const id = `I${++m.compteur}`,
    un = faits[0],
    theme = SUJETS[un.s].theme,
    R = generateur(m.graine, id, 'journaliste'),
    recents = m.presse.entretiens.slice(-3).map((e) => e.qui),
    qui = meilleur(JOURNALISTES, (j) => affinite(j.profil, theme) * (recents.includes(j.i) ? 0.3 : 1) * (0.5 + R())).i,
    e = {
      ...{ id, date: m.date, genre, x: x?.id ?? null, sujet: un.s, qui, statut: 'invite' },
      prevu: Math.max(5, Math.min(10, 5 + Math.floor(R() * 3) + (un.p >= 9 ? 1 : 0) + (un.p >= 12 ? 1 : 0))),
      /* les faits sont figés : les questions parlent du jour de l'invitation */
      faits: faits.slice(0, 26).map((f) => ({ ...f, p: Math.round(f.p * 10) / 10 })),
      ...{ etapes: [], cumul: {}, bilan: null },
    };
  m.presse.entretiens.push(e);
  while (m.presse.entretiens.length > GARDES) {
    const i = m.presse.entretiens.findIndex((x) => !ouvert(x));
    if (i < 0) break;
    m.presse.entretiens.splice(i, 1);
  }
  m.presse.dernier = m.date;
  const j = JOURNALISTES[qui],
    adv = x && m.clubs.get(x.dom === m.moi ? x.ext : x.dom).nom;
  vie.poster(m, {
    ...{ type: 'match', de: 'Service de presse', lien: `presse/${id}` },
    objet: adv
      ? `${OBJETS[genre]} ${m.clubs.get(x.dom).nom} – ${m.clubs.get(x.ext).nom}`
      : (OBJETS[genre] ?? OBJETS.point),
    corps: [
      `${j.nom} (${media(m, j)}) souhaite vous interroger. Comptez ${e.prevu} questions environ.`,
      'Vous pouvez participer, envoyer votre adjoint ou refuser. Le calendrier attend votre choix.',
    ],
  });
  return e;
}
const media = (m, j) => j.media.replace('{ville}', m.clubs.get(m.moi)?.fiche?.identite?.ville ?? 'la région');
function clore(e, statut) {
  e.statut = statut;
  delete e.faits;
  for (const x of e.etapes) delete x.o;
}
/** Recrues arrivées ces deux derniers jours : une seule présentation pour toutes, jamais la veille d'un match. */
const PRESENTES = ['icone', 'pilier', 'titulaire', 'rotation'];
export function presenter(m, installes) {
  const p = m.presse;
  if (!m.moi) return void (p.accueil = []);
  p.accueil = [
    ...(p.accueil ?? []).filter((x) => m.joueurs.get(x.id)?.clubId === m.moi && joursEntre(x.date, m.date) <= 6),
    /* une doublure n'a pas besoin de conférence */
    ...installes
      .filter((j) => PRESENTES.includes(j.contrat?.statut) && !j.jeuneDuClub)
      .map((j) => ({ id: j.id, date: m.date })),
  ];
  if (!p.accueil.length || m.matchDuJour) return;
  const l = p.accueil.map((x) => m.joueurs.get(x.id));
  /* on attend un jour de plus tant qu'une autre recrue est en route */
  if (joursEntre(p.accueil[0].date, m.date) < 2 && m.effectif(m.moi).some((j) => j.transit)) return;
  const faits = [];
  l.sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1)).forEach((j, i) => {
    const pret = j.pret && j.proprietaireId;
    faits.push(
      pret
        ? { s: 'presentationPret', p: 12 - i, v: { j: j.id, autre: pret } }
        : { s: 'presentation', p: 12 - i, v: { j: j.id } },
    );
    if (pret && j.pret.option && !j.pret.obligation) faits.push({ s: 'optionPret', p: 8, v: { j: j.id } });
  });
  if (l.length > 1) faits.push({ s: 'presentationGroupe', p: 10, v: { n: l.length } });
  if (inviter(m, { genre: 'groupe', faits: [...faits, ...relever(m)].slice(0, 26) })) p.accueil = [];
}
/** Après un match : une grande affiche attire toujours la presse, un match ordinaire seulement parfois. */
export function apresMatch(m, x) {
  if (!m.moi) return;
  const faits = relever(m, { genre: 'apres', x }),
    p = faits[0]?.p ?? 0,
    ecart = m.presse.dernier ? joursEntre(m.presse.dernier, m.date) : 99,
    R = generateur(m.graine, x.id, 'presse');
  /* le joueur est revenu : sa blessure n'est plus une actualité */
  for (const f of faits) if (f.s === 'retourBlessure') delete m.presse.blesses[f.v.j];
  if (ecart < 4 && p < 11) return;
  if (p >= 9 || R() < (p >= 8 ? 0.5 : p >= 7 ? 0.35 : 0.15)) inviter(m, { genre: 'apres', x, faits });
}
/** Chaque jour : invitation d'avant-match pour les grandes affiches, ou point presse quand l'actualité le justifie. */
export function jour(m) {
  const p = m.presse;
  if (!m.moi) return;
  if (m.date.endsWith('-01')) {
    oublier(m);
    verifierPromesses(m);
  }
  for (const j of m.effectif(m.moi)) if (j.blessure && !p.blesses[j.id]) p.blesses[j.id] = j.blessure.debut;
  const dans2 = ajouterJours(m.date, 2),
    x = (m.saison.parDate.get(dans2) ?? []).find((y) => !y.score && (y.dom === m.moi || y.ext === m.moi)),
    ecart = p.dernier ? joursEntre(p.dernier, m.date) : 99;
  if (x) {
    const faits = relever(m, { genre: 'avant', x });
    if (faits[0].p >= 10 && ecart >= 1 && !m.matchDuJour) return void inviter(m, { genre: 'avant', x, faits });
  }
  /* les points presse demandent un relevé complet : deux fois par semaine suffisent */
  if (ecart < 5 || !['1', '4'].includes(String(new Date(`${m.date}T00:00:00Z`).getUTCDay()))) return;
  const vus = new Set(p.entretiens.filter((e) => joursEntre(e.date, m.date) < 30).map((e) => e.sujet)),
    faits = relever(m).filter((f) => !vus.has(f.s));
  if (faits[0]?.p >= 8) inviter(m, { genre: 'point', faits });
}

/* ---------- Les choix du manager ---------- */
export const trouver = (m, id) => m.presse.entretiens.find((e) => e.id === id) ?? null;
const ADJOINT = (m) => (equipe(m)?.membres ?? []).find((p) => p.metier === 'adjoint') ?? null;
/** `x` : { id, choix, reponse?, etape? }. Rend une raison, ou null. */
export function refus(m, { id, choix, reponse, etape } = {}) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  if (choix === 'convoquer') {
    if (enCours(m)) return 'Un entretien vous attend déjà.';
    const n = m.presse.dernier ? 7 - joursEntre(m.presse.dernier, m.date) : 0;
    return n > 0 ? `La presse vient de vous entendre. Revenez dans ${n} jour${n > 1 ? 's' : ''}.` : null;
  }
  const e = trouver(m, id);
  if (!e || !ouvert(e)) return 'Cet entretien est terminé.';
  if (choix === 'participer') return e.statut === 'invite' ? null : 'L’entretien a déjà commencé.';
  if (choix === 'refuser') return e.statut === 'invite' ? null : 'L’entretien a déjà commencé.';
  if (choix === 'deleguer') {
    if (e.statut !== 'invite') return 'L’entretien a déjà commencé.';
    return ADJOINT(m) ? null : 'Vous n’avez pas d’entraîneur adjoint.';
  }
  if (e.statut !== 'cours') return 'L’entretien n’a pas commencé.';
  if (choix === 'quitter') return null;
  /* une réponse déjà donnée ne compte pas deux fois */
  if (etape !== e.etapes.length - 1) return 'Cette question a déjà reçu une réponse.';
  if (choix === 'eluder') return null;
  return choix === 'repondre' && e.etapes.at(-1).o.includes(reponse) ? null : 'Cette réponse n’existe pas.';
}
export function decider(m, x) {
  const non = refus(m, x);
  if (non) throw new Error(non);
  if (x.choix === 'convoquer') return inviter(m, { genre: 'point' })?.id ?? null;
  const e = trouver(m, x.id);
  if (x.choix === 'participer') {
    e.statut = 'cours';
    avancer(m, e);
  } else if (x.choix === 'refuser') {
    /* éviter une conférence reste un droit : l'effet est très léger */
    changer(m, 'medias', SUJETS[e.sujet].theme === 'competition' ? -1.5 : -1);
    clore(e, 'refuse');
  } else if (x.choix === 'deleguer') {
    const a = ADJOINT(m);
    changer(m, 'medias', qualite(a) > 65 ? 0.4 : -0.4);
    clore(e, 'delegue');
    publierDelegue(m, e, a);
  } else if (x.choix === 'quitter') {
    changer(m, 'medias', -2);
    changer(m, 'image', -1);
    e.etapes.at(-1).r === null && e.etapes.pop();
    finir(m, e, 'quitte');
  } else {
    const der = e.etapes.at(-1),
      q = QUESTIONS.get(der.q),
      r = x.choix === 'eluder' ? null : REPONSES.get(x.reponse),
      ton = r?.ton ?? 'evasif';
    der.r = r?.id ?? 'eluder';
    der.t = ton;
    if (r) {
      m.presse.dites = [...(m.presse.dites ?? []), r.id].slice(-DITES);
      retenir(m, { ton, registre: q.cle, sujet: der.s, v: der.v });
    }
    der.e = appliquer(
      ...[m, mesurer({ ton, registre: q.cle, signe: q.signe, profil: JOURNALISTES[e.qui].profil })],
      ...[e.cumul, der.v.j ?? null],
    );
    der.e = reaction(der.e, ton, der.v);
    avancer(m, e);
  }
  return e.id;
}
/** Une seule réaction visible par réponse, la plus marquée. Clé et joueur éventuel, jamais de nombre. */
function reaction(e, ton, v) {
  if (v.j && Math.abs(e.joueur) >= 1) return e.joueur > 0 ? 'joueur+' : 'joueur-';
  if (e.direction <= -0.7) return 'direction-';
  if (Math.abs(e.supporters) >= 0.9) return e.supporters > 0 ? 'supporters+' : 'supporters-';
  if (e.groupe <= -0.5) return 'groupe-';
  if (ton === 'pique') return 'pique';
  if (e.medias <= -0.6) return 'medias-';
  return e.medias >= 0.7 ? 'medias+' : 'neutre';
}
const REACTIONS = {
  'joueur+': '{j} se sentira soutenu.',
  'joueur-': '{j} n’appréciera sans doute pas.',
  'direction-': 'La direction prend note de ces propos.',
  'supporters+': 'Les supporters aimeront ces mots.',
  'supporters-': 'Les supporters risquent de mal le prendre.',
  'groupe-': 'Le vestiaire pourrait en reparler.',
  pique: 'La petite phrase va circuler.',
  'medias-': 'La salle reste sur sa faim.',
  'medias+': 'Les stylos courent sur les carnets.',
  neutre: 'La salle écoute, puis passe à la suite.',
};

/* ---------- Fin et publication ---------- */
const POIDS_CITATION = { critique: 6, pique: 6, ambition: 5, emotion: 4, assume: 4, humour: 3, soutien: 3, ferme: 2 };
const TITRES = {
  critique: ['{manager} hausse le ton', '{manager} ne cache pas son mécontentement'],
  pique: ['La petite phrase de {manager}', '{manager} pique et sourit'],
  ambition: ['{manager} affiche ses ambitions', '{manager} voit loin'],
  emotion: ['{manager} se livre', '{manager}, le cœur sur la table'],
  assume: ['{manager} assume', '{manager} prend ses responsabilités'],
  humour: ['{manager} détend l’atmosphère', '{manager} joue la carte de l’humour'],
  soutien: ['{manager} défend les siens', '{manager} fait bloc avec ses joueurs'],
  ferme: ['{manager} reste ferme', '{manager} ne bouge pas d’un pouce'],
};
function finir(m, e, statut) {
  const dites = e.etapes.filter((x) => x.r && x.r !== 'eluder'),
    c = e.cumul,
    fort = meilleur(dites, (x) => POIDS_CITATION[x.t] ?? 1);
  e.bilan = ['medias', 'supporters', 'direction', 'groupe'].flatMap((k) =>
    Math.abs(c[k] ?? 0) >= 1 ? [`${k}${c[k] > 0 ? '+' : '-'}`] : [],
  );
  delete e.cumul;
  clore(e, statut);
  if (!fort) return;
  const citation = texteReponse(m, e, e.etapes.indexOf(fort)),
    R = generateur(m.graine, e.id, 'titre'),
    l = TITRES[fort.t] ?? ['{manager} face à la presse', '{manager} répond aux questions'],
    j = JOURNALISTES[e.qui];
  vie.publier(m, {
    ...{ categorie: 'Conférence', clubs: [m.moi], joueurs: fort.v.j ? [fort.v.j] : [] },
    titre: l[Math.floor(R() * l.length)].replace('{manager}', m.manager),
    resume: `« ${citation} »`,
    corps: [
      `Face à ${j.nom} (${media(m, j)}), le manager de [[c:${m.moi}]] a répondu à ${dites.length} question${dites.length > 1 ? 's' : ''}.`,
      `« ${citation} »`,
      ...(statut === 'quitte' ? ['Il a quitté la salle avant la fin.'] : []),
    ],
  });
}
const publierDelegue = (m, e, a) =>
  vie.publier(m, {
    ...{ categorie: 'Conférence', clubs: [m.moi], joueurs: [] },
    titre: `${a.nom} remplace ${m.manager} devant la presse`,
    resume: 'L’entraîneur adjoint a répondu aux questions.',
    corps: [`${a.nom}, entraîneur adjoint de [[c:${m.moi}]], s’est présenté à la place du manager.`],
  });

/* ---------- Lecture ---------- */
const texteReponse = (m, e, i) => {
  const x = e.etapes[i],
    r = REPONSES.get(x.r);
  return r ? composer(r.texte, mots(m, x.v), generateur(m.graine, e.id, i, r.id)) : 'Je préfère ne pas répondre.';
};
function texteQuestion(m, e, i) {
  const x = e.etapes[i],
    q = QUESTIONS.get(x.q);
  if (!q) return 'Question retirée de la bibliothèque.';
  const R = generateur(m.graine, e.id, i, q.id),
    p = PROFILS_PRESSE[JOURNALISTES[e.qui].profil],
    /* une entrée en matière une fois sur trois, jamais avant une relance ni pour conclure */
    entree =
      !['relance', 'cloture'].includes(x.s) && R() < 0.36
        ? p.accroches[(Number(e.id.slice(1)) + i) % p.accroches.length]
        : null,
    v = mots(m, x.v);
  let t = composer(q.texte, v, R);
  /* « il » ne suffit pas quand le joueur n'a pas encore été nommé */
  if (q.trous.includes('j')) for (let k = 0; k < 8 && !t.includes(v.j); k++) t = composer(q.texte, v, R);
  return entree ? `${entree} ${t}` : t;
}
/** Pourquoi la presse se déplace, en une phrase. */
function motifDe(m, e) {
  if (e.genre === 'avant') return 'Les journalistes veulent vous entendre avant le coup d’envoi.';
  if (e.genre === 'apres') return 'Les journalistes attendent votre lecture de la rencontre.';
  if (e.genre === 'groupe') return 'Le club présente ses nouveaux joueurs.';
  const THEMES = {
    marche: 'Le marché des transferts alimente les conversations.',
    joueur: 'La situation d’un joueur intéresse la presse.',
    direction: 'Votre avenir et celui du club sont au cœur des questions.',
    competition: 'Le classement appelle des questions.',
  };
  return THEMES[SUJETS[e.sujet]?.theme] ?? 'L’actualité du club intéresse la presse.';
}
/** Tout ce qu'un écran peut montrer d'un entretien. */
export function vue(m, id) {
  const e = trouver(m, id);
  if (!e) return null;
  const j = JOURNALISTES[e.qui],
    x = e.x && m.matchDe(e.x),
    der = e.etapes.at(-1),
    actif = e.statut === 'cours' && der?.r === null;
  return {
    ...{ id, date: e.date, genre: e.genre, statut: e.statut, prevu: e.prevu, sujet: e.sujet },
    titre: { avant: 'Conférence d’avant-match', apres: 'Conférence d’après-match' }[e.genre] ?? OBJETS.point,
    matchId: x?.id ?? null,
    motif: motifDe(m, e),
    journaliste: { nom: j.nom, media: media(m, j), profil: PROFILS_PRESSE[j.profil].nom },
    adjoint: ADJOINT(m)?.nom ?? null,
    passe: e.etapes
      .map((y, i) => [y, i])
      .filter(([y]) => y.r)
      .map(([y, i]) => ({
        question: texteQuestion(m, e, i),
        reponse: texteReponse(m, e, i),
        reaction: composer(REACTIONS[y.e] ?? REACTIONS.neutre, mots(m, y.v)),
      })),
    question: actif
      ? {
          ...{ etape: e.etapes.length - 1, texte: texteQuestion(m, e, e.etapes.length - 1) },
          options: der.o.map((o) => ({
            id: o,
            texte: composer(REPONSES.get(o).texte, mots(m, der.v), generateur(m.graine, e.id, e.etapes.length - 1, o)),
          })),
        }
      : null,
    bilan: e.bilan ?? null,
  };
}
export const historique = (m) =>
  [...m.presse.entretiens].reverse().map((e) => ({
    ...{ id: e.id, date: e.date, genre: e.genre, statut: e.statut, reponses: e.etapes.filter((x) => x.r).length },
    ...{ journaliste: JOURNALISTES[e.qui].nom, matchId: e.x },
  }));
