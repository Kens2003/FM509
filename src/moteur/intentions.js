/** Une seule intention à la fois, et ajustement de la place. */
import { CONFIG as C } from './config.js';
import { W, clamp, lerp, hyp, hash01, segDist } from './outils.js';
import { valF } from './evaluation.js';

export const Intentions = (Base) =>
  class extends Base {
    /* ================= UNE SEULE INTENTION ================= */
    think(p) {
      const b = this.b,
        T = this.T[p.team],
        att = this.poss === p.team;
      this.rollDice(p);
      let i;
      if (b.owner === p) i = 'carry';
      else if (b.pass && b.pass.to === p) i = 'receive';
      else if (T.chaser === p) i = 'chase';
      else if (T.press.includes(p)) i = 'press';
      else if (T.tok.some((k) => k.p === p)) i = 'run';
      else if (T.marks.some((m) => m.p === p)) i = 'mark';
      else i = 'place';
      if (p.gk && !['carry', 'receive', 'chase'].includes(i)) i = 'keep';
      if (i !== p.intent) {
        const soft =
          p.intent === 'mark' &&
          !att &&
          i === 'place' &&
          this.t - p.since < C.engage.min &&
          p.lastMark &&
          this.pl.includes(p.lastMark);
        if (soft) i = 'mark';
        else {
          p.intent = i;
          p.since = this.t;
          if (i === 'place') p.adjT = -9;
        }
      }
      if (i === 'carry') this.decide(p);
      else if (i === 'place') this.adjust(p);
      else if (i === 'mark') {
        const m = T.marks.find((m) => m.p === p);
        if (m) p.lastMark = m.o;
      }
    }
    rollDice(p) {
      const d = p.dice;
      if (this.t < d.until) return;
      const R = this.R,
        cool = (p.tec + p.vis) / 40;
      d.until = this.t + C.dice.period * (0.75 + R() * 0.5);
      d.s = (R() * 1e9) | 0;
      d.lucid = R() < 0.5 + p.vis * 0.024 - (1 - p.st) * 0.2;
      d.vision = R() < 0.35 + p.vis * 0.032;
      d.cool = R() < 0.3 + cool * 0.65;
      if (!p.gk && R() < (p.tec - 14.5) * C.flair) p.flair = this.t + 12; /* quelques fulgurances, rares et brèves */
      if (!p.gk) this.songer(p);
    }
    /* petit ajustement autour de la place */
    adjust(p) {
      if (this.t - p.adjT < C.engage.min) return;
      const T = this.T[p.team],
        t = p.team,
        b = this.b,
        pl = this.place(p);
      p.adjT = this.t;
      const Rm = (p.pl.r || C.radius[p.kind]) * p.e.rayon,
        att = this.poss === t,
        op = this.opps(p).map((o) => {
          const s = this.see(p, o);
          return { x: this.fx(t, s.x), y: this.fy(t, s.y), gk: o.gk };
        });
      const c = b.owner || (b.pass && b.pass.to),
        bx = this.fx(t, c ? c.x : b.x),
        by = this.fy(t, c ? c.y : b.y);
      if (!att) {
        /* sans ballon : un léger pas vers l'adversaire de la zone, côté but */
        let best = null,
          bd = Rm + 2;
        for (const o of op) {
          if (o.gk) continue;
          const d = hyp(o.x - pl.x, o.y - pl.y);
          if (d < bd && o.x > pl.x - 5) {
            bd = d;
            best = o;
          }
        }
        let nx = 0,
          ny = 0;
        if (best) {
          const k = p.kind === 'CB' ? 0.3 : 0.5;
          nx = clamp(best.x - 1.5 - pl.x, -1.8, p.kind === 'CB' || p.kind === 'FB' ? 1 : 4) * k;
          ny = clamp(lerp(best.y, by, 0.15) - pl.y, -Rm, Rm) * k;
        }
        if (hyp(nx - p.adj.x, ny - p.adj.y) > 1) p.adj = { x: nx, y: ny };
        return;
      }
      const ma = this.mates(p)
          .filter((q) => q !== p && !q.gk)
          .map((q) => ({ x: this.fx(t, q.x), y: this.fy(t, q.y) })),
        sup = T.sup.includes(p),
        bp = b.pass;
      const score = (ax, ay) => {
        const x = pl.x + ax,
          y = pl.y + ay;
        if (x < 3 || x > 102 || y < 2.5 || y > W - 2.5) return -9;
        let s = 0,
          lane = 9,
          near = 9;
        const far = hyp(x - bx, y - by);
        for (const o of op) {
          const d = hyp(o.x - x, o.y - y);
          if (d < near) near = d;
          if (!o.gk) {
            const q = segDist(o.x, o.y, bx, by, x, y);
            if (q < lane) lane = q;
          }
        }
        s += clamp((lane - 0.8) / 3.2, 0, 1) * (far < 35 ? 1 : 0.5) + clamp(near / 8, 0, 1) * 0.7;
        for (const m of ma) {
          const d = hyp(m.x - x, m.y - y);
          if (d < 10) s -= (1 - d / 10) * 0.7;
        }
        if (sup) s -= (clamp(Math.abs(far - 16) - 4, 0, 12) / 12) * 0.6;
        if (x > T.offl - 0.4) s -= 1.5;
        if (bp && segDist(x, y, this.fx(t, b.x), this.fy(t, b.y), this.fx(t, bp.x), this.fy(t, bp.y)) < 2) s -= 0.4;
        return s + valF(x, y) * 2.2 - ((ax * ax + ay * ay) / (Rm * Rm)) * 0.35 + 1;
      };
      const cur = score(p.adj.x, p.adj.y);
      let bs = -9,
        bA = null;
      const a0 = hash01(p.id, this.n) * 0.78;
      for (let k = 0; k < 10; k++) {
        const r = k === 0 ? 0 : k % 2 ? Rm * 0.9 : Rm * 0.5,
          a = a0 + k * 0.698,
          ax = Math.cos(a) * r,
          ay = Math.sin(a) * r,
          s = score(ax, ay);
        if (s > bs) {
          bs = s;
          bA = { x: ax, y: ay };
        }
      }
      if (bs > Math.max(0.1, cur) * C.engage.gain + 0.06) p.adj = bA;
    }
  };
