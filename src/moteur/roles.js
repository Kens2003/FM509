/** Chasseur, presseurs et marquages. */
import { CONFIG as C } from './config.js';
import { L, W, CY, hyp } from './outils.js';
import { ttr, valF } from './evaluation.js';

export const Roles = (Base) =>
  class extends Base {
    /* rôles collectifs : un chasseur, un presseur, trois marquages, des jetons */
    assign(T) {
      const t = T.t,
        b = this.b,
        c = b.owner,
        bp = b.pass,
        att = this.poss === t,
        O = this.T[1 - t];
      const ref = c || (bp && bp.to) || null;
      T.sup =
        att && ref
          ? T.ps
              .filter((p) => p !== ref && !p.gk)
              .map((p) => ({ p, d: hyp(p.x - ref.x, p.y - ref.y) }))
              .sort((x, y) => x.d - y.d)
              .slice(0, 3)
              .map((q) => q.p)
          : [];
      /* ballon libre */
      T.meet = null;
      if (!c) {
        b.freeT += 0.125;
        if (b.shot && this.t > b.shot.t + 1.4) b.shot = null; /* tir terminé : second ballon jouable */
        if (bp && this.t > bp.eta + 1.6) b.pass = null;
        const mine = bp && bp.team === t,
          best = this.fastest(T);
        if (mine && b.pass) {
          const r = bp.to,
            q = this.pl.includes(r) ? this.intercept(r, this.contest(r) ? 2.2 : 1) : { t: 99 };
          r.meet = q;
          T.chaser =
            best && best.p !== r && best.q.t < q.t - 0.9 && this.t > bp.t + 0.5 && !(b.off && b.off.has(best.p.id))
              ? best.p
              : null;
          if (T.chaser) T.chaser.meet = best.q;
        } else if (best) {
          let ok = true;
          if (b.pass && bp.team !== t) {
            const r = bp.to,
              q = r.meet || this.intercept(r, 1);
            ok = best.q.t < q.t + (b.z > 1 || b.vz > 2 ? 0.6 : 0.05) + 0.06 * best.p.e.coupe;
          }
          if (b.shot && !best.p.gk) ok = false;
          const old = T.chaser;
          if (ok) {
            if (old && old !== best.p && T.ps.includes(old)) {
              const q = this.intercept(old, 2.2);
              if (q.t < best.q.t * 1.15 + 0.05) {
                T.chaser = old;
                old.meet = q;
              } else {
                T.chaser = best.p;
                best.p.meet = best.q;
              }
            } else {
              T.chaser = best.p;
              best.p.meet = best.q;
            }
          } else T.chaser = null;
        } else T.chaser = null;
        if (b.freeT > 2 && !T.chaser && !(bp && bp.team === t) && best) {
          T.chaser = best.p;
          best.p.meet = best.q;
        }
      } else T.chaser = null;
      if (T.chaser && T.chaser.intent !== 'chase') T.chaser.wake = true;
      if (att) {
        T.press = [];
        T.marks = [];
        if (this.n % 2 === 0) this.tokens(T, ref);
        return;
      }
      T.tok = [];
      /* presseur */
      const q = c ? { x: c.x + c.vx * 0.3, y: c.y + c.vy * 0.3 } : bp && bp.to.meet ? bp.to.meet : b;
      T.threat = { x: q.x, y: q.y };
      const gx = this.fx(t, 0),
        dg = hyp(gx - q.x, CY - q.y) || 1,
        ux = (gx - q.x) / dg,
        uy = (CY - q.y) / dg,
        cx = this.fx(t, q.x);
      if (c && !c.gk) {
        const side = Math.min(c.y, W - c.y);
        if (side < 5 && Math.cos(c.face) * this.dir[t] > 0.1 && c.press > 0.2) T.trig = Math.max(T.trig, this.t + 0.8);
      }
      /* un central est sorti : celui qui reste garde l'axe tant que l'autre n'est pas revenu */
      const centraux = T.ps.filter((p) => p.kind === 'CB'),
        sortis = centraux.filter((p) => this.fx(t, p.x) > T.line + 5 || (T.press.includes(p) && this.fx(t, p.x) > 14));
      T.axe = sortis.length && centraux.length - sortis.length === 1 ? centraux.find((p) => !sortis.includes(p)) : null;
      const cost = (p) =>
        ttr(p, q.x + ux * 2, q.y + uy * 2, 0.5) +
        (this.fx(t, p.x) > cx + 1 ? 0.6 : 0) -
        (p.tr.press || 0) -
        p.e.presse -
        (T.press.includes(p) ? 0.55 : 0) +
        (p.kind === 'CB' && cx > T.line + 13 ? 0.9 : 0) +
        (p === T.axe && cx > 12 ? 1.6 : 0) +
        (p.kind === 'ST' && cx < 42 ? 1.2 : 0) +
        (p.kind === 'W' && p.def < 9 ? 0.3 : 0) +
        (p.res < 0.25 ? 2.5 : 0);
      const two =
          this.t < T.trig ||
          this.t < T.cpress ||
          (T.plan.deux && !T.chaser && cx > 34 && cx < T.plan.pressH) ||
          /* face à une équipe bien moins à l'aise balle au pied, on vient la presser à deux jusque chez elle */
          ((T.maitrise || 0) > C.force.chasse &&
            !T.chaser &&
            cx > 40 &&
            cx < T.plan.pressH + C.force.haut * T.maitrise) ||
          /* possession stérile en face : le bloc se décide à sortir à deux */
          (O.usure > C.usure.sortie * (1 - 0.6 * (T.maitrise || 0)) &&
            !T.chaser &&
            cx > 26 &&
            cx < T.plan.pressH + C.usure.recul * (1 + (T.maitrise || 0))),
        L0 = T.ps
          .filter((p) => !p.gk && p !== T.chaser && this.t >= p.stun)
          .map((p) => ({ p, c: cost(p) }))
          .sort((a, z) => a.c - z.c);
      const np = L0.slice(0, two ? 2 : 1).map((z) => z.p);
      if (T.chaser) np.length = 0;
      for (const p of np) if (!T.press.includes(p)) p.wake = true;
      T.press = np;
      /* marquages */
      if (this.n % 2 === 0) {
        const thr = O.ps
          .filter((o) => o !== c && !o.gk && !(bp && bp.to === o))
          .map((o) => {
            const X = this.fx(t, o.x),
              Y = o.y;
            return {
              o,
              X,
              v:
                valF(L - X, Y) +
                0.05 * Math.exp(-hyp(o.x - q.x, o.y - q.y) / 14) +
                (X < T.line + 5 ? 0.035 : 0) +
                (-o.vx * this.dir[t] > 4 ? 0.02 : 0),
            };
          })
          .filter((z) => z.X < 48 && z.X > 1)
          .sort((a, z) => z.v - a.v)
          .slice(0, 3);
        const used = new Set(np),
          out = [];
        for (const z of thr) {
          const g = hyp(gx - z.o.x, CY - z.o.y) || 1,
            mx = z.o.x + ((gx - z.o.x) / g) * 1.6,
            my = z.o.y + ((CY - z.o.y) / g) * 1.6;
          let best = null,
            bc = 1e9;
          const old = T.marks.find((m) => m.o === z.o);
          for (const p of T.ps) {
            if (p.gk || used.has(p) || p === T.chaser || p.kind === 'ST' || (p.kind === 'W' && p.def < 9)) continue;
            const pl = this.place(p),
              dp = hyp(this.fx(t, mx) - pl.x, this.fy(t, my) - pl.y);
            if (dp > (p === T.axe ? 5 : 13)) continue;
            const k = hyp(p.x - mx, p.y - my) + dp * 0.4 - (old && old.p === p ? 4 : 0);
            if (k < bc) {
              bc = k;
              best = p;
            }
          }
          if (best) {
            used.add(best);
            out.push({ o: z.o, p: best });
          }
        }
        T.marks = out;
      }
    }
    contest(r) {
      const q = r.meet || this.b;
      for (const o of this.opps(r)) if (hyp(o.x - q.x, o.y - q.y) < 4) return true;
      return false;
    }
    fastest(T) {
      let best = null;
      const b = this.b,
        air = b.pass && b.pass.team !== T.t && (b.pass.kind === 'cross' || b.z > 2);
      for (const p of T.ps) {
        if (this.t < p.stun || (this.t < p.noTouch && p === b.last)) continue;
        if (b.off && b.off.has(p.id)) continue;
        const q = this.intercept(p, p.gk ? 2.6 : 1.98 + p.tet * 0.02);
        if (q.out) {
          if (!p.gk) {
            const w = 90 + ttr(p, q.x, q.y, 0.7);
            if (!best || w < best.q.t) best = { p, q: { t: w, x: q.x, y: q.y } };
          }
          continue;
        } /* il court après, même si le ballon doit sortir */
        if (p.gk) {
          if (!this.inBox(p.team, q.x, q.y) && this.fx(p.team, q.x) > (p.tr.sweep ? 30 : 26) + 3 * p.e.sort) continue;
          let m = 99;
          for (const o of this.T[1 - T.t].ps) m = Math.min(m, ttr(o, q.x, q.y, 0.7));
          if (
            m <
              Math.max(q.t, ttr(p, q.x, q.y, 1)) +
                (air && this.fx(p.team, q.x) < 9.5 && Math.abs(q.y - CY) < 10
                  ? (p.dice.cool ? 0.05 : 0.35) - (p.sor - 15) * 0.06
                  : 0.5 - p.sor * 0.01 - (p.tr.sweep || 0) - 0.12 * p.e.sort) &&
            !(b.freeT > 2)
          )
            continue;
          if (air) return { p, q };
        }
        /* ballon qui traîne : certains le sentent avant les autres */
        const flair = b.pass ? 0 : p.e.rebond;
        if (!best || q.t - flair < best.q.t - (b.pass ? 0 : best.p.e.rebond)) best = { p, q };
      }
      return best;
    }
  };
