/** Déplacement des corps, contacts, conduite et trajectoire du ballon. */
import { CONFIG as C } from './config.js';
import { L, W, CY, clamp, hyp, angDiff } from './outils.js';
import { stepBall } from './ballon.js';
import { ttr } from './evaluation.js';

export const Physique = (Base) =>
  class extends Base {
    /* ================= PHYSIQUE ================= */
    movePlayer(p, dt) {
      const b = this.b;
      let dx = p.tx - p.x,
        dy = p.ty - p.y,
        d = hyp(dx, dy),
        sp = p.sp;
      if (this.t < p.stun) sp = Math.min(sp, 0.8);
      p.vm = p.vm0 * (0.9 + 0.1 * p.st);
      let lim = p.vm * (p.res < 0.08 ? 0.74 : 1);
      if (b.owner === p) lim *= p.tr.turbo ? 0.97 : 0.85 + 0.11 * clamp((p.dri - 8) / 12, 0, 1);
      sp = Math.min(sp, lim, d * 2.4);
      let wx = 0,
        wy = 0;
      if (d > 0.05) {
        wx = (dx / d) * sp;
        wy = (dy / d) * sp;
      }
      /* au contact, il ne pousse pas dans l'autre : il glisse le long du corps et s'écarte en douceur */
      let near = false;
      const D = C.body.dist;
      for (const q of this.pl) {
        if (q === p) continue;
        const ex = q.x - p.x;
        if (ex > D + 0.5 || ex < -D - 0.5) continue;
        const ey = q.y - p.y,
          e = hyp(ex, ey);
        if (e > D + 0.5 || e < 0.01) continue;
        near = true;
        const nx = ex / e,
          ny = ey / e,
          k = clamp((D + 0.5 - e) / 0.5, 0, 1),
          a = (wx - q.vx) * nx + (wy - q.vy) * ny;
        if (a > 0) {
          wx -= nx * a * k;
          wy -= ny * a * k;
        }
        if (e < D) {
          const o = (D - e) * 1.6;
          wx -= nx * o;
          wy -= ny * o;
        }
      }
      if (near && p.wx !== undefined) {
        wx = p.wx + (wx - p.wx) * 0.22;
        wy = p.wy + (wy - p.wy) * 0.22;
      }
      p.wx = wx;
      p.wy = wy; // volonté lissée au contact
      const v = hyp(p.vx, p.vy);
      if (v < 0.4) {
        const a = p.am * dt,
          ex = wx - p.vx,
          ey = wy - p.vy,
          e = hyp(ex, ey),
          k = e > a ? a / e : 1;
        p.vx += ex * k;
        p.vy += ey * k;
      } else {
        const ux = p.vx / v,
          uy = p.vy / v,
          ex = wx - p.vx,
          ey = wy - p.vy;
        let f = ex * ux + ey * uy,
          s = -ex * uy + ey * ux;
        const am = p.am * (1.12 - (0.8 * v) / p.vm),
          tr = this.t < p.dive ? 14 : 5.2;
        f = clamp(f, -5.5 * dt, Math.max(0.4, am) * dt);
        s = clamp(s, -tr * dt, tr * dt);
        p.vx += f * ux - s * uy;
        p.vy += f * uy + s * ux;
      }
      if (this.t < p.dive) {
        p.vx = p.dvx;
        p.vy = p.dvy;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x, -2.5, L + 2.5);
      p.y = clamp(p.y, -2.5, W + 2.5);
      const v2 = hyp(p.vx, p.vy);
      p.s.dist += v2 * dt;
      p.fm = p.fm ? v2 > 2.2 : v2 > 3.3;
      const nearB = b.owner !== p && hyp(b.x - p.x, b.y - p.y) < 0.9;
      const fa =
        p.fm || (b.owner === p && v2 > 0.8)
          ? Math.atan2(p.vy, p.vx)
          : p.act && p.act.opt.tx !== undefined
            ? Math.atan2(p.act.opt.ty - p.y, p.act.opt.tx - p.x)
            : b.owner === p
              ? p.look !== undefined
                ? p.look
                : p.face
              : nearB
                ? p.face
                : Math.atan2(b.y - p.y, b.x - p.x);
      p.face += clamp(angDiff(p.face, fa) * 0.24, -6.5 * dt, 6.5 * dt);
      const q = v2 / p.vm;
      p.res = clamp(
        p.res +
          (q > 0.75 ? -(q - 0.55) / 4.2 : q < 0.45 ? (0.6 - q) / 11 : 0) *
            dt *
            (q > 0.75 ? 1.3 - p.end * 0.025 : 0.5 + p.end * 0.035),
        0,
        1,
      );
      p.st = clamp(
        p.st - ((dt * C.time.chrono) / C.time.sim / 5400) * (0.62 - p.end * 0.017) * (0.6 + q * 1.3),
        0.2,
        1,
      );
      const h = p.h[(p.hi = (p.hi + 1) % 8)] || (p.h[p.hi] = {});
      h.x = p.x;
      h.y = p.y;
      h.vx = p.vx;
      h.vy = p.vy;
    }
    separate() {
      const a = this.pl;
      for (let i = 0; i < a.length; i++)
        for (let j = i + 1; j < a.length; j++) {
          const D = C.body.dist,
            p = a[i],
            q = a[j],
            dx = q.x - p.x;
          if (dx > D || dx < -D) continue;
          const dy = q.y - p.y,
            d = hyp(dx, dy);
          if (d >= D || d < 0.01) continue;
          const nx = dx / d,
            ny = dy / d,
            r = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          /* on absorbe la vitesse d'approche (épaule contre épaule) au lieu de repousser les positions */
          if (r < -1.2) {
            const r2 = (r + 1.2) * 0.4,
              m = p.def + 6,
              n = q.def + 6,
              w = n / (m + n);
            p.vx += nx * r2 * w;
            p.vy += ny * r2 * w;
            q.vx -= nx * r2 * (1 - w);
            q.vy -= ny * r2 * (1 - w);
          }
          const o = D * 0.55 - d;
          if (o > 0) {
            const v = Math.min(o * 0.05, 0.012);
            p.x -= nx * v;
            p.y -= ny * v;
            q.x += nx * v;
            q.y += ny * v;
          }
        }
    }
    stepLeavers(dt) {
      for (const p of this.leavers) {
        p.px = p.x;
        p.py = p.y;
        const ty = p.y < CY ? -5 : W + 5,
          s = Math.sign(ty - p.y);
        p.y += s * 2.6 * dt;
        p.face = s > 0 ? 1.57 : -1.57;
      }
      this.leavers = this.leavers.filter((p) => p.y > -3 && p.y < W + 3);
    }
    /* petites touches devant le porteur */
    dribble(p) {
      const b = this.b,
        d = hyp(b.x - p.x, b.y - p.y);
      if (d > 2.9) {
        this.loose(p);
        return;
      }
      if (this.t < b.next || d > 1.35 || b.z > 0.7) return;
      const v = hyp(p.vx, p.vy);
      if (v < 0.7) {
        const X = clamp(p.x + Math.cos(p.face) * 0.55, 0.5, L - 0.5),
          Y = clamp(p.y + Math.sin(p.face) * 0.55, 0.5, W - 0.5),
          e = hyp(X - b.x, Y - b.y);
        if (e < 0.2) {
          b.vx = b.vy = 0;
          b.next = this.t + 0.1;
        } else {
          b.vx = (X - b.x) / 0.28;
          b.vy = (Y - b.y) / 0.28;
          b.next = this.t + 0.25;
        }
        b.z = b.vz = 0;
        return;
      }
      const a = Math.atan2(p.ty - p.y, p.tx - p.x),
        dx = Math.cos(a),
        dy = Math.sin(a),
        tt = 0.28 + v * 0.032,
        lead = 0.5 + v * (0.15 - p.dri * 0.0035);
      const f = (1 + 0.13 * tt) / tt,
        gX = clamp(p.x + p.vx * tt + dx * lead, 0.8, L - 0.8),
        gY = clamp(p.y + p.vy * tt + dy * lead, 1, W - 1);
      b.vx = (gX - b.x) * f;
      b.vy = (gY - b.y) * f;
      b.z = b.vz = 0;
      b.curl = 0;
      b.next = this.t + tt;
    }
    loose(p) {
      const b = this.b;
      if (b.owner) {
        b.owner.act = null;
        b.owner = null;
      }
      b.held = false;
      b.pass = null;
      b.next = 0;
      this.newPath();
      if (p) p.wake = true;
      for (const q of this.pl) if (hyp(q.x - b.x, q.y - b.y) < 15) q.wake = true;
    }
    newPath() {
      const b = this.b,
        c = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, curl: b.curl },
        a = [{ x: c.x, y: c.y, z: c.z }];
      for (let i = 1; i < 60; i++) {
        stepBall(c, 0.05);
        stepBall(c, 0.05);
        a.push({ x: c.x, y: c.y, z: c.z });
      }
      b.path = a;
      b.pathT = this.t;
    }
    /* premier point de la trajectoire que le joueur atteint à temps */
    intercept(p, maxZ) {
      const b = this.b;
      if (!b.path || this.t - b.pathT > 5) this.newPath();
      const off = this.t - b.pathT,
        n = b.path.length;
      let last = null;
      for (let k = Math.max(0, Math.ceil(off / 0.1)); k < n; k++) {
        const q = b.path[k];
        if (q.x < -0.3 || q.x > L + 0.3 || q.y < -0.3 || q.y > W + 0.3)
          return { t: 90, x: last ? last.x : b.x, y: last ? last.y : b.y, out: 1 };
        last = q;
        if (q.z > maxZ) continue;
        const tb = k * 0.1 - off;
        if (ttr(p, q.x, q.y, 0.7) <= tb + 0.03) return { t: tb, x: q.x, y: q.y, z: q.z };
      }
      return { t: Math.max(6 - off, ttr(p, last.x, last.y, 0.7)), x: last.x, y: last.y, z: 0 };
    }
    kick(p, vx, vy, vz, curl) {
      const b = this.b;
      b.owner = null;
      b.held = false;
      b.vx = vx;
      b.vy = vy;
      b.vz = vz;
      b.curl = curl || 0;
      b.last = p;
      b.shot = null;
      b.pass = null;
      b.off = null;
      b.freeT = 0;
      if (this.solo !== p) this.solo = null;
      if (b.z > 0.8) b.z = 0.8;
      p.noTouch = this.t + 0.55;
      p.act = null;
      p.carry = null;
      this.newPath();
    }
  };
