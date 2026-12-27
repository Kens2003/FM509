/**
 * Écriture serrée des matchs dans la sauvegarde. Une saison compte plus de 3 700 matchs : chaque nombre tient sur un
 * caractère, un joueur est noté par son rang dans la liste de son club. Un match pèse environ 150 caractères.
 * Le format est figé : pour le changer, augmenter la version de la sauvegarde et écrire une migration.
 */
import { formationActuelle } from '../tactique/formations.js';
/** 91 signes qui n'ont pas besoin d'échappement dans du JSON. */
const SIGNES = Array.from({ length: 126 - 35 + 1 }, (_, i) => String.fromCharCode(35 + i))
  .filter((c) => c !== '\\')
  .join('');
const BASE = SIGNES.length,
  RANG = new Map([...SIGNES].map((c, i) => [c, i]));

class Ecriture {
  t = '';
  un(n) {
    if (!Number.isInteger(n) || n < 0 || n >= BASE) throw new RangeError(`Valeur hors du format : ${n}`);
    this.t += SIGNES[n];
  }
  deux(n) {
    this.un(Math.floor(n / BASE));
    this.un(n % BASE);
  }
}
class Lecture {
  i = 0;
  constructor(t) {
    this.t = t;
  }
  un() {
    const v = RANG.get(this.t[this.i++]);
    if (v === undefined) throw new Error('Match illisible dans la sauvegarde.');
    return v;
  }
  deux() {
    return this.un() * BASE + this.un();
  }
}
const TYPES = ['goal', 'yellow', 'red', 'sub', 'forme'],
  STATS = ['possession', 'tirs', 'cadres', 'passes', 'reussies', 'corners', 'horsJeu', 'fautes'],
  LARGES = new Set(['passes', 'reussies']);

/**
 * Second format, reconnu à son premier signe : aucun match de l'ancien format ne commence par lui, puisqu'il voudrait
 * dire 90 buts. Il ajoute les formations de départ, les changements de système, la prolongation et les tirs au but.
 */
const SECOND = SIGNES[BASE - 1];
/**
 * Troisième format : le second, plus deux signes par but (nature et origine, puis avant-dernier passeur). Un but contre
 * son camp y porte le rang de son auteur dans l'autre équipe.
 */
const TROISIEME = SIGNES[BASE - 2];
/** Ordres figés : un ajout se fait à la fin. */
const GENRES = 'tir|tete|reprise|loin|enroule|volee|pichenette|penalty|coupFranc|csc|lob|talonnade'.split('|'),
  ORIGINES = 'construit|contre|pressing|corner|freekick|throw|penalty'.split('|');
/** Ordre figé : une nouvelle formation s'ajoute à la fin. */
export const FORMES = [
  '4-3-3',
  '4-3-3 offensif',
  '4-2-3-1',
  '4-4-2',
  '4-4-2 losange',
  '4-4-1-1',
  '4-1-4-1',
  '4-5-1',
  '4-2-4',
  '4-3-2-1',
  '3-5-2',
  '3-4-3',
  '3-4-2-1',
  '5-3-2',
  '5-4-1',
  '4-3-3 faux neuf',
  '4-3-3 double pivot',
  '4-2-1-3',
  '4-1-2-3',
  '4-1-2-1-2 étroit',
  '4-3-1-2',
  '4-2-2-2',
  '4-2-2-2 meneurs excentrés',
  '4-2-3-1 étroit',
  '4-2-3-1 asymétrique',
  '4-4-2 asymétrique',
  '4-2-4 asymétrique',
  '4-6-0',
  '3-4-1-2',
  '3-1-4-2',
  '3-2-4-1',
  '3-2-2-3',
  '3-4-3 losange',
  '3-3-3-1',
  '5-2-1-2',
  '5-2-2-1',
  '5-2-3',
  '5-1-3-1',
];
/* une formation retirée du jeu se relit sous le nom de sa voisine */
const forme = (n) => formationActuelle(FORMES[n]) ?? FORMES[n];
const rangForme = (f) => {
  const i = FORMES.indexOf(f);
  if (i < 0) throw new RangeError(`Formation hors du format : ${f}`);
  return i;
};

