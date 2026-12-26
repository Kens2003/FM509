/**
 * Étape 1 : collecte. Tout passe par le cache : l'étape peut être interrompue et relancée sans rien perdre.
 * Renvoie les faits bruts lus dans les sources, sans identifiant.
 */
import { CHAMPIONNATS, TITRE_SAISON, pageSaison } from './championnats.js';
import {
  deduirePostes,
  lireClassement,
  lireClub,
  lireComplementFrancais,
  lireCompetitionsInternationales,
  lireContrat,
  lireContratFrancais,
  lireIndemnite,
  lirePalmares,
  lirePalmaresEntraineur,
  lirePersonne,
  lirePied,
  lireSaison,
  lireStade,
  lireStatistiques,
} from './lecteurs.js';
import { lireClubsCites, lireEntites, lirePages, lireRedirections, titrePropre } from './wiki.js';
import { enTexte, nettoyer } from './wikitexte.js';

const SAISONS_PASSEES = ['2025–26', '2024–25', '2023–24'];
const ANNEE = 2000 + Number(TITRE_SAISON.slice(-2)) - 1;

const lireResultats = (pages, titre) =>
  [pages.get(titre), pages.get(`Template:${titre} table`)].map((p) => p && lireClassement(p.texte)).find(Boolean) ??
  null;

/** Page d'une personne, si c'est bien une biographie de football. */
function fichePersonne(p) {
  const f = p && lirePersonne(p.texte);
  return f ? { ...f, titre: p.titre, qid: p.qid ?? null, date: p.date, collecte: p.collecte } : null;
}
function ficheJoueur(p, ligne) {
  const f = fichePersonne(p);
  if (!f) return null;
  const t = p.texte,
    intro = enTexte(nettoyer(t).split(/^==/m)[0].slice(-3000)),
    actuel = f.clubs.filter((c) => !c.pret && c.enCours).at(-1) ?? null;
  return {
    ...f,
    poste: deduirePostes({ infobox: f.postes, texte: t, ligne }),
    pied: lirePied(t),
    contrat: lireContrat(t, ANNEE),
    capitaineSelection: /captains? (?:of )?the [^.]{0,60}national team/i.test(intro),
    competitions: lireCompetitionsInternationales(t),
    statistiques: lireStatistiques(t),
    palmares: lirePalmares(t),
    indemnites: f.clubs.map((c) => (c.pret || !c.debut ? null : lireIndemnite(t, c.nom, c.debut))),
    debutActuel: actuel?.debut ?? null,
  };
}
/**
 * options : championnats (identifiants), clubs (titres de pages, pour un import partiel), apres (date : relit ce qui est
 * plus ancien), suivi (fonction de journal).
 */
