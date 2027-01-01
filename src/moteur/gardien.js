/** Placement, plongeons, arrêts et sorties du gardien. */
import { CONFIG as C } from './config.js';
import { CY, clamp, lerp, hyp, segDist } from './outils.js';

export const Gardien = (Base) =>
  class extends Base {
    punch(g) {
      /* poings : loin de l'axe, vers l'extérieur */
      const b = this.b,
        R = this.R,
        s = (b.y >= CY ? 1 : -1) * (R() < 0.8 ? 1 : -1);
      g.jump = this.t;
      b.vx = this.dir[g.team] * (7 + R() * 5);
      b.vy = s * (3 + R() * 6);
      b.vz = 3 + R() * 2.5;
      b.curl = 0;
      b.last = g;
      b.pass = null;
      b.shot = null;
      b.off = null;
      g.noTouch = this.t + 0.7;
      this.loose(g);
    }
    keeperTouch(g, d, v) {
      const b = this.b,
        R = this.R;
      g.noTouch = this.t + 0.3;
      if (b.shot) {
        const s = b.shot,
          ft = this.t - s.t,
          p = clamp(
            (this.direction ? C.keeper.club : C.keeper.base) +
              g.ref * C.keeper.reflex -
              Math.max(0, v - 20) * 0.014 -
              (ft < 0.35 ? 0.16 : 0) -
              d * 0.16 +
              (s.head ? 0.05 : 0),
            0.1,
            0.97,
          );
        if (R() > p) {
          g.noTouch = this.t + 1;
          if (R() < 0.3) {
            const k = 0.8;
            b.vx *= k;
            b.vy *= k;
            this.newPath();
          }
          return;
        }
        if (s.on && !s.cnt) {
          s.cnt = true;
          s.p.s.on++;
          this.T[s.p.team].s.on++;
          g.s.save++;
        }
        const full = s.dive === 'full',
          high = b.z > 1.75,
          off = b.off;
        if (!full && d < 0.85 && v < 25 && R() < 0.5 + g.ref * 0.015) {
          this.own(g, true);
          return;
        }
        this.repousser(s.p.team);
        const gx = -this.dir[g.team];
        b.shot = null;
        b.pass = null;
        b.last = g;
        b.curl = 0;
        g.noTouch = this.t + 0.7;
        if (high && R() < 0.6) {
          b.z = Math.max(b.z, 2.35);
          b.vz = 4.5 + R() * 2;
          b.vx = gx * Math.max(5, v * 0.35);
          b.vy *= 0.5;
          this.loose(g);
          return;
        } /* claquette au-dessus */
        if (full && Math.abs(b.y - CY) > 1.7 && R() < 0.78) {
          const o = Math.sign(b.y - CY);
          b.vx = gx * (3 + R() * 3);
          b.vy = o * (9 + R() * 4);
          b.vz = R() * 2;
          this.loose(g);
          b.off = off;
          return;
        } /* main ferme autour du poteau */
        const side = Math.sign(b.y - g.y) || 1,
          sp = v * (0.22 + R() * 0.2);
        /* un bon gardien écarte le ballon de l'axe */
        b.vx = this.dir[g.team] * sp * (-0.45 + R() * 1.15);
        b.vy = side * sp * (0.7 + R() * 0.7 + (g.ref - 14) * 0.05);
        b.vz = R() * 2.5;
        b.curl = 0;
        b.last = g;
        b.shot = null;
        b.pass = null;
        g.noTouch = this.t + 0.7;
        this.loose(g);
        return;
      }
      if (b.pass && b.pass.team !== g.team && b.z > 1.2) {
        let n = 0;
        for (const o of this.opps(g)) if (hyp(o.x - b.x, o.y - b.y) < 1.8) n++;
        if (R() < n * 0.3 + (v > 19 ? 0.2 : 0) - (g.sor - 15) * 0.04) {
          this.punch(g);
          return;
        }
        g.jump = this.t;
      }
      if (b.pass && b.pass.team === g.team && b.last && b.last.team === g.team && b.z < 0.9) {
        this.control(g, d, v);
        return;
      }
      if (b.z > 1.4 && R() > 0.72 + g.sor * 0.015) {
        b.vx = this.dir[g.team] * (4 + R() * 6);
        b.vy = (Math.sign(b.y - CY) || 1) * (2 + R() * 6);
        this.deflect(g, 0.9, 0.3);
        return;
      }
      if (b.pass && b.pass.team !== g.team && v > 17 && R() < 0.3) {
        b.vx = this.dir[g.team] * Math.abs(b.vx);
        this.deflect(g, 0.4, 0.5);
        return;
      }
      this.own(g, true);
    }
    keeperPlace(p, T) {
      const b = this.b,
        bx = this.fx(p.team, b.x),
        by = this.fy(p.team, b.y),
        d = hyp(bx, by - CY) || 1;
      let r = clamp(d < 38 ? 0.11 * d : 0.16 * d, 0.9, 14);
      const c = b.owner;
      if (c && c.team !== p.team && d < 24) {
        let free = true;
        for (const q of this.mates(p))
          if (!q.gk && segDist(q.x, q.y, b.x, b.y, this.fx(p.team, 0), CY) < 2.2) free = false;
        if (free) r = d * 0.42;
      }
      if (this.poss === p.team && d > 25) r = clamp(d * 0.2, 5, 17);
      r *= p.e.avance;
      return { x: clamp((bx / d) * r, 0.5, 18), y: clamp(CY + ((by - CY) / d) * r, CY - 6, CY + 6) };
    }

    steerKeeper(p, T) {
      const b = this.b,
        s = b.shot;
      p.dvx = p.dvx || 0;
      if (s && s.p.team !== p.team) {
        if (this.t - s.t < (s.pen ? 0 : C.keeper.react)) {
          p.sp = 0;
          return;
        }
        if (!s.dove) {
          s.dove = true;
          if (!b.path) this.newPath();
          let q = null,
            bd = 1e9;
          const n = b.path.length,
            off = this.t - b.pathT;
          for (let k = 0; k < n; k++) {
            if (k * 0.1 < off) continue;
            const z = b.path[k],
              z2 = b.path[Math.min(n - 1, k + 1)];
            for (let j = 0; j < 4; j++) {
              const X = lerp(z.x, z2.x, j / 4),
                Y = lerp(z.y, z2.y, j / 4);
              if (this.fx(p.team, X) < -0.2) continue;
              const d = hyp(X - p.x, Y - p.y) - ((k + j / 4) * 0.1 - off) * 1.5;
              if (d < bd) {
                bd = d;
                q = { x: X, y: Y, t: (k + j / 4) * 0.1 - off };
              }
            }
          }
          if (s.pen) {
            if (s.soft && this.R() < 0.15) {
              p.sp = 0;
              return;
            }
            /* le gardien part avant la frappe : il devine un côté, un peu mieux s'il a de bons réflexes */
            const g = this.R() < C.penalty.lecture + p.ref * 0.004 ? Math.sign(q.y - CY) : -Math.sign(q.y - CY);
            q = { x: p.x, y: CY + (g || 1) * (1.6 + this.R() * 1.3), t: 0.4 };
          }
          if (q) {
            const dx = q.x - p.x,
              dy = q.y - p.y,
              d = hyp(dx, dy);
            if (d > 0.3) {
              const v = Math.min(C.keeper.dive + p.ref * 0.05, d / Math.max(0.12, q.t));
              p.dvx = (dx / d) * v;
              p.dvy = (dy / d) * v;
              const lat = Math.abs(dy);
              s.dive = d < 0.7 ? 'set' : lat < 1.5 ? 'low' : 'full';
              p.dive = this.t + clamp(Math.min(q.t, d / v), 0.1, 0.6);
              if (s.dive !== 'set') p.down = p.dive + (s.dive === 'full' ? 0.75 : 0.35);
              p.tx = q.x;
              p.ty = q.y;
              p.sp = 2;
            }
          }
        } else if (this.t > (p.dive || 0)) p.sp = 0;
        return;
      }
      const q = this.place(p),
        X = this.fx(p.team, q.x),
        Y = this.fy(p.team, q.y),
        d = hyp(X - p.x, Y - p.y),
        db = hyp(b.x - p.x, b.y - p.y);
      p.tx = X;
      p.ty = Y;
      if (d < 0.25) p.moving = false;
      else if (d > (db < 35 ? 0.5 : 1.6)) p.moving = true;
      p.sp = p.moving ? (db < 35 ? Math.min(6.5, 0.6 + d * 1.8) : Math.min(3.6, 0.7 + d * 0.6)) : 0;
    }
  };