/** `rangDe(camp, joueurId)` : rang du joueur dans la liste enregistrée de son club. */
export function ecrireMatch({ score, faits, stats, feuilles, formations, prolongation = false, tab = null }, rangDe) {
  const e = new Ecriture(),
    /* au-delà de 90 minutes, une minute prend deux signes */
    minute = (n) => (prolongation ? e.deux(n) : e.un(n));
  if (formations) {
    e.t += TROISIEME;
    formations.forEach((f) => e.un(rangForme(f)));
    e.un((prolongation ? 1 : 0) + (tab ? 2 : 0));
    if (tab) tab.forEach((n) => e.un(n));
  }
  score.forEach((n) => e.un(n));
  for (const s of stats) for (const k of STATS) LARGES.has(k) ? e.deux(s[k]) : e.un(s[k]);
  feuilles.forEach((l, camp) => {
    e.un(l.length);
    for (const x of l) {
      e.un(rangDe(camp, x.j.id));
      e.un(Math.round(x.note * 10) - 30);
      minute(x.debut || x.fin);
      /* un entré peut être exclu : sa sortie se lit alors dans les faits */
    }
  });
  e.un(faits.length);
  for (const f of faits) {
    const l = feuilles[f.camp];
    e.un(TYPES.indexOf(f.type) * 4 + f.camp * 2 + (f.pen ? 1 : 0));
    minute(f.min);
    if (f.type === 'forme') {
      e.un(rangForme(f.formation));
      continue;
    }
    e.un((f.genre === 'csc' ? feuilles[1 - f.camp] : l).indexOf(f.x));
    if (f.type === 'goal') {
      e.un(l.indexOf(f.passeur) + 1);
      if (formations) {
        e.un(Math.max(0, GENRES.indexOf(f.genre)) * ORIGINES.length + Math.max(0, ORIGINES.indexOf(f.origine)));
        e.un(l.indexOf(f.avant) + 1);
      }
    }
    if (f.type === 'sub') e.un(l.indexOf(f.sort));
  }
  return e.t;
}
/** Partie ajoutée par le second format, et position où commence le reste. */
function entete(t) {
  const details = t[0] === TROISIEME;
  if (!details && t[0] !== SECOND) return { debut: 0, details, formations: null, prolongation: false, tab: null };
  const r = new Lecture(t);
  r.i = 1;
  const formations = [forme(r.un()), forme(r.un())],
    c = r.un(),
    tab = c & 2 ? [r.un(), r.un()] : null;
  return { debut: r.i, details, formations, prolongation: Boolean(c & 1), tab };
}
export const lireScore = (t) => {
  const { debut } = entete(t);
  return [RANG.get(t[debut]), RANG.get(t[debut + 1])];
};
/** Score de la séance de tirs au but, ou null. */
export const lireTab = (t) => entete(t).tab;
/** Les onze premiers de chaque feuille sont titulaires ; pour les autres, la minute est celle de leur entrée. */
export function lireMatch(t) {
  const { debut, details, formations, prolongation, tab } = entete(t),
    r = new Lecture(t),
    minute = () => (prolongation ? r.deux() : r.un()),
    terme = prolongation ? 120 : 90;
  r.i = debut;
  const score = [r.un(), r.un()],
    stats = [0, 1].map(() => Object.fromEntries(STATS.map((k) => [k, LARGES.has(k) ? r.deux() : r.un()]))),
    feuilles = [0, 1].map(() =>
      Array.from({ length: r.un() }, (_, i) => {
        const rang = r.un(),
          note = (r.un() + 30) / 10,
          m = minute();
        return {
          rang,
          note,
          debut: i < 11 ? 0 : m,
          fin: i < 11 ? m : terme,
          buts: 0,
          passesD: 0,
          jaunes: 0,
          rouge: false,
        };
      }),
    ),
    faits = Array.from({ length: r.un() }, () => {
      const c = r.un(),
        f = { type: TYPES[c >> 2], camp: (c >> 1) & 1, pen: Boolean(c & 1), min: minute() },
        l = feuilles[f.camp];
      if (f.type === 'forme') {
        f.formation = forme(r.un());
        return f;
      }
      const rang = r.un();
      f.x = l[rang];
      if (f.type === 'goal') {
        f.passeur = l[r.un() - 1] ?? null;
        if (details) {
          const g = r.un();
          f.genre = GENRES[Math.floor(g / ORIGINES.length)];
          f.origine = ORIGINES[g % ORIGINES.length];
          f.avant = l[r.un() - 1] ?? null;
        }
        if (f.genre === 'csc') {
          f.x = feuilles[1 - f.camp][rang];
          return f;
        }
        f.x.buts++;
        if (f.passeur) f.passeur.passesD++;
      }
      if (f.type === 'sub') f.sort = l[r.un()];
      if (f.type === 'yellow') f.x.jaunes++;
      if (f.type === 'red') {
        f.x.rouge = true;
        f.x.fin = f.min;
      }
      return f;
    });
  /* un entré remplacé à son tour, ou parti plus tôt, retrouve sa vraie minute de sortie */
  for (const f of faits) if (f.type === 'sub') f.sort.fin = f.min;
  return { score, stats, feuilles, faits, formations, prolongation, tab };
}

/** Une rencontre du calendrier : rang des deux clubs, jour depuis le début de la saison, heure en quarts d'heure. */
export function ecrireRencontre({ dom, ext, jour, heure }) {
  const e = new Ecriture(),
    [h, m] = heure.split(':').map(Number);
  e.un(dom);
  e.un(ext);
  e.deux(jour);
  e.deux(h * 4 + m / 15);
  return e.t;
}
export const TAILLE_RENCONTRE = 6;
export function lireRencontre(t) {
  const r = new Lecture(t),
    x = { dom: r.un(), ext: r.un(), jour: r.deux() },
    q = r.deux();
  return { ...x, heure: `${String(Math.floor(q / 4)).padStart(2, '0')}:${String((q % 4) * 15).padStart(2, '0')}` };
}
