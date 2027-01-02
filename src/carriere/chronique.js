/**
 * La mémoire du monde : trajectoires des clubs, rivalités nées des faits et grands événements. Tout vient de résultats
 * enregistrés ; rien n'ajoute un point, un joueur ou de l'argent. Les textes se recomposent depuis les faits, la
 * sauvegarde reste petite. Aucun accès à la page ni au réseau.
 */
import * as vie from './vie.js';

export const LIMITES = { faits: 900, saisons: 4, transfert: 4_000_000_000 };
export const PHASES = {
  titre: 'Candidat au titre',
  montee: 'Montée en puissance',
  stable: 'Saison de continuité',
  transition: 'Transition',
  crise: 'Crise sportive',
  reconstruction: 'Reconstruction',
  redressement: 'Redressement',
};
/** Une carrière d'avant la chronique part d'une page blanche : le passé n'est pas inventé. */
export function neuve(etat) {
  const c = { faits: [], rivalites: {}, clubs: {}, ...structuredClone(etat ?? {}) };
  /* rivalités déjà nées sous l'ancien seuil : elles restent acquises */
  for (const r of Object.values(c.rivalites)) if (!r.ans && r.s >= 12) r.nee = true;
  return c;
}

const saison = (a) => `${a}-${a + 1}`;
const paire = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const nom = (m, id) => m.clubs.get(id)?.nom ?? 'Club inconnu';

/** Un fait ne s'écrit qu'une fois : sa clé le désigne. */
export function noter(m, fait) {
  const c = m.chronique;
  /* un monde partiel (outil, test isolé) n'a pas de mémoire : rien à écrire */
  if (!c || c.faits.some((x) => x.cle === fait.cle)) return false;
  c.faits.push({ date: m.date, annee: m.annee, clubs: [], joueurs: [], poids: 2, ...fait });
  if (c.faits.length > LIMITES.faits) {
    /* les plus anciens faits mineurs partent d'abord : les titres restent */
    const i = c.faits.findIndex((x) => x.poids < 3);
    c.faits.splice(i < 0 ? 0 : i, 1);
  }
  return true;
}

/* ---------- Rivalités ---------- */
/** Une rivalité se construit : beaucoup de points, et des affrontements étalés sur plusieurs saisons. */
export const SEUIL_RIVAL = 22;
export const SAISONS_RIVAL = 4;
const MAX_RIVAL = 40,
  POINTS = { finale: 5, demie: 3, quart: 1, titre: 4, transfert: 2 };
const saisonDu = (date) => +date.slice(0, 4) - (date.slice(5) < '07-01' ? 1 : 0);
/** Saisons différentes où les deux clubs se sont vraiment affrontés. */
const duree = (r) => r.ans?.length ?? new Set((r.faits ?? []).map((f) => saisonDu(f.date))).size;
/** Une fois née, elle dure tant que les affrontements l'entretiennent. */
const APAISEE = 12;
export const nee = (r) => Boolean(r) && (r.nee ? r.s >= APAISEE : r.s >= SEUIL_RIVAL && duree(r) >= SAISONS_RIVAL);
export function attiser(m, a, b, genre, cle) {
  if (!a || !b || a === b) return;
  const k = paire(a, b),
    r = (m.chronique.rivalites[k] ??= { s: 0, faits: [] });
  if (r.faits.some((f) => f.cle === cle)) return;
  const avant = nee(r);
  r.ans = [...new Set([...(r.ans ?? (r.faits ?? []).map((f) => saisonDu(f.date))), m.annee])].slice(-12);
  r.s = Math.min(MAX_RIVAL, r.s + POINTS[genre]);
  r.vu = m.annee;
  r.faits = [...r.faits, { cle, genre, date: m.date }].slice(-8);
  if (!avant && nee(r)) {
    r.nee = true;
    noter(m, { cle: `rivalite-${k}-${m.annee}`, genre: 'rivalite', clubs: [a, b], poids: 3 });
  }
}
export const intensite = (m, a, b) => m.chronique.rivalites[paire(a, b)]?.s ?? 0;
/** Rivalité de départ ou rivalité née en carrière. */
export const estRival = (m, a, b) =>
  Boolean(m.clubs.get(a)?.rivaux?.includes(b) || m.clubs.get(b)?.rivaux?.includes(a)) ||
  nee(m.chronique.rivalites[paire(a, b)]);

/** Seules les confrontations à élimination comptent : un match ordinaire n'échauffe rien. */
export function apresMatch(m, x) {
  if (!x.score || !m.epreuves[x.comp] || m.epreuves[x.comp].type === 'barrage' || x.manche === 1) return;
  const tour = x.tour ?? '',
    genre = tour === 'Finale' ? 'finale' : /^Demi/.test(tour) ? 'demie' : /^Quart/.test(tour) ? 'quart' : null;
  if (genre) attiser(m, x.dom, x.ext, genre, `match-${x.id}-${m.annee}`);
}

