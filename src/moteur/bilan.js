/** Notes, statistiques et lecture pour l’affichage. */
import { L, clamp, hyp } from './outils.js';

export const Bilan = (Base) =>
  class extends Base {
    /* ================= LECTURE POUR L'AFFICHAGE ET BILAN ================= */
    focus() {
      const b = this.b;
      if (this.phase !== 'play') return [null, null];
      if (this.mode === 'dead') return [this.rs ? this.rs.taker : null, null];
      const a = b.owner || (b.pass ? b.pass.to : b.last);
      if (!a) return [null, null];
      const D = this.T[1 - a.team];
      let q = D.chaser || D.press[0];
      if (!q) {
        let m = 1e9;
        for (const o of D.ps) {
          const d = hyp(o.x - a.x, o.y - a.y);
          if (d < m) {
            m = d;
            q = o;
          }
        }
      }
      return [a, q || null];
    }
    rate(p) {
      const s = p.s,
        T = this.T[p.team],
        mn = Math.max(8, (s.min1 === null ? this.terme : s.min1) - s.min0),
        k = mn / 90;
      let r =
        6.1 +
        s.goal * 1.05 +
        s.assist * 0.7 +
        s.key * 0.13 +
        s.on * 0.1 +
        s.tack * 0.1 +
        s.inter * 0.06 +
        (s.ok * 0.02 - (s.pass - s.ok) * 0.045) -
        s.lost * 0.012 +
        s.save * 0.22 -
        s.foul * 0.06 -
        (p.yellow ? 0.2 : 0) -
        (p.red ? 1.2 : 0) -
        s.shot * 0.02;
      if (['GK', 'CB', 'FB', 'DM'].includes(p.kind))
        r += (this.score[1 - p.team] === 0 ? 0.5 : -0.17 * this.score[1 - p.team]) * k;
      const df = this.score[p.team] - this.score[1 - p.team];
      r += clamp(df, -2, 2) * 0.14 * k;
      return clamp(Math.round(r * 10) / 10, 3, 10);
    }
    finish() {
      for (const T of this.T) for (const p of T.all) p.rating = this.rate(p);
      this.best = this.T.flatMap((T) => T.all).sort((a, b) => b.rating - a.rating || b.s.goal - a.s.goal)[0];
    }
    summary() {
      const q = this.T.map((T) => T.s.poss),
        z = q[0] + q[1] || 1;
      return {
        score: this.score,
        goals: this.goals,
        prolongation: this.half > 2,
        tab: this.tab ? this.tab.tirs.map((l) => l.filter(Boolean).length) : null,
        formations: this.T.map((T) => T.formations),
        best: this.best,
        teams: this.T.map((T, i) => ({
          name: T.name,
          stats: Object.assign({}, T.s, { possPct: Math.round((q[i] / z) * 100) }),
          players: T.all,
        })),
      };
    }
  };
