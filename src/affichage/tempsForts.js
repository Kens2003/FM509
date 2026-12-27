/**
 * Temps forts : un résumé de trois à cinq minutes. Une seconde copie du match, avec la même graine et les mêmes ordres,
 * est jouée d'avance sans écran : elle dit où sont les occasions. Le vrai match garde ensuite exactement les mêmes pas de
 * temps : les actions choisies se regardent, le reste est joué d'un trait. Le résultat ne change donc jamais.
 */
import { xgF } from '../moteur/evaluation.js';

/** Durée visée et durée à ne pas dépasser, en secondes, pour un match de 90 minutes. */
export const DUREE = { min: 215, max: 290, prolongation: 60 };
/** Pas joués par seconde : une action ordinaire, un but (vitesse normale : 30), le ballon arrêté. */
const LECTURE = { action: 30, but: 28, arret: 75 };
/** Temps pendant lequel la minute s'affiche entre deux actions, en secondes. */
export const TRANSITION = 0.45;
const NOMBRE = { min: 8, max: 15 };
/** Au-dessus de ce score, une action est toujours montrée : but, penalty, expulsion, tirs au but. */
const OBLIGATOIRE = 50;
const ECART = 60;

/** `creer()` rend le match à lire d'avance. `avancer(ms)` rend vrai quand tout est lu. */
export function eclairer(creer) {
  const m = creer(),
    moments = [];
  let faits = 0,
    tir = null,
    arret = null,
    tab = null,
    penalty = null,
    arrets = 0,
    tacles = 0;
  const pasDe = (t) => Math.round(m.pas - (m.t - t) * 20),
    /* on remonte au début de l'action : récupération, corner, coup franc, avec un minimum et un maximum */
    debut = (min, max) => Math.max(0, m.pas - Math.min(max, Math.max(min, m.pas - pasDe(m.phaseJeu?.t ?? m.t) + 24)));
  const noter = (x) => {
    const n = { a: m.pas + 60, score: 1, cle: '', min: m.minute(), ...x };
    moments.push(n);
    return n;
  };
  const serre = () => (m.minute() >= 78 && Math.abs(m.score[0] - m.score[1]) <= 1 ? 1.3 : 1);
  const total = (k, gk) => m.T.reduce((s, T) => s + T.all.reduce((n, p) => n + (gk && !p.gk ? 0 : p.s[k]), 0), 0);
  function lire() {
    const s = m.lastShot;
    if (s && s !== tir?.s) {
      tir = {
        s,
        n: noter({
          ...{ de: s.pen && penalty ? penalty.de : debut(220, 420), a: m.pas + 75, cle: `${s.p.team}-${s.type}` },
          ...{ score: (s.xg * 11 + (s.origine === 'contre' ? 0.4 : 0) + (s.fk ? 0.9 : 0)) * serre(), genre: 'tir' },
        }),
      };
      if (['volee', 'demiVolee', 'talonnade', 'lob', 'tetePlongeante'].includes(s.type)) tir.n.score += 0.7;
      if (s.pen) Object.assign(tir.n, { score: 90, genre: 'penalty' });
    }
    if (tir && !tir.pare && tir.s.cnt) {
      /* parade : d'autant plus remarquable que l'occasion était grande */
      tir.pare = true;
      tir.n.score += 0.8 + tir.s.xg * 6;
      tir.n.a = Math.max(tir.n.a, m.pas + 55);
    }
    if (m.rs?.type === 'penalty' && arret !== m.rs) {
      /* la faute d'abord, puis le tir : une seule séquence */
      penalty = noter({ de: debut(240, 420), a: m.pas + 260, score: 90, genre: 'penalty', cle: 'penalty' });
    }
    arret = m.rs;
    for (; faits < m.events.length; faits++) {
      const e = m.events[faits];
      if (e.type === 'goal') {
        const recent = tir && m.t - tir.s.t < 4 ? tir.n : null,
          de = Math.min(recent?.de ?? Infinity, debut(270, 500));
        if (recent) recent.score = 0;
        noter({ de, a: m.pas + 85, score: 100, genre: 'but', cle: 'but' });
      } else if (e.type === 'red') noter({ de: m.pas - 170, a: m.pas + 70, score: 70, genre: 'rouge', cle: 'rouge' });
      else if (e.type === 'poteau' && tir) tir.n.score += 3;
      else if (e.type === 'injury') noter({ de: m.pas - 100, a: m.pas + 40, score: 0.9, genre: 'blessure' });
      else if (e.type === 'tab') tab = m.pas;
    }
    if (m.pas % 10) return;
    /* sortie décisive du gardien ou tacle devant le but, sans tir */
    const a = total('save', true),
      t = m.T[0].s.tack + m.T[1].s.tack,
      { x, y } = m.b;
    const danger = Math.max(xgF(x, y), xgF(105 - x, y));
    if (a > arrets && !(tir && m.t - tir.s.t < 2) && danger > 0.06)
      noter({ de: debut(200, 380), score: (1 + danger * 8) * serre(), genre: 'sortie', cle: 'sortie' });
    if (t > tacles && danger > 0.14)
      noter({ de: debut(200, 380), score: (0.6 + danger * 6) * serre(), genre: 'tacle', cle: 'tacle' });
    arrets = a;
    tacles = t;
  }
  return {
    resultat: { fin: 0, moments },
    avancer(ms) {
      const limite = performance.now() + ms;
      while (m.phase !== 'end') {
        for (let k = 0; k < 50 && m.phase !== 'end'; k++) {
          m.step();
          lire();
        }
        if (performance.now() > limite) return false;
      }
      Object.assign(this.resultat, { fin: m.pas, prolongation: m.half > 2 });
      if (tab !== null) moments.push({ de: tab, a: m.pas, score: 100, genre: 'tab', cle: 'tab' });
      return true;
    },
  };
}
const reunir = (l) => {
  const r = [];
  for (const x of [...l].sort((a, b) => a.de - b.de)) {
    const d = r.at(-1);
    if (d && x.de <= d.a + ECART) {
      d.a = Math.max(d.a, x.a);
      if (x.genre === 'but') d.buts.push(x.a);
    } else r.push({ de: x.de, a: x.a, buts: x.genre === 'but' ? [x.a] : [] });
  }
  return r;
};
/** Durée de lecture des actions qui restent, transitions comprises. */
export const dureeDe = (l, depuis = 0) =>
  l.reduce((s, x) => {
    const n = Math.max(0, x.a - Math.max(x.de, depuis));
    return n ? s + n / LECTURE.action + TRANSITION : s;
  }, 0);