/* ---------- Trajectoires des clubs ---------- */
/** `ecarts` : places gagnées (positif) ou perdues par rapport à l'effectif, de la plus ancienne à la dernière. */
export function phaseDe({ ecarts, rang, taille, avant }) {
  const recents = ecarts.slice(-2),
    seuil = Math.max(2, Math.round(taille * 0.2)),
    mauvais = recents.filter((e) => e <= -seuil).length,
    bons = recents.filter((e) => e >= seuil).length,
    dernier = ecarts.at(-1) ?? 0;
  if (['crise', 'reconstruction'].includes(avant) && dernier >= seuil) return 'redressement';
  /* une seule saison ratée ne change pas une philosophie */
  if (mauvais === 2) return avant === 'crise' ? 'reconstruction' : 'crise';
  if (rang <= 2) return 'titre';
  if (bons === 2) return 'montee';
  if (mauvais === 1 && dernier <= -seuil) return 'transition';
  if (avant === 'reconstruction' && dernier < seuil) return 'reconstruction';
  return 'stable';
}
export const phase = (m, id) => m.chronique.clubs[id]?.phase ?? null;

/* ---------- Fin de saison ---------- */
/** À appeler avant tout changement de division ou d'effectif. `finals` : classement par championnat. */
export function finDeSaison(m, finals, { montent, descendent }, table) {
  const an = m.annee,
    s = saison(an);
  for (const [ligue, l] of Object.entries(finals)) {
    const niveau = m.base.championnats.get(ligue).niveau,
      attendu = [...l].sort(
        (a, b) =>
          (m.clubs.get(b).niveauDepart ?? m.clubs.get(b).niveau) -
          (m.clubs.get(a).niveauDepart ?? m.clubs.get(a).niveau),
      );
    noter(m, { cle: `champion-${ligue}-${an}`, genre: 'champion', ligue, clubs: [l[0]], poids: niveau === 1 ? 4 : 2 });
    l.forEach((id, i) => {
      const c = (m.chronique.clubs[id] ??= { ecarts: [], phase: null, titres: [], ligue });
      /* un changement de division efface les repères de l'ancienne */
      if (c.ligue !== ligue) Object.assign(c, { ecarts: [], phase: null, ligue });
      c.ecarts = [...c.ecarts, attendu.indexOf(id) - i].slice(-LIMITES.saisons);
      if (!i && niveau === 1) c.titres = [...c.titres, an].slice(-12);
      const avant = c.phase;
      c.phase = phaseDe({ ecarts: c.ecarts, rang: i + 1, taille: l.length, avant });
      if (
        niveau === 1 &&
        avant &&
        c.phase !== avant &&
        ['crise', 'reconstruction', 'redressement', 'montee'].includes(c.phase)
      )
        noter(m, { cle: `phase-${id}-${an}`, genre: c.phase, clubs: [id], poids: 2 });
    });
    const t = table(ligue);
    if (niveau === 1 && t[1] && t[0].pts - t[1].pts <= 5) attiser(m, l[0], l[1], 'titre', `course-${ligue}-${an}`);
  }
  for (const [ligue, ids] of Object.entries(montent))
    for (const id of ids)
      if (m.base.championnats.get(ligue).niveau === 1)
        noter(m, { cle: `montee-${id}-${an}`, genre: 'promotion', ligue, clubs: [id] });
  for (const [ligue, ids] of Object.entries(descendent))
    for (const id of ids)
      if (m.base.championnats.get(ligue).niveau === 1)
        noter(m, { cle: `descente-${id}-${an}`, genre: 'relegation', ligue, clubs: [id] });
  for (const e of Object.values(m.epreuves))
    if (e.vainqueur && e.type !== 'barrage')
      noter(m, {
        cle: `coupe-${e.id}-${an}`,
        genre: 'coupe',
        comp: e.id,
        clubs: [e.vainqueur],
        poids: e.type === 'europe' ? 4 : 3,
      });
  for (const t of m.transferts)
    if (t.annee === an && t.montant >= LIMITES.transfert && t.de && t.vers) {
      noter(m, {
        cle: `transfert-${t.id}`,
        genre: 'transfert',
        clubs: [t.vers, t.de],
        joueurs: [t.joueurId],
        montant: t.montant,
      });
      if (estRival(m, t.de, t.vers) || intensite(m, t.de, t.vers)) attiser(m, t.de, t.vers, 'transfert', `t-${t.id}`);
    }
  for (const [id, c] of m.clubs) {
    const suivi = m.chronique.clubs[id];
    if (!suivi) continue;
    if (suivi.coach && suivi.coach !== c.coach.id && c.coach.id[0] !== 'I')
      noter(m, { cle: `coach-${id}-${an}`, genre: 'entraineur', clubs: [id], coach: c.coach.id });
    if (c.coach.id[0] !== 'I') suivi.coach = c.coach.id;
  }
  /* sans nouvel affrontement, une rivalité née en carrière s'apaise ; son histoire reste dans les faits */
  for (const [k, r] of Object.entries(m.chronique.rivalites))
    if (r.vu < an) {
      r.s = Math.floor(r.s * 0.75);
      if (r.s < 1) delete m.chronique.rivalites[k];
    }
  for (const a of recits(m, an))
    vie.publier(m, { categorie: 'Histoire du monde', lien: 'palmares?onglet=histoire', ...a, resume: a.resume ?? s });
}

