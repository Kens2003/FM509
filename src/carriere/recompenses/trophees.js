/**
 * Les autres prix de la saison, tirés du même relevé que le Ballon d'or : meilleur gardien, défenseur, milieu, attaquant
 * et jeune, Soulier d'or, équipe de l'année, et les récompenses de chaque championnat. Attribués une seule fois, à la
 * clôture. Aucun accès à la page.
 */
import { FORMATIONS } from '../../tactique/formations.js';
import { aptitudeAu, familiarite, meilleurOnze } from '../../tactique/onze.js';
import { ageDe } from '../joueurs.js';
import { poster, publier } from '../vie.js';
import { FAMILLES } from './notation.js';

/** Libellés remplaçables sans toucher aux données. */
export const PRIX = {
  gardien: 'Trophée Yachine',
  defenseur: 'Meilleur défenseur',
  milieu: 'Meilleur milieu',
  attaquant: 'Meilleur attaquant',
  jeune: 'Trophée Kopa',
};
export const SOULIER = 'Soulier d’or FM509';
export const GOLDEN = 'Golden Boy FM509';
const AGE_GOLDEN = 20,
  MINUTES_GOLDEN = 900,
  MATCHS_EUROPE = 6;
const LIGNES = {
  ...{ gardien: 'gardien', central: 'defenseur', lateral: 'defenseur', recuperateur: 'milieu', relayeur: 'milieu' },
  buteur: 'attaquant',
};
/** Un meneur est un milieu ; un ailier, un attaquant. */
const ligneDe = (poste) =>
  ['AM', 'LM', 'RM'].includes(poste) ? 'milieu' : (LIGNES[FAMILLES[poste] ?? 'relayeur'] ?? 'attaquant');
const AGE_JEUNE = 21;

/** `notes` : [{ id, merite }] du meilleur au moins bon ; `parId` : le relevé de chacun. */
export function attribuer(m, notes, parId) {
  const lauriers = ({ id }) => {
    const j = m.joueurs.get(id),
      x = parId.get(id),
      { matchs, buts, passes, inviolables } = x.faits;
    return {
      ...{ id, nom: j.nom, poste: j.poste, clubId: x.clubs[0].id, club: m.clubs.get(x.clubs[0].id)?.nom ?? '' },
      ...{ matchs, buts, passes, inviolables },
    };
  };
  const premier = (f) => {
    const x = notes.find((n) => f(m.joueurs.get(n.id)));
    return x ? lauriers(x) : null;
  };
  const prix = {
    ...Object.fromEntries(
      ['gardien', 'defenseur', 'milieu', 'attaquant'].map((k) => [k, premier((j) => ligneDe(j.poste) === k)]),
    ),
    jeune: premier((j) => ageDe(j, m.date) <= AGE_JEUNE),
  };
  return {
    prix,
    onze: onzeDeLannee(m, notes, lauriers),
    soulier: soulier(m, parId, lauriers),
    championnats: championnats(m, parId, lauriers),
    europe: europeennes(m, parId, lauriers),
    golden: premier((j) => ageDe(j, m.date) <= AGE_GOLDEN && (parId.get(j.id)?.faits.minutes ?? 0) >= MINUTES_GOLDEN),
  };
}

/* ---------- Soulier d'or ---------- */
/** Un but vaut 2 points dans les cinq premiers championnats, 1,5 dans les autres, 1 en deuxième division. */
export function coefficients(m) {
  const force = (l) => m.divisions[l].reduce((s, c) => s + m.clubs.get(c).force, 0) / m.divisions[l].length,
    un = Object.keys(m.divisions).filter((l) => m.base.championnats.get(l).niveau === 1),
    cinq = new Set([...un].sort((a, b) => force(b) - force(a)).slice(0, 5));
  return new Map(Object.keys(m.divisions).map((l) => [l, cinq.has(l) ? 2 : un.includes(l) ? 1.5 : 1]));
}
function soulier(m, parId, lauriers) {
  const C = coefficients(m),
    l = [];
  for (const x of parId.values()) {
    let points = 0,
      buts = 0,
      minutes = 0;
    for (const [comp, d] of x.detail) {
      if (!C.has(comp)) continue;
      points += d.buts * C.get(comp);
      buts += d.buts;
      minutes += d.minutes;
    }
    if (buts) l.push({ id: x.id, points, buts, minutes });
  }
  /* à égalité de points, celui qui a eu besoin de moins de temps */
  return l
    .sort((a, b) => b.points - a.points || a.minutes - b.minutes || (a.id < b.id ? -1 : 1))
    .slice(0, 10)
    .map(({ id, points, buts }) => ({ ...lauriers({ id }), points, buts }));
}

