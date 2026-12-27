/**
 * Source avec une saison en cours : classement et statistiques, toujours calculés à partir des matchs joués.
 * Commune à la carrière et à l'aperçu.
 */
import { Source } from './source.js';
import { classer } from '../../saison/classement.js';

export class SourceSaison extends Source {
  memo(cle, f) {
    if (!this.index.has(cle)) this.index.set(cle, f());
    return this.index.get(cle);
  }
  /** Lignes des matchs joués, par joueur, dans une compétition. */
  lignesJoueurs(comp) {
    return this.memo(`lignes${comp}`, () => {
      const r = new Map();
      for (const m of this.matchs)
        if (m.comp === comp && m.score)
          m.cr.equipes.forEach((e, camp) =>
            e.joueurs.forEach((x) => {
              if (!r.has(x.id)) r.set(x.id, []);
              r.get(x.id).push({ m, x, camp });
            }),
          );
      return r;
    });
  }
  /** Compétitions où chercher les matchs d'un joueur. */
  competitionsDuJoueur() {
    return this.competitions;
  }
  matchsJoueur(id) {
    return this.competitionsDuJoueur(id)
      .flatMap((c) => this.lignesJoueurs(c.id).get(id) || [])
      .sort((a, b) => (a.m.date < b.m.date ? -1 : 1));
  }
  statsJoueur(id, { comp } = {}) {
    const l = this.matchsJoueur(id).filter((y) => !comp || y.m.comp === comp);
    if (!l.length) return null;
    const s = { matchs: l.length, titulaire: 0, minutes: 0, buts: 0, passes: 0, jaunes: 0, rouges: 0 };
    for (const { x } of l) {
      s.titulaire += x.debut ? 0 : 1;
      s.minutes += Math.max(0, (x.fin ?? 90) - x.debut);
      s.buts += x.buts;
      s.passes += x.passesD;
      s.jaunes += x.jaunes;
      s.rouges += x.rouge ? 1 : 0;
    }
    return s;
  }
  classement(comp, { journee, lieu } = {}) {
    return this.memo(`cl${comp}|${journee}|${lieu}`, () => {
      const c = this.competition(comp);
      if (!c || c.type !== 'championnat') return null;
      return classer(
        c.clubs,
        this.matchs.filter((m) => m.comp === comp && (!journee || m.journee <= journee)),
        { points: c.points, departage: c.departage, lieu },
      );
    });
  }
  statsClub(clubId, { comp, lieu, debut, fin } = {}) {
    const l = this.resultats(clubId).filter(
      (m) =>
        (!comp || m.comp === comp) &&
        (!lieu || (m.dom === clubId) === (lieu === 'dom')) &&
        (!debut || m.date >= debut) &&
        (!fin || m.date <= fin),
    );
    if (!l.length) return null;
    const s = {
      mj: l.length,
      v: 0,
      n: 0,
      d: 0,
      bp: 0,
      bc: 0,
      inviole: 0,
      possession: 0,
      tirs: 0,
      cadres: 0,
      passes: 0,
      reussies: 0,
      formations: {},
    };
    for (const m of l) {
      const i = m.dom === clubId ? 0 : 1,
        e = m.cr.equipes[i].stats;
      s[this.issue(m, clubId).toLowerCase()]++;
      s.bp += m.score[i];
      s.bc += m.score[1 - i];
      if (!m.score[1 - i]) s.inviole++;
      for (const k of ['possession', 'tirs', 'cadres', 'passes', 'reussies']) s[k] += e[k];
      const f = m.cr.formations?.[i];
      if (f) s.formations[f] = (s.formations[f] || 0) + 1;
    }
    s.possession = Math.round(s.possession / l.length);
    return s;
  }
  /** cle : buts, passes, minutes, ou decisif (buts et passes décisives, sinon le temps de jeu). */
  meilleurs(cle, { comp, clubId, pays, niveau, n = 5 } = {}) {
    const comps = this.competitions.filter(
        (c) => (!comp || c.id === comp) && (!pays || c.pays === pays) && (!niveau || c.niveau === Number(niveau)),
      ),
      parComp = new Map(comps.map((c) => [c.id, this.lignesJoueurs(c.id)])),
      r = [];
    for (const j of this.joueurs) {
      if (clubId && j.clubId !== clubId) continue;
      const l = [...parComp.values()].flatMap((x) => x.get(j.id) || []);
      if (!l.length) continue;
      const v = l.reduce(
        (s, { x }) =>
          s +
          (cle === 'buts'
            ? x.buts
            : cle === 'passes'
              ? x.passesD
              : cle === 'decisif'
                ? x.buts * 3 + x.passesD * 2 + ((x.fin ?? 90) - x.debut) / 1000
                : (x.fin ?? 90) - x.debut),
        0,
      );
      r.push({
        ...{ j, matchs: l.length, v },
        buts: l.reduce((t, { x }) => t + x.buts, 0),
        passes: l.reduce((t, { x }) => t + x.passesD, 0),
      });
    }
    return r
      .filter((x) => x.v > 0)
      .sort((a, b) => b.v - a.v || a.matchs - b.matchs || (a.j.id < b.j.id ? -1 : 1))
      .slice(0, n);
  }
}
