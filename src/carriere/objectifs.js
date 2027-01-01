/** Attentes de la direction, déduites de la situation réelle du club. Aucun accès à la page. */
import { classementDe } from './saisons.js';
import { rangAttendu } from './banc.js';
import { caractere } from './confiance.js';
import { ageDe } from './joueurs.js';

const ORDINAL = (n) => (n === 1 ? 'jouer le titre' : `${n}e place ou mieux`);
/** Objectifs fixés au 1er juillet, gardés tels quels toute la saison. */
export function fixerObjectifs(m) {
  const c = m.clubs.get(m.moi);
  if (!c?.ligue) return (m.objectifs = null);
  const n = m.divisions[c.ligue].length,
    { rang: attendu, favori } = capacite(m, c),
    /* un prétendant vise le titre ; un petit effectif vise d'abord le maintien */
    vise = favori ? 1 : attendu > n * 0.7 ? n - 3 : Math.min(n - 3, attendu + (attendu <= 6 ? 0 : 2)),
    europe = m.europeDe(c.id);
  const marge = Math.max(1, Math.round(n * 0.12)),
    type = caractere(m, c);
  m.objectifs = {
    ...{ annee: m.annee, clubId: c.id, ligue: c.ligue, vise, europe, coupe: `K-${c.pays}` },
    /* figés au 1er juillet : les grands à battre ne changent pas en cours de route */
    grands: [...classer6(m, { ligue: c.ligue })],
    /* un quart de finale de coupe n'est pas demandé à un effectif de bas de tableau */
    coupeVisee: attendu <= Math.ceil(n / 2),
    /* où la direction nous voit vraiment, ce qu'elle n'accepterait pas, et ce qui la ferait rêver */
    attendu: [Math.max(1, attendu - marge), Math.min(n, attendu + marge)],
    minimum: favori ? 3 : Math.min(n, Math.max(vise, attendu + marge * 2)),
    ambition: Math.max(1, attendu - marge * 2),
    secondaires: SECONDAIRES[type] ?? ['jeunes', 'comptes'],
  };
}
/** Poids de la capacité sportive d'un club face à ses concurrents. */
const CAPACITE = { onze: 0.35, profondeur: 0.2, recent: 0.2, ressources: 0.25 };
/** Écart de capacité au premier sous lequel un club est tenu de jouer le titre. */
const PORTEE_DU_TITRE = 0.12;
/** Place que l'effectif, les résultats récents et les moyens permettent, et droit de viser le titre. */
function capacite(m, c) {
  const clubs = m.divisions[c.ligue],
    moyenne = (l) => l.reduce((s, j) => s + j.moy, 0) / Math.max(1, l.length),
    notes = new Map(
      clubs.map((id) => {
        const l = [...m.effectif(id)].sort((a, b) => b.moy - a.moy),
          club = m.clubs.get(id),
          avant = m.archives.at(-1)?.classements?.[c.ligue]?.findIndex((x) => x[0] === id) ?? -1;
        return [
          id,
          {
            onze: moyenne(l.slice(0, 11)),
            profondeur: moyenne(l.slice(11, 20)),
            recent: avant >= 0 ? clubs.length - avant : (club.niveau ?? 0),
            ressources: club.fin.revenus,
          },
        ];
      }),
    ),
    bornes = Object.fromEntries(
      Object.keys(CAPACITE).map((k) => {
        const v = [...notes.values()].map((x) => x[k]);
        return [k, [Math.min(...v), Math.max(...v)]];
      }),
    ),
    score = (id) =>
      Object.entries(CAPACITE).reduce((s, [k, p]) => {
        const [a, b] = bornes[k];
        return s + p * (b > a ? (notes.get(id)[k] - a) / (b - a) : 0.5);
      }, 0),
    l = [...clubs].sort((a, b) => score(b) - score(a) || (a < b ? -1 : 1)),
    rang = l.indexOf(c.id) + 1;
  return { rang, favori: rang <= 3 && score(l[0]) - score(c.id) <= PORTEE_DU_TITRE };
}
/** Deux attentes en plus du classement, selon le caractère de la direction. */
const SECONDAIRES = {
  patiente: ['jeunes', 'centre'],
  exigeante: ['grands', 'comptes'],
  instable: ['grands', 'jeunes'],
  fidele: ['centre', 'jeunes'],
  jeunes: ['jeunes', 'centre'],
  resultats: ['grands', 'invincible'],
  prudente: ['comptes', 'centre'],
};
/** Chaque attente : { nom, statut, detail }, lue sur les faits du jour. */
const LIRE = {
  jeunes(m) {
    const l = m.effectif(m.moi).filter((j) => ageDe(j, m.date) <= 21),
      min = Math.round(l.reduce((s, j) => s + j.minutes, 0));
    return {
      nom: 'Donner 2 500 minutes aux joueurs de 21 ans ou moins',
      statut:
        min >= 2500
          ? 'atteint'
          : m.date.slice(5) > '03' && m.date.slice(5) < '07' && min < 1200
            ? 'surveiller'
            : 'bonnevoie',
      detail: `Total actuel : ${min} minutes.`,
    };
  },
  centre(m) {
    const n = m.formation?.monte.length ?? 0;
    return {
      nom: 'Faire monter un jeune du centre',
      statut: n ? 'atteint' : 'bonnevoie',
      detail: n ? `${n} jeune${n > 1 ? 's' : ''} cette saison.` : 'Aucune montée pour l’instant.',
    };
  },
  grands(m, o) {
    const forts = o.grands ? new Set(o.grands) : classer6(m, o),
      l = m.saison.championnats
        .get(o.ligue)
        .matchs.filter((x) => x.score && [x.dom, x.ext].includes(m.moi) && forts.has(x.dom === m.moi ? x.ext : x.dom)),
      v = l.filter((x) => (x.dom === m.moi ? x.score[0] > x.score[1] : x.score[1] > x.score[0])).length;
    return {
      nom: 'Battre trois fois une équipe attendue dans les six premières',
      statut: v >= 3 ? 'atteint' : l.length > 6 && !v ? 'surveiller' : 'bonnevoie',
      detail: `${v} victoire${v > 1 ? 's' : ''} en ${l.length} match${l.length > 1 ? 's' : ''}.`,
    };
  },
  invincible(m, o) {
    const l = m.saison.championnats.get(o.ligue).matchs.filter((x) => x.score && x.dom === m.moi),
      d = l.filter((x) => x.score[0] < x.score[1]).length;
    return {
      nom: 'Perdre au plus trois fois à domicile en championnat',
      statut: d > 3 ? 'manque' : d === 3 ? 'surveiller' : 'bonnevoie',
      detail: `${d} défaite${d > 1 ? 's' : ''} en ${l.length} match${l.length > 1 ? 's' : ''}.`,
    };
  },
  comptes(m) {
    const { caisse, revenus } = m.clubs.get(m.moi).fin;
    return {
      nom: 'Finir la saison avec une trésorerie positive',
      statut: caisse > revenus * 0.03 ? 'bonnevoie' : 'surveiller',
      detail: caisse > 0 ? 'La trésorerie est positive.' : 'La trésorerie est négative.',
    };
  },
};
const classer6 = (m, o) =>
  new Set(
    [...m.divisions[o.ligue]]
      .filter((id) => id !== m.moi)
      .sort((a, b) => m.clubs.get(b).force - m.clubs.get(a).force || (a < b ? -1 : 1))
      .slice(0, 6),
  );
