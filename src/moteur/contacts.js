/** Contrôles, interceptions, déviations et jeu de tête. */
import { CONFIG as C } from './config.js';
import { W, CY, G, clamp, hyp, angDiff, segDist } from './outils.js';
import { xgF } from './evaluation.js';

export const Contacts = (Base) =>
  class extends Base {
    /* ================= CONTACTS AVEC UN BALLON LIBRE ================= */
    contacts(x0, y0) {
      const b = this.b,
        v = hyp(b.vx, b.vy);
      let c = [];
      for (const p of this.pl) {
        if (
          this.t < p.noTouch ||
          (this.t < p.stun && !p.gk) ||
          (this.t < p.down && this.t > (p.dive || 0) + 0.1) ||
          this.solo === p
        )
          continue;
        const d = segDist(p.x, p.y, x0, y0, b.x, b.y),
          gkBox = p.gk && this.inBox(p.team, p.x, p.y);
        const reach = gkBox
          ? b.shot
            ? C.keeper.reach + (this.t < p.dive ? 0.3 : 0)
            : 1.3
          : b.shot && p.kind === 'CB'
            ? 0.8
            : b.z < 0.9
              ? 0.92
              : b.z < 1.4
                ? 0.6
                : 0.78;
        if (b.z > (gkBox ? 2.75 : 2.08 + p.tet * 0.025) || d > reach) continue;
        c.push({ p, d });
      }
      if (!c.length) return;
      c.sort((a, q) => a.d - q.d);
      const g = c.find((q) => q.p.gk && this.inBox(q.p.team, q.p.x, q.p.y));
      if (g) {
        this.keeperTouch(g.p, g.d, v);
        return;
      }
      if (b.shot) {
        for (const q of c) {
          if (q.p === b.last) continue;
          q.p.noTouch = this.t + 0.5;
          const cb = q.p.kind === 'CB';
          if (q.d < (cb ? 0.78 : 0.6) && b.z < 1.95 && this.R() < (q.p.team === b.last.team ? 0.3 : cb ? 0.86 : 0.72)) {
            this.deflect(q.p, 0.45, 0.9);
            return;
          }
        }
        return;
      }
      if (b.z > 1.25) {
        this.header(c);
        return;
      }
      for (const q of c) if (this.control(q.p, q.d, v)) return;
    }
    deflect(p, k, spread) {
      const b = this.b,
        v = hyp(b.vx, b.vy) * k + 0.8,
        a = Math.atan2(b.vy, b.vx) + this.gauss() * spread,
        off = b.off;
      const wasShot = b.shot;
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v;
      b.vz = Math.abs(b.vz) * 0.25 + this.R() * 1.6;
      b.curl = 0;
      b.last = p;
      b.pass = null;
      b.shot = null;
      b.off = off;
      p.noTouch = this.t + 0.35;
      this.loose(p);
    }
    control(p, d, v) {
      const b = this.b,
        bp = b.pass,
        foe = bp && bp.team !== p.team,
        R = this.R;
      if (b.off && b.off.has(p.id)) {
        this.offside(p);
        return true;
      }
      let pr = this.pressure(p);
      if (foe) {
        /* une balle qui arrive hors du champ de vision est très dure à intercepter */
        const back = Math.abs(angDiff(p.face, Math.atan2(-b.vy, -b.vx))) > p.fov,
          c = (back ? 0.55 : 1) * clamp(1.02 - Math.max(0, v - 8) * 0.04 + (p.def - 12) * 0.022 - d * 0.3, 0.15, 0.96);
        if (R() > c) {
          p.noTouch = this.t + 0.6;
          if (R() < 0.4) {
            this.deflect(p, 0.5, 0.7);
            return true;
          }
          return false;
        }
      }
      const q = p.tec / 20,
        diff =
          0.008 +
          Math.max(0, v - 9) * 0.016 * (1.6 - q) +
          pr * 0.12 * (1.5 - q) +
          (b.z > 0.35 ? 0.05 : 0) +
          (foe ? 0.04 : 0) +
          (hyp(p.vx, p.vy) > 6 ? 0.02 : 0);
      if (R() > diff) {
        const one =
          !foe &&
          !p.gk &&
          v < 17 &&
          pr > 0.12 &&
          R() < 0.1 + (p.tec - 12) * 0.022 + ((p.n.lay || 1) > 1 || p.k.give ? 0.16 : 0) + (this.t < p.flair ? 0.3 : 0);
        if (this.own(p) && one) {
          p.holdT = this.t;
          p.one = this.t + 0.3;
          p.press = pr;
          this.think(p);
        } /* remise en une touche */
        return true;
      }
      p.noTouch = this.t + 0.3;
      const long = R() < 0.72,
        a0 = Math.atan2(b.vy, b.vx) + this.gauss() * 0.8,
        s = long ? 3 + R() * 2.2 : v * 0.5,
        edge = (p.y < 5 && Math.sin(a0) < 0) || (p.y > W - 5 && Math.sin(a0) > 0),
        a = edge && R() < 0.8 ? -a0 : a0;
      if (bp && bp.team === p.team && bp.from !== p) {
        bp.from.s.ok++;
        this.T[p.team].s.ok++;
      }
      b.vx = Math.cos(a) * s;
      b.vy = Math.sin(a) * s;
      b.vz = 0;
      b.last = p;
      b.off = null;
      this.loose(p);
      this.T[1 - p.team].trig = this.t + 2;
      return true;
    }
    header(c) {
      const b = this.b,
        R = this.R;
      let best = null,
        bw = -9;
      const near = this.pl.filter((p) => this.t >= p.noTouch && !p.gk && hyp(p.x - b.x, p.y - b.y) < 1.5);
      for (const p of near) {
        const w = p.tet * 0.06 + R() * 0.9 - hyp(p.x - b.x, p.y - b.y) * 0.35;
        if (w > bw) {
          bw = w;
          best = p;
        }
      }
      if (!best) return;
      const p = best,
        t = p.team,
        solo = !near.some((q) => q.team !== t);
      if (b.off && b.off.has(p.id)) {
        this.offside(p);
        return;
      }
      for (const q of near) {
        q.noTouch = this.t + 0.5;
        q.jump = this.t;
      }
      const x = this.fx(t, p.x),
        y = this.fy(t, p.y),
        bp = b.pass,
        own = bp && bp.team === t && bp.from !== p;
      if (own) {
        bp.from.s.ok++;
        this.T[t].s.ok++;
        this.lastPass = { from: bp.from, to: p, t: this.t };
      } else if (bp && bp.team !== t) {
        p.s.inter++;
        bp.from.s.lost++;
      }
      /* remise ou dégagement de la tête */
      let tgt = null,
        bs = -9;
      if (solo || own)
        for (const m of this.mates(p)) {
          if (m === p || m.gk) continue;
          const d = hyp(m.x - p.x, m.y - p.y);
          if (d < 4 || d > 17) continue;
          let o = 9;
          for (const q of this.opps(p)) o = Math.min(o, hyp(q.x - m.x, q.y - m.y));
          const s =
            Math.min(o, 6) +
            this.fx(t, m.x) * 0.04 +
            R() +
            (this.T[t].tok.some((k) => k.p === m && k.type !== 'drop') ? 1.3 : 0) -
            (m.kind === 'CB' && x > 60 ? 1 : 0);
          if (s > bs) {
            bs = s;
            tgt = m;
          }
        }
      /* devant le but : il tente ; dos au but, il préfère souvent remiser */
      const back = Math.cos(p.face) * this.dir[t] < -0.15,
        zone = x > 88 && Math.abs(y - CY) < 12 && xgF(x, y) > 0.035;
      if (zone && (!back || !tgt || R() < 0.42)) {
        this.shoot(p, { head: true, back });
        return;
      }
      if (tgt && bs > 4.4 && !(x < 20 && !solo)) {
        const T = 0.55 + hyp(tgt.x - p.x, tgt.y - p.y) * 0.04,
          e = 0.8;
        const X = tgt.x + tgt.vx * T + this.gauss() * e,
          Y = tgt.y + tgt.vy * T + this.gauss() * e;
        const z0 = b.z;
        this.kick(p, (X - b.x) / T, (Y - b.y) / T, (-z0 + 0.5 * G * T * T) / T, 0);
        b.z = z0;
        this.newPath();
        this.regPass(p, tgt, X, Y, T, 'head');
      } else {
        const a = this.dir[t] > 0 ? 0 : Math.PI,
          yy = this.fy(t, b.y) < CY ? -1 : 1,
          an = a + (x < 25 ? yy * (0.5 + R() * 0.5) : this.gauss() * 0.6) * 1,
          s = 7.5 + p.tet * 0.32 + R() * 2;
        const z0 = b.z;
        this.kick(p, Math.cos(an) * s, Math.sin(an) * s, 3.5 + R() * 2.5, 0);
        b.z = z0;
        this.newPath();
        this.loose();
      }
      if (this.poss !== t) {
        /* la possession ne change qu'au contrôle */
      }
    }
    inBox(t, x, y) {
      return this.fx(t, x) < 16.5 && Math.abs(y - CY) < 20.16 && this.fx(t, x) > -1;
    }
  };