export async function collecter({ championnats, clubs: filtre, apres = '', suivi = () => {} } = {}) {
  const liste = CHAMPIONNATS.filter((c) => !championnats || championnats.includes(c.id)),
    o = { apres, suivi };
  suivi('Saisons et classements');
  const titres = [TITRE_SAISON, ...SAISONS_PASSEES].flatMap((s) =>
    CHAMPIONNATS.flatMap((c) => [pageSaison(c, s), `Template:${pageSaison(c, s)} table`]),
  );
  /* seules les pages de la saison en cours changent encore */
  const courantes = titres.filter((t) => t.includes(TITRE_SAISON)),
    pagesSaison = new Map([
      ...(await lirePages(
        'en',
        titres.filter((t) => !courantes.includes(t)),
        { suivi },
      )),
      ...(await lirePages('en', courantes, o)),
    ]);
  const saisons = [];
  for (const c of liste) {
    const p = pagesSaison.get(pageSaison(c));
    if (!p) throw new Error(`Page de saison introuvable : ${pageSaison(c)}`);
    const s = lireSaison(p.texte);
    if (filtre) s.clubs = s.clubs.filter((k) => filtre.includes(k.page) || filtre.includes(k.nom));
    saisons.push({
      championnat: c,
      ...s,
      classement: lireResultats(pagesSaison, pageSaison(c)),
      collecte: p.collecte,
      titre: p.titre,
    });
  }
  const passe = SAISONS_PASSEES.flatMap((s) =>
    CHAMPIONNATS.map((c) => ({
      championnat: c.id,
      saison: `20${s.slice(2, 4)}-20${s.slice(-2)}`,
      classement: lireResultats(pagesSaison, pageSaison(c, s)),
    })),
  ).filter((x) => x.classement);

  suivi('Clubs et effectifs');
  const pagesClubs = await lirePages(
    'en',
    saisons.flatMap((s) => s.clubs.map((c) => c.page)),
    o,
  );
  for (const s of saisons)
    for (const c of s.clubs) {
      const p = pagesClubs.get(titrePropre(c.page));
      if (!p) throw new Error(`Page de club introuvable : ${c.page}`);
      Object.assign(c, {
        fiche: lireClub(p.texte),
        titre: p.titre,
        qid: p.qid,
        collecte: p.collecte,
      });
    }
  const clubs = saisons.flatMap((s) => s.clubs);

  suivi('Joueurs, entraîneurs et stades');
  const joueurs = clubs.flatMap((c) => c.fiche.joueurs),
    entraineurs = clubs.flatMap((c) => [...c.entraineurs, ...c.fiche.entraineurs]),
    stades = clubs.map((c) => c.stadePage ?? c.fiche.stadePage);
  const pages = await lirePages(
    'en',
    [...joueurs, ...entraineurs]
      .map((x) => x.page)
      .filter(Boolean)
      .concat(stades.filter(Boolean)),
    o,
  );
  const page = (t) => (t ? (pages.get(titrePropre(t)) ?? null) : null);

  /* joueurs sans article anglais mais avec un lien vers une autre langue : Wikidata les connaît */
  const autres = {};
  for (const j of joueurs) if (!page(j.page) && j.pageAutre) (autres[j.pageAutre[0]] ??= []).push(j.pageAutre[1]);
  const pagesAutres = new Map();
  for (const l of ['fr', 'de', 'es', 'it'])
    if (autres[l]) for (const [t, p] of await lirePages(l, autres[l], o)) pagesAutres.set(`${l}:${t}`, p);

  const fiches = new Map(),
    personnes = new Map();
  for (const j of joueurs) {
    const p = page(j.page);
    if (p && !fiches.has(p.titre)) fiches.set(p.titre, ficheJoueur(p, j.poste));
    j.titre = p && fiches.get(p.titre) ? p.titre : null;
    j.qid = j.titre
      ? (p.qid ?? null)
      : j.pageAutre
        ? (pagesAutres.get(`${j.pageAutre[0]}:${titrePropre(j.pageAutre[1])}`)?.qid ?? null)
        : null;
  }
  for (const e of entraineurs) {
    const p = page(e.page);
    if (p && !personnes.has(p.titre)) {
      const f = fichePersonne(p);
      personnes.set(p.titre, f && { ...f, palmares: lirePalmaresEntraineur(p.texte) });
    }
    e.titre = p && personnes.get(p.titre) ? p.titre : null;
  }
  const fichesStades = new Map();
  for (const t of stades) {
    const p = page(t);
    if (p) fichesStades.set(t, { titre: p.titre, qid: p.qid ?? null, collecte: p.collecte, ...lireStade(p.texte) });
  }

  suivi('Wikidata');
  const qids = [
    ...clubs.map((c) => c.qid),
    ...joueurs.map((j) => j.qid),
    ...[...personnes.values()].map((p) => p?.qid),
    ...[...fichesStades.values()].map((s) => s.qid),
  ];
  const entites = await lireEntites(qids, { suivi });
  const pays = new Set(),
    libelles = new Set();
  for (const e of entites.values()) {
    for (const n of e?.nationalites ?? []) pays.add(n.v);
    for (const k of ['pied', 'langues', 'lieuNaissance']) for (const n of e?.[k] ?? []) libelles.add(n.v);
  }
  const noms = await lireEntites([...pays, ...libelles], { suivi, leger: true });

  suivi('Compléments en français');
  const titresFr = new Map(joueurs.map((j) => [j.qid, entites.get(j.qid)?.pages?.fr]).filter(([, t]) => t)),
    pagesFr = await lirePages('fr', [...titresFr.values()], o),
    complements = new Map(
      [...titresFr]
        .map(([q, t]) => [q, pagesFr.get(titrePropre(t))?.texte])
        .filter(([, t]) => t)
        .map(([q, t]) => [q, { ...lireComplementFrancais(t), contrat: lireContratFrancais(t, ANNEE) }]),
    );

  suivi('Clubs cités dans les parcours');
  const cites = new Set();
  for (const f of [...fiches.values(), ...personnes.values()]) {
    if (!f) continue;
    for (const c of [...f.jeunes, ...f.clubs, ...f.entraine, ...(f.statistiques ?? [])])
      if (c.page) cites.add(titrePropre(c.page));
  }
  for (const j of joueurs) for (const c of [...j.pretDe, j.preteA]) if (c?.page) cites.add(titrePropre(c.page));
  const clubsCites = await lireClubsCites([...cites], { suivi });
  /* titres qui sont des redirections : un second passage par Wikipédia donne le vrai nom */
  const redirections = await lireRedirections(
    [...cites].filter((t) => !clubsCites.get(t)),
    { suivi },
  );
  const seconds = await lireClubsCites([...new Set(redirections.values())].filter(Boolean), { suivi });

  return {
    saisons,
    passe,
    fiches,
    personnes,
    stades: fichesStades,
    entites,
    noms,
    complements,
    clubsCites,
    redirections,
    clubsRediriges: seconds,
  };
}