/* ---------- Récits ---------- */
/** Grands angles de la saison, seulement quand les faits les prouvent. */
export function recits(m, an) {
  const r = [],
    F = m.chronique.faits,
    titres = (id, ligue) => F.filter((f) => f.genre === 'champion' && f.ligue === ligue && f.clubs[0] === id);
  for (const f of F.filter(
    (x) => x.annee === an && x.genre === 'champion' && m.base.championnats.get(x.ligue)?.niveau === 1,
  )) {
    const id = f.clubs[0],
      l = titres(id, f.ligue),
      suite = [0, 1, 2].every((k) => l.some((x) => x.annee === an - k)),
      crise = F.find((x) => ['crise', 'reconstruction'].includes(x.genre) && x.clubs[0] === id && x.annee >= an - 6),
      precedent = l.filter((x) => x.annee < an).at(-1),
      ligue = m.base.championnats.get(f.ligue).nomCourt;
    if (suite && crise)
      r.push({
        clubs: [id],
        titre: `${nom(m, id)}, de la crise au triplé`,
        resume: `${ligue} : trois titres de rang après la saison difficile de ${saison(crise.annee)}.`,
        corps: [
          `[[c:${id}]] a connu une crise en ${saison(crise.annee)}. Le club vient de remporter son troisième titre consécutif.`,
        ],
      });
    else if (suite)
      r.push({
        clubs: [id],
        titre: `${nom(m, id)} installe sa dynastie`,
        resume: `${ligue} : trois titres consécutifs.`,
        corps: [`[[c:${id}]] a remporté les trois derniers championnats (${ligue}).`],
      });
    else if (crise)
      r.push({
        clubs: [id],
        titre: `${nom(m, id)} : le retour au sommet`,
        resume: `${ligue} : champion après la crise de ${saison(crise.annee)}.`,
        corps: [`En ${saison(crise.annee)}, [[c:${id}]] traversait une période difficile. Le voilà champion.`],
      });
    else if (precedent && an - precedent.annee >= 4)
      r.push({
        clubs: [id],
        titre: `${nom(m, id)} met fin à l’attente`,
        resume: `${ligue} : premier titre depuis ${saison(precedent.annee)}.`,
        corps: [`Le dernier titre de [[c:${id}]] dans cette carrière remontait à ${saison(precedent.annee)}.`],
      });
  }
  for (const f of F.filter((x) => x.annee === an && x.genre === 'rivalite'))
    r.push({
      clubs: f.clubs,
      titre: `Une rivalité est née : ${nom(m, f.clubs[0])} – ${nom(m, f.clubs[1])}`,
      resume: 'Finales, éliminations et courses au titre ont fait monter la tension.',
      corps: [
        `[[c:${f.clubs[0]}]] et [[c:${f.clubs[1]}]] se sont croisés trop souvent pour rester de simples adversaires.`,
      ],
    });
  return r.slice(0, 6);
}
/** Une phrase par fait, recomposée à la demande. `joueur(id)` rend son nom. */
export function enClair(m, f, joueur = (id) => m.joueurs.get(id)?.nom ?? 'un joueur') {
  const a = nom(m, f.clubs[0]),
    b = nom(m, f.clubs[1]),
    ligue = m.base.championnats.get(f.ligue)?.nomCourt ?? '',
    comp = m.epreuves[f.comp]?.nom ?? f.comp;
  return (
    {
      champion: `${a} est champion (${ligue}).`,
      coupe: `${a} remporte : ${comp}.`,
      promotion: `${a} monte en ${ligue}.`,
      relegation: `${a} descend de ${ligue}.`,
      transfert: `${joueur(f.joueurs[0])} passe de ${b} à ${a} pour ${vie.euros(f.montant)}.`,
      entraineur: `Nouvel entraîneur pour ${a}.`,
      rivalite: `Une rivalité naît entre ${a} et ${b}.`,
      crise: `${a} entre en crise sportive.`,
      reconstruction: `${a} ouvre un cycle de reconstruction.`,
      redressement: `${a} se redresse.`,
      montee: `${a} monte en puissance.`,
      prix: `${joueur(f.joueurs[0])} reçoit le prix : ${f.prix}.`,
      report: f.nonResolu
        ? `${a} – ${b} : report non résolu (${f.motif}).`
        : `${a} – ${b} : match reporté (${f.motif}).`,
    }[f.genre] ?? ''
  );
}
/** Archives consultables, les plus récentes d'abord. */
export const chercher = (m, { club, joueur, annee } = {}) =>
  m.chronique.faits
    .filter(
      (f) =>
        (!club || f.clubs.includes(club)) && (!joueur || f.joueurs.includes(joueur)) && (!annee || f.annee === +annee),
    )
    .reverse();
