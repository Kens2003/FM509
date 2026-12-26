/** Exécution des passes, dégagements et tirs. */
import { CONFIG as C } from './config.js';
import { L, W, CY, G, clamp, hyp, angDiff, segDist } from './outils.js';
import { launch } from './ballon.js';
import { xgF } from './evaluation.js';

export const Gestes = (Base) =>
  class extends Base {
    /* ================= GESTES : la technique règle la précision ================= */
    footPenalty(p, X, Y) {
      if (p.pied === 'B') return 1.05;
      const a = angDiff(p.face, Math.atan2(Y - p.y, X - p.x));
      return (p.pied === 'D' ? a > 0.5 : a < -0.5) ? 1.22 : 1;
    }
    doPass(p, o, dead) {
      const b = this.b,
        T = this.T[p.team],
        v = hyp(p.vx, p.vy);
      p.s.pass++;
      T.s.pass++;
      const X0 = o.tx - b.x,
        Y0 = o.ty - b.y,
        d = hyp(X0, Y0) || 1,
        s =
          (C.pass.sigma + C.pass.sigmaSkill * (1 - p.pas / 20)) *
          (1 + 0.8 * p.press + 0.045 * v + 0.5 * (1 - p.st)) *
          this.footPenalty(p, o.tx, o.ty) *
          (o.loft ? 1.25 : 1) *
          (dead ? 0.8 : 1) *
          (this.t < p.flair ? 0.6 : 1);
      const a = Math.atan2(Y0, X0) + this.gauss() * s,
        k = 1 + this.gauss() * s * 1.3;
      if (o.loft) {
        const D = d * k,
          t = p.team,
          cr = o.kind === 'cross',
          x = this.fx(t, b.x),
          w = this.fy(t, b.y) < CY ? -1 : 1;
        let X = b.x + Math.cos(a) * D,
          Y = b.y + Math.sin(a) * D,
          Z = cr ? 1.9 : 0,
          F = o.T,
          cu = cr ? (this.R() < 0.5 ? 3.5 : -3.5) : d > 30 ? (this.R() - 0.5) * 4 : 0;
        if (cr && x > 82 && this.R() < 0.1) {
          X = this.fx(t, L + 0.4);
          Y = this.fy(t, CY - w * 2.9 + this.gauss() * 0.9);
          Z = 1.3 + this.R() * 1.2;
          F = hyp(X - b.x, Y - b.y) / 18;
        } /* centre-tir */
        const q = launch(b, X, Y, Z, F, cu);
        this.kick(p, q.vx, q.vy, q.vz, cu);
      } else this.kick(p, Math.cos(a) * o.v0 * k, Math.sin(a) * o.v0 * k, 0, 0);
      this.regPass(p, o.m, o.tx, o.ty, o.T, o.kind, dead === 'throw' || dead === 'goalkick' || dead === 'corner');
      this.b.pass.sw = o.sw;
      /* une-deux : la course suit la passe */
      const x = this.fx(p.team, p.x);
      if (
        !dead &&
        !p.gk &&
        o.d < 18 &&
        x > 42 &&
        p.kind !== 'CB' &&
        p.kind !== 'DM' &&
        p.res > 0.35 &&
        !T.tok.some((q) => q.type === 'depth') &&
        this.fx(p.team, o.tx) > x - 3 &&
        this.R() < 0.2 * (p.k.give || 0.7)
      ) {
        T.tok.push({
          p,
          type: 'depth',
          t0: this.t,
          until: this.t + 3,
          y: clamp(this.fy(p.team, p.y) + (this.fy(p.team, p.y) < CY ? 3 : -3), 6, 62),
        });
        T.nextDepth = this.t + 3;
        p.wake = true;
      }
    }
    regPass(p, m, X, Y, T, kind, noOff) {
      const b = this.b,
        t = p.team;
      b.pass = { from: p, to: m, team: t, x: X, y: Y, t: this.t, eta: this.t + T, kind };
      m.meet = null;
      m.wake = true;
      if (!noOff) {
        const xs = this.T[1 - t].ps.map((q) => this.fx(t, q.x)).sort((a, z) => z - a),
          l = Math.max(52.5, xs[1] || 0, this.fx(t, p.x));
        const s = new Set();
        for (const q of this.mates(p)) if (q !== p && this.fx(t, q.x) > l + 0.15) s.add(q.id);
        b.off = s.size ? s : null;
      }
      for (const q of this.opps(p)) if (hyp(q.x - X, q.y - Y) < 9) q.wake = true;
    }
    clear(p) {
      const t = p.team,
        y = this.fy(t, p.y),
        a = (y < CY ? -1 : 1) * (0.25 + this.R() * 0.6),
        T = 1.7 + this.R() * 0.6,
        v = 15 + this.R() * 6;
      this.kick(p, Math.cos(a) * v * this.dir[t], Math.sin(a) * v * this.dir[t], 0.5 * G * T, 0);
      const m = this.mates(p).filter((q) => ['ST', 'W'].includes(q.kind));
      if (m.length) {
        p.s.pass++;
        this.T[t].s.pass++;
        const q = m[(this.R() * m.length) | 0];
        this.regPass(p, q, this.b.x + this.b.vx * T, this.b.y + this.b.vy * T, T, 'clear');
      }
    }
    shoot(p, m) {
      const b = this.b,
        t = p.team,
        T = this.T[t],
        R = this.R,
        x = this.fx(t, b.x),
        y = this.fy(t, b.y),
        d = hyp(L - x, y - CY),
        g = this.gk(1 - t),
        z0 = m.head ? b.z : 0;
      let cone = 0;
      for (const o of this.opps(p)) {
        if (o.gk) continue;
        const ox = this.fx(t, o.x);
        if (ox > x && segDist(ox, this.fy(t, o.y), x, y, L, CY) < 0.5 + 2.6 * clamp((ox - x) / (L - x + 0.01), 0, 1))
          cone += ox - x < 8 ? 1 : 0.6;
      }
      const xg = m.pen
        ? 0.76
        : xgF(x, y) * Math.pow(0.8, m.fk ? 1 : cone) * (1 - 0.3 * p.press) * (m.head ? 0.55 : 1) * (m.back ? 0.6 : 1);
      p.s.shot++;
      T.s.shot++;
      this.menaces[t].push(this.lastPass ? this.fy(1 - t, this.lastPass.from.y) : this.fy(1 - t, b.y));
      p.s.xg += xg;
      T.s.xg += xg;
      if (d > 17.5 && !m.pen) T.s.far++;
      if (this.lastPass && this.lastPass.to === p && this.t - this.lastPass.t < 6) this.lastPass.from.s.key++;
      const sk = m.pen ? 17 : m.head ? p.tet : d > 18 ? p.loi : p.tir,
        v = hyp(p.vx, p.vy),
        wp = m.head ? 1.5 : this.footPenalty(p, this.fx(t, L), CY);
      const sig =
        (C.shot.sigma + C.shot.sigmaSkill * (1 - sk / 20)) *
        (m.pen ? 0.7 : (1 + 0.7 * p.press + 0.03 * v + 0.3 * (1 - p.st)) * wp);
      const gd = g ? hyp(this.fx(t, g.x) - x, this.fy(t, g.y) - y) : 99,
        chip =
          !m.head &&
          !m.pen &&
          !m.fk &&
          g &&
          this.fx(t, g.x) < L - 3.5 &&
          gd > 3.5 &&
          gd < 13 &&
          d > 9 &&
          p.tec > 14 &&
          R() < (this.t < p.flair ? 0.7 : 0.25),
        pan = m.pen && p.tec > 17 && R() < 0.08;
      const gy = g ? this.fy(t, g.y) : CY,
        side = (gy > CY + 0.4 ? -1 : gy < CY - 0.4 ? 1 : R() < 0.5 ? -1 : 1) * (R() < 0.78 ? 1 : -1),
        ay = pan ? CY + this.gauss() * 0.3 : CY + side * (1.7 + R() * 1.5),
        ah = m.head ? 0.4 + R() * 1.3 : 0.3 + R() * R() * 2;
      const sp = pan
          ? 11.5
          : chip
            ? hyp(L - x, y - CY) / 1.35
            : m.head
              ? (11 + p.tet * 0.3) * (m.back ? 0.75 : 1)
              : m.pen
                ? 23 + R() * 3
                : clamp(20 + sk * 0.4 + this.gauss() * 1.6, 17, 30),
        D = hyp(L - x, ay - y),
        F = D / sp,
        cu = !m.head && !m.pen && (p.tr.curl || m.fk) && d > 15 ? (y < CY ? 1 : -1) * (p.pied === 'G' ? -1 : 1) * 6 : 0;
      const cs = chip || pan ? 0 : p.tr.curl && y < CY ? 6 : m.fk ? cu : 0,
        zz = b.z;
      if (!m.head) b.z = 0;
      const q = launch(
        b,
        this.fx(t, L),
        this.fy(t, ay),
        m.fk && d < 27 ? 1.2 + R() * 1.1 : pan ? 1.3 : chip ? 0.5 : ah,
        F * (1 + 0.004 * D),
        cs,
      );
      b.z = zz;
      const e = this.gauss() * sig * (m.back ? 1.4 : 1) * (this.t < p.flair ? 0.75 : 1),
        ce = Math.cos(e),
        se = Math.sin(e),
        vz = q.vz + this.gauss() * sig * sp * 0.62;
      this.kick(p, q.vx * ce - q.vy * se, q.vx * se + q.vy * ce, Math.max(vz, m.head ? -4 : 0.2), cs);
      if (m.head) {
        b.z = z0;
        this.newPath();
      }
      let on = false;
      for (const q of b.path) {
        const X = this.fx(t, q.x);
        if (X >= L) {
          on = Math.abs(q.y - CY) < 3.75 && q.z < 2.5;
          break;
        }
      }
      b.shot = this.lastShot = {
        p,
        t: this.t,
        xg,
        on,
        head: !!m.head,
        pen: !!m.pen,
        fk: !!m.fk,
        soft: pan,
        cnt: false,
      };
      const xs = this.T[1 - t].ps.map((q) => this.fx(t, q.x)).sort((q, z) => z - q),
        l = Math.max(52.5, xs[1] || 0, x);
      const s = new Set();
      for (const q of this.mates(p)) if (q !== p && this.fx(t, q.x) > l + 0.3) s.add(q.id);
      b.off = s.size && !m.pen ? s : null;
      if (g) g.wake = true;
    }
  };
