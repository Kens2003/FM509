/** Cible et allure demandées selon l’intention. */
import { CONFIG as C } from './config.js';
import { W, CY, clamp, lerp, hyp } from './outils.js';

export const Deplacements = (Base) =>
  class extends Base {
    /* ================= DÉPLACEMENT DEMANDÉ ================= */
    steer(p) {
      const T = this.T[p.team],
        t = p.team,
        b = this.b,
        D = this.dir[t];
      switch (p.intent) {
        case 'carry':
          if (b.owner === p) {
            this.steerCarry(p);
            return;
          }
          break;
        case 'receive':
        case 'chase':
          if (p.meet && (p.intent === 'chase' ? T.chaser === p : b.pass && b.pass.to === p)) {
            const q = p.meet,
              d = hyp(q.x - p.x, q.y - p.y);
            let sp = (d / Math.max(0.2, q.t - 0.1)) * 1.12 + 0.4;
            if (p.intent === 'chase' || this.contest(p)) sp = Math.max(sp, p.vm * 0.85);
            if (p.gk && b.shot) break;
            p.tx = q.x;
            p.ty = q.y;
            p.sp = d < 0.5 ? 1 : Math.min(sp, p.vm);
            p.moving = true;
            return;
          }
          break;
        case 'press':
          if (T.press.includes(p) && T.threat) {
            this.steerPress(p, T);
            return;
          }
          break;
        case 'run': {
          const k = T.tok.find((k) => k.p === p);
          if (k) {
            this.steerRun(p, T, k);
            return;
          }
          break;
        }
        case 'mark': {
          const m = T.marks.find((m) => m.p === p),
            o = m ? m.o : p.lastMark;
          if (o && this.poss !== t && this.pl.includes(o)) {
            const s = this.see(p, o),
              g = hyp(this.fx(t, 0) - s.x, CY - s.y) || 1,
              db = hyp(s.x - b.x, s.y - b.y),
              k = this.fx(t, o.x) < 18 ? clamp(0.8 + db * 0.03, 0.8, 1.5) : clamp(1.3 + db * 0.07, 1.3, 4);
            let X = s.x + s.vx * 0.35 + ((this.fx(t, 0) - s.x) / g) * k,
              Y = s.y + s.vy * 0.35 + ((CY - s.y) / g) * k + clamp((b.y - s.y) * 0.04, -0.8, 0.8);
            let fx = this.fx(t, X);
            const fly = -s.vx * D > 3.5;
            if (p.kind === 'CB' || p.kind === 'FB') fx = clamp(fx, fly ? 2 : T.line - 2, T.line + (T.bx < 25 ? 6 : 3));
            fx = Math.max(fx, 1.5);
            X = this.fx(t, fx);
            const d = hyp(X - p.x, Y - p.y),
              ov = hyp(s.vx, s.vy);
            p.tx = X;
            p.ty = Y;
            if (d < 0.5) p.moving = false;
            else if (d > 1.1) p.moving = true;
            p.sp = p.moving ? Math.min(p.vm, 0.8 + d * 0.75 + ov * (fly ? 1 : 0.55)) : Math.min(ov * 0.5, 1.5);
            return;
          }
          break;
        }
      }
      if (p.gk) {
        this.steerKeeper(p, T);
        return;
      }
      /* tenir sa place */
      const q = this.place(p),
        k = p.intent === 'place' ? 1 : 0.5;
      let x = q.x + p.adj.x * k,
        y = clamp(q.y + p.adj.y * k, 1.5, W - 1.5);
      const att = this.poss === t;
      if (!att && p === T.axe) y = lerp(y, clamp(CY + (T.by - CY) * 0.35, 24, 44), 0.55);
      if (att) x = Math.min(x, T.offS - 0.5);
      else if (p.kind === 'CB' || p.kind === 'FB') x = clamp(x, T.line - 2, T.line + 2);
      const X = this.fx(t, clamp(x, 2, 103)),
        Y = this.fy(t, y),
        d = hyp(X - p.x, Y - p.y);
      p.tx = X;
      p.ty = Y;
      if (d < 0.9) p.moving = false;
      else if (d > 2) p.moving = true;
      const db = hyp(p.x - b.x, p.y - b.y);
      let sp = 1 + Math.max(0, d - 1) * 0.44,
        cap = 6.2;
      let eco = clamp(1.08 - (db - 15) / 110, 0.62, 1);
      if (!att && ['W', 'ST', 'AM'].includes(p.kind)) eco *= 0.85;
      if (att && ['CB', 'FB', 'DM'].includes(p.kind)) eco *= 0.9;
      if (p.tr.lazy) eco *= p.tr.lazy;
      if (!att) {
        const me = this.fx(t, p.x);
        if (
          ((T.alert && d > 2.5 && me > x + 1) || (d > 9 && me > x + 6 && me > T.nx - 4)) &&
          !['W', 'ST', 'AM'].includes(p.kind)
        ) {
          cap = p.vm * 0.88 * (p.tr.lazy || 1);
          eco = 1;
          sp = sp * 1.5 + 1.5;
        }
      }
      p.sp = p.moving ? Math.min(sp * eco, cap) : 0;
    }
    steerPress(p, T) {
      const t = p.team,
        c = this.b.owner,
        q = T.threat,
        gx = this.fx(t, 0),
        dg = hyp(gx - q.x, CY - q.y) || 1,
        fx = this.fx(t, q.x),
        second = T.press[0] !== p;
      const hot = this.t < T.trig || this.t < T.cpress,
        high = fx > T.plan.pressH + (T.risk > 0 ? 14 : 0);
      const slow = c && hyp(c.vx, c.vy) < 3 && this.t > c.recv + 0.6;
      let k = hot ? 0.5 : high ? 7 : fx < 32 || slow ? 0.8 : 1.7;
      if (second) k = 2.6;
      if (c && (c.gk || c.team === t)) k = 11;
      const ax = (gx - q.x) / dg,
        ay = (CY - q.y) / dg,
        inn = q.y < CY ? 0.5 : -0.5;
      let X = q.x + ax * k,
        Y = q.y + ay * k + inn * (second ? 2.5 : 1);
      const d = hyp(X - p.x, Y - p.y),
        dc = hyp(q.x - p.x, q.y - p.y);
      const cv = c ? hyp(c.vx, c.vy) : 0;
      p.tx = X;
      p.ty = Y;
      p.moving = true;
      const run = c && -c.vx * this.dir[t] > 4,
        top = hot || run || fx < 42 || T.alert ? p.vm : p.vm * 0.74;
      if (run && !hot) k = Math.max(k, 1.7);
      p.sp =
        high && !hot
          ? Math.min(4.6, 0.7 + d * 0.5)
          : dc < 3.2
            ? Math.min(top, 0.9 + d * 1.1 + cv * 0.85)
            : Math.min(top, 2.4 + d * 0.75 + cv * 0.4);
      if (d < 0.35) p.sp = Math.min(p.sp, cv);
    }
    steerRun(p, T, k) {
      const t = p.team,
        c = this.b.owner || (this.b.pass && this.b.pass.to),
        x = this.fx(t, p.x),
        y = this.fy(t, p.y);
      let X, Y, sp;
      const cx = c ? this.fx(t, c.x) : T.nx,
        cy = c ? this.fy(t, c.y) : T.ny;
      if (k.type === 'depth' || k.type === 'wing') {
        /* il attend un peu sous la ligne, puis s'élance en diagonale */
        const lim = T.offS - C.run.lineWait + (k.edge || 0),
          wait = this.t < k.t0 + 1 && this.t > T.counter && x > lim - 8;
        if (wait) {
          X = lim - 5;
          Y = lerp(y, k.y, 0.25);
          sp = 3.6;
        } else if (x < lim - 0.8) {
          X = lim + 1.5;
          Y = y + clamp(k.y - y, -9, 9) * clamp(1.2 - (lim - x) / 12, 0.4, 1);
          sp = p.vm * (p.tr.turbo ? 1 : 0.95);
        } else {
          X = lim;
          Y = y + clamp(k.y - y, -4, 4);
          sp = 3.4;
        }
      } else if (k.type === 'overlap') {
        X = Math.min(T.offS - 0.6, cx + 12);
        /* par l'extérieur, ou entre l'ailier et l'axe */
        Y = k.left ? (k.dedans ? 19 : 5) : W - (k.dedans ? 19 : 5);
        sp = p.vm * 0.84;
      } else if (k.type === 'drop') {
        const d = hyp(x - cx, y - cy) || 1;
        X = cx + ((x - cx) / d) * k.r;
        Y = cy + ((y - cy) / d) * k.r;
        sp = Math.min(6, 1.5 + Math.max(0, d - k.r) * 0.5);
      } else {
        /* ballon débordé sur le côté : il s'arrête au point de penalty, là où la défense qui recule ne va plus */
        X = Math.min(T.offS - 0.5, cx > 87 && Math.abs(cy - CY) > 9 ? 92 : 95.5);
        Y = k.y;
        sp = p.vm * 0.82;
      }
      p.tx = this.fx(t, X);
      p.ty = this.fy(t, Y);
      p.moving = true;
      const d = hyp(p.tx - p.x, p.ty - p.y);
      p.sp = Math.min(sp, 0.5 + d * 1.6);
    }
  };