/* ---------- Équipe de l'année ---------- */
/**
 * Le meilleur onze parmi toutes les formations du jeu. Une formation déjà choisie récemment demande un onze nettement
 * meilleur : la figure varie d'une année à l'autre sans qu'un joueur faible y entre.
 */
function onzeDeLannee(m, notes, lauriers) {
  const recentes = m.recompenses
      .slice(-3)
      .map((r) => r.trophees?.onze?.formation)
      .filter(Boolean),
    merite = new Map(notes.map((x) => [x.id, x.merite])),
    parLigne = new Map();
  for (const x of notes) {
    const j = m.joueurs.get(x.id),
      f = FAMILLES[j.poste] ?? 'relayeur',
      l = parLigne.get(f) ?? [];
    if (l.length < 12) parLigne.set(f, [...l, j]);
  }
  const candidats = [...parLigne.values()].flat();
  /* il est élu là où il joue bien, à un poste qu'il connaît ; un ailier n'est pas un piston */
  const valeur = (pistons) => (j, poste) => {
    if (familiarite(j, poste) < 80) return 1;
    if (pistons && ['MD', 'MG'].includes(poste) && FAMILLES[j.poste] !== 'lateral') return 1;
    return (merite.get(j.id) * aptitudeAu(j, poste)) / Math.max(1, j.moy ?? 70);
  };
  let meilleur = null;
  for (const formation of Object.keys(FORMATIONS)) {
    const l = meilleurOnze(candidats, formation, valeur(FORMATIONS[formation].postes.some((p) => p.piston))),
      total = l.reduce((s, x) => s + x.v, 0) * (1 - 0.03 * recentes.filter((f) => f === formation).length);
    if (!meilleur || total > meilleur.total) meilleur = { formation, l, total };
  }
  return {
    formation: meilleur.formation,
    joueurs: meilleur.l.map(({ poste, j }) => ({ ...lauriers(j), place: poste })),
  };
}

/* ---------- Chaque championnat ---------- */
function championnats(m, parId, lauriers) {
  return Object.keys(m.divisions).map((ligue) => {
    const total = m.edition(ligue).nombreJournees * 90,
      l = [...parId.values()].flatMap((x) => {
        const d = x.detail.get(ligue);
        return d ? [{ id: x.id, j: m.joueurs.get(x.id), ...d }] : [];
      }),
      reguliers = l.filter((x) => x.minutes >= total * 0.45),
      haut = (liste, f) => {
        const x = [...liste].sort((a, b) => f(b) - f(a) || a.minutes - b.minutes || (a.id < b.id ? -1 : 1))[0];
        return x && f(x) > 0
          ? { ...lauriers(x), ...{ matchs: x.matchs, buts: x.buts, passes: x.passes, inviolables: x.inviolables } }
          : null;
      };
    return {
      ...{ ligue, nom: m.base.championnats.get(ligue).nomCourt, niveau: m.base.championnats.get(ligue).niveau },
      joueur: haut(reguliers, (x) => x.somme),
      buteur: haut(l, (x) => x.buts),
      passeur: haut(l, (x) => x.passes),
      gardien: haut(
        reguliers.filter((x) => x.j.poste === 'GK'),
        (x) => x.inviolables,
      ),
      jeune: haut(
        reguliers.filter((x) => ageDe(x.j, m.date) <= AGE_JEUNE),
        (x) => x.somme,
      ),
    };
  });
}

/* ---------- Chaque compétition européenne ---------- */
function europeennes(m, parId, lauriers) {
  return Object.values(m.epreuves ?? {})
    .filter((e) => e.type === 'europe')
    .map((e) => {
      const l = [...parId.values()].flatMap((x) => {
          const d = x.detail.get(e.id);
          return d ? [{ id: x.id, ...d }] : [];
        }),
        haut = (liste, f) => {
          const x = [...liste].sort((a, b) => f(b) - f(a) || a.minutes - b.minutes || (a.id < b.id ? -1 : 1))[0];
          return x && f(x) > 0
            ? { ...lauriers(x), matchs: x.matchs, buts: x.buts, passes: x.passes, inviolables: x.inviolables }
            : null;
        };
      return {
        ...{ comp: e.id, nom: e.nom },
        joueur: haut(
          l.filter((x) => x.matchs >= MATCHS_EUROPE),
          (x) => x.somme / x.matchs,
        ),
        buteur: haut(l, (x) => x.buts),
        passeur: haut(l, (x) => x.passes),
      };
    })
    .filter((x) => x.buteur || x.joueur);
}