export function lireObjectifs(m) {
  const o = m.objectifs;
  if (!o || o.annee !== m.annee || o.clubId !== m.moi) return [];
  const cl = classementDe(m, o.ligue),
    x = cl.find((y) => y.clubId === m.moi),
    fini = m.saison.championnats.get(o.ligue).matchs.every((y) => y.score),
    r = [
      {
        ...{ id: 'ob1', nom: `Championnat : ${ORDINAL(o.vise)}`, importance: 'Essentiel', comp: o.ligue },
        echeance: m.saison.championnats.get(o.ligue).matchs.reduce((d, y) => (y.date > d ? y.date : d), ''),
        statut: !x.mj ? null : x.place <= o.vise ? (fini ? 'atteint' : 'bonnevoie') : fini ? 'manque' : 'surveiller',
        detail: !x.mj
          ? 'Le championnat n’a pas commencé.'
          : `Place actuelle : ${x.place} sur ${cl.length}${x.place > 1 ? `, à ${cl[0].pts - x.pts} points du premier` : ''}.`,
        /* absents d'une ancienne sauvegarde jusqu'à la saison suivante */
        ...(o.attendu ? { attendu: o.attendu, minimum: o.minimum, ambition: o.ambition } : {}),
      },
    ];
  const parcours = (id, nom, tours) => {
    const e = m.epreuves[id];
    if (!e?.clubs.includes(m.moi)) return;
    const l = m.saison.autres.filter((y) => y.comp === id && (y.dom === m.moi || y.ext === m.moi)),
      atteint = l.some((y) => y.tour && tours.some((t) => y.tour.startsWith(t))),
      /* éliminé : plus aucun match à venir alors que l'épreuve continue sans nous */
      dehors =
        l.length > 0 &&
        l.every((y) => y.score) &&
        m.saison.autres.some((y) => y.comp === id && y.journee > l.at(-1).journee);
    r.push({
      ...{ id: `ob-${id}`, nom, importance: 'Important', echeance: `${m.annee + 1}-05-31`, comp: id },
      statut: atteint ? 'atteint' : dehors || e.vainqueur ? 'manque' : l.some((y) => y.score) ? 'bonnevoie' : null,
      detail: l.length
        ? `Dernier tour : ${(l.at(-1).tour ?? 'phase de ligue').toLowerCase()}.`
        : 'Pas encore commencé.',
    });
  };
  if (o.europe)
    parcours(o.europe, 'Atteindre les huitièmes de finale européens', ['Huitièmes', 'Quarts', 'Demi', 'Finale']);
  if (o.coupeVisee ?? true)
    parcours(o.coupe, 'Atteindre les quarts de finale de la coupe', ['Quarts', 'Demi', 'Finale']);
  const f = m.clubs.get(m.moi).fin,
    masse = m.masse(m.moi);
  r.push({
    ...{ id: 'ob9', nom: 'Respecter le plafond de masse salariale', importance: 'Important', comp: null },
    ...{ echeance: m.finSaison(), statut: masse <= f.plafond ? 'bonnevoie' : 'surveiller' },
    detail: `Nous utilisons ${Math.round((100 * masse) / f.plafond)} % du plafond.`,
  });
  for (const k of o.secondaires ?? [])
    r.push({ id: `ob-${k}`, importance: 'Secondaire', comp: null, echeance: m.finSaison(), ...LIRE[k](m, o) });
  return r;
}