/**
 * Actions à montrer après `depuis`. Les buts, penalties et expulsions passent toujours ; les autres selon leur intérêt,
 * qui baisse quand une action du même genre est déjà là. `deja` : secondes de résumé déjà regardées.
 */
export function choisirMoments(moments, fin, depuis, { deja = 0, prolongation = false } = {}) {
  const max = Math.max(20, DUREE.max + (prolongation ? DUREE.prolongation : 0) - deja),
    part = Math.max(0, 1 - depuis / Math.max(1, fin)),
    borner = (x) => ({ ...x, de: Math.max(x.de, depuis), a: Math.min(x.a, fin) }),
    libres = moments.filter((x) => x.score > 0 && x.a > depuis + 20),
    vus = new Map();
  let gardes = libres.filter((x) => x.score >= OBLIGATOIRE).map(borner);
  const restants = libres.filter((x) => x.score < OBLIGATOIRE);
  while (restants.length) {
    const valeur = (x) => x.score * 0.72 ** (vus.get(x.cle) ?? 0);
    restants.sort((a, b) => valeur(b) - valeur(a) || a.de - b.de);
    const x = restants.shift(),
      essai = [...gardes, borner(x)],
      plan = reunir(essai),
      long = dureeDe(plan),
      actuel = reunir(gardes);
    if (long > max || plan.length > NOMBRE.max) continue;
    /* assez d'actions et assez de temps : seule une vraie occasion s'ajoute encore */
    const assez = actuel.length >= NOMBRE.min * part && dureeDe(actuel) >= DUREE.min * part;
    if (assez && valeur(x) < 1.9) break;
    vus.set(x.cle, (vus.get(x.cle) ?? 0) + 1);
    gardes = essai;
  }
  return reunir(gardes);
}
/** Où en est la lecture : { montre, pas: pas par seconde, vers: pas du prochain moment ou de la fin }. */
export function rythme(m, moments, fin) {
  const ici = moments.find((x) => m.pas >= x.de && m.pas < x.a);
  if (!ici) return { montre: false, pas: 0, vers: moments.find((x) => x.de > m.pas)?.de ?? fin };
  const but = ici.buts.some((a) => a - m.pas < 260 && a > m.pas);
  /* les joueurs se replacent : on ne fait pas attendre ; un but, lui, se savoure */
  if (m.mode === 'dead' && !but && m.phase === 'play') return { montre: true, pas: LECTURE.arret, vers: null };
  return { montre: true, pas: but ? LECTURE.but : LECTURE.action, vers: null };
}