/* ---------- Annonces ---------- */
const cite = (x) => `[[j:${x.id}]] ([[c:${x.clubId}]])`;
/** Fin juin : les buts sont comptés, rien n'est à voter. */
export function annoncerSoulier(m, r) {
  const [un, deux, trois] = r.trophees?.soulier ?? [];
  if (!un) return;
  publier(m, {
    ...{ categorie: 'Récompenses', joueurs: [un.id], clubs: [un.clubId], lien: 'ballon-dor' },
    titre: `${un.nom}, ${SOULIER}`,
    resume: `${un.buts} buts en championnat la saison passée.`,
    corps: [
      `${cite(un)} termine en tête avec ${un.buts} buts.`,
      ...(trois ? [`Derrière lui : ${cite(deux)}, ${deux.buts} buts, et ${cite(trois)}, ${trois.buts} buts.`] : []),
    ],
  });
  const nous = r.trophees.championnats
    .flatMap((c) =>
      [
        ['joueur', 'joueur de la saison'],
        ['buteur', 'meilleur buteur'],
        ['passeur', 'meilleur passeur'],
        ['gardien', 'meilleur gardien'],
        ['jeune', 'meilleur jeune'],
      ].map(([k, n]) => ({ x: c[k], n, c })),
    )
    .filter(({ x }) => x && x.clubId === m.moi);
  if (m.moi && nous.length)
    poster(m, {
      ...{ type: 'club', de: 'Organisation des championnats', lien: 'ballon-dor' },
      objet: nous.length > 1 ? 'Nos joueurs récompensés' : `${nous[0].x.nom} récompensé`,
      corps: nous.map(({ x, n, c }) => `[[j:${x.id}]] est élu ${n} (${c.nom}).`),
    });
}
/** Le soir de la cérémonie : les autres trophées et l'équipe de l'année. */
export function annoncerPrix(m, r) {
  const t = r.trophees;
  if (!t) return;
  const l = Object.entries(PRIX).filter(([k]) => t.prix[k]);
  publier(m, {
    ...{ categorie: 'Récompenses', joueurs: l.map(([k]) => t.prix[k].id), clubs: [], lien: 'ballon-dor' },
    titre: `L’équipe de l’année ${r.saison}`,
    resume: `Un onze en ${t.onze.formation}, et cinq trophées remis le même soir.`,
    corps: [
      `${l.map(([k, n]) => `${n} : ${cite(t.prix[k])}`).join('. ')}.`,
      `Le onze : ${t.onze.joueurs.map((x) => `[[j:${x.id}]]`).join(', ')}.`,
    ],
  });
}
/** Trophées publiés d'un joueur, pour sa fiche. */
export function tropheesDe(r, id) {
  const t = r.trophees;
  if (!t) return [];
  const a = (nom) => ({ nom, saison: r.saison, place: 1 }),
    l = [];
  if (['revele', 'archive'].includes(r.etat)) {
    for (const [k, nom] of Object.entries(PRIX)) if (t.prix[k]?.id === id) l.push(a(nom));
    if (t.onze.joueurs.some((x) => x.id === id)) l.push(a('Équipe de l’année'));
    if (t.golden?.id === id) l.push(a(GOLDEN));
  }
  if (t.soulier[0]?.id === id) l.push(a(SOULIER));
  /* absentes des éditions d'anciennes sauvegardes */
  for (const c of t.europe ?? []) {
    if (c.joueur?.id === id) l.push(a(`Meilleur joueur, ${c.nom}`));
    if (c.buteur?.id === id) l.push(a(`Meilleur buteur, ${c.nom}`));
    if (c.passeur?.id === id) l.push(a(`Meilleur passeur, ${c.nom}`));
  }
  for (const c of t.championnats) {
    if (c.passeur?.id === id) l.push(a(`Meilleur passeur, ${c.nom}`));
    if (c.jeune?.id === id) l.push(a(`Meilleur jeune, ${c.nom}`));
    if (c.joueur?.id === id) l.push(a(`Joueur de la saison, ${c.nom}`));
    if (c.buteur?.id === id) l.push(a(`Meilleur buteur, ${c.nom}`));
    if (c.gardien?.id === id) l.push(a(`Meilleur gardien, ${c.nom}`));
  }
  return l;
}
