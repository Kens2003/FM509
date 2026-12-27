/** Jetons de course : appels, décrochages, dédoublements. */
import { CONFIG as C } from './config.js';
import { L, W, CY, clamp, lerp, hyp } from './outils.js';

/** Les postes qui se partagent les espaces derrière la défense. */
const DEVANT = new Set(['W', 'ST', 'AM']);

export const Courses = (Base) =>
  class extends Base {
    /** Envie d'une course : celle du joueur (`k`), multipliée par ce que sa place demande dans ce système. */
    envie(p, type, defaut) {
      return (
        (p.k[type] === undefined ? defaut : p.k[type]) *
        (p.e[type] ?? 1) *
        (this.T[p.team].plan.roles?.[p.cle]?.[type] ?? 1)
      );
    }
    /**
     * Gêne d'un appel vers `gy` : un autre attaquant est déjà dans ce couloir, ou y court. L'appel reste possible, mais
     * il attire moins : le joueur cherche un autre espace ou attend.
     */
    gene(T, c, p, gy) {
      if (!this.direction) return 1;
      const x = this.fx(T.t, p.x);
      let g = 1;
      for (const q of T.ps) {
        if (q === p || q === c || !DEVANT.has(q.kind)) continue;
        const k = T.tok.find((z) => z.p === q && z.y !== undefined);
        if (k && Math.abs(k.y - gy) < C.espace.couloir) g = Math.min(g, C.espace.course);
        else if (Math.abs(this.fy(T.t, q.y) - gy) < C.espace.couloir && Math.abs(this.fx(T.t, q.x) - x) < 9)
          g = Math.min(g, C.espace.present);
      }
      return g;
    }
    /**
     * Deux attaquants dans le même espace : s'ils y restent, l'un des deux s'adapte. Un avant-centre décroche, un joueur
     * de côté s'écarte et libère l'intérieur, le latéral en profite pour dédoubler. Chacun garde sa place d'origine : ce
     * n'est qu'un écart de quelques secondes.
     */
    partager(T, c) {
      const l = T.ps.filter((p) => p !== c && DEVANT.has(p.kind)),
        E = C.espace;
      for (let i = 0; i < l.length; i++)
        for (let j = i + 1; j < l.length; j++) {
          const [a, b] = [l[i], l[j]],
            cle = `${a.id}-${b.id}`,
            serres = hyp(a.x - b.x, a.y - b.y) < E.distance,
            n = Math.max(0, (T.serres.get(cle) ?? 0) + (serres ? 0.25 : -0.12));
          if (n < E.patience) {
            T.serres.set(cle, n);
            continue;
          }
          T.serres.set(cle, 0);
          T.genes.push(this.t);
          /* celui à qui l'autre espace convient le mieux ; un peu de hasard, jamais un nom */
          const large = [a, b].find((p) => p.kind === 'W'),
            axe = [a, b].find((p) => p !== large),
            decroche = this.envie(axe, 'drop', 0.35) * (0.6 + this.R() * 0.8),
            ecarte = large ? (0.55 - large.e.interieur * 0.5) * (0.6 + this.R() * 0.8) : 0;
          if (large && ecarte >= decroche) {
            const cote = this.fy(T.t, large.y) < CY ? -1 : 1;
            large.ecart = { x: 0, y: cote * E.large, fin: this.t + E.duree };
            large.wake = true;
          } else {
            axe.ecart = { x: -E.recul, y: 0, fin: this.t + E.duree };
            axe.wake = true;
            T.nextSide = Math.min(T.nextSide, this.t + 0.5);
          }
        }
    }
    /* jetons de course */
    tokens(T, c) {
      const t = T.t,
        R = this.R,
        O = this.T[1 - t];
      T.tok = T.tok.filter((k) => {
        if (this.t < k.until && T.ps.includes(k.p)) return true;
        k.p.tokCd = this.t + C.run.cooldown + (k.type === 'drop' ? 12 + this.R() * 16 : 0);
        k.p.wake = true;
        return false;
      });
      if (!c || c.gk) return;
      const cx = this.fx(t, c.x),
        cy = this.fy(t, c.y);
      if (this.direction && cx > 50 && !this.rs) this.partager(T, c);
      const fwd = Math.cos(c.face) * this.dir[t];
      const can = c.press < 0.75 && fwd > -0.35,
        ct = this.t < T.counter,
        free = (p) =>
          p !== c &&
          !p.gk &&
          p.res > 0.3 &&
          this.t > p.tokCd &&
          !T.tok.some((k) => k.p === p) &&
          hyp(p.x - c.x, p.y - c.y) < 40;
      const add = (p, type, dur, o) => {
        T.tok.push(Object.assign({ p, type, t0: this.t, until: this.t + dur }, o));
        p.wake = true;
      };
      const cnt = (y) => T.tok.filter((k) => k.type === y).length;
      /* profondeur */
      if (can && cnt('depth') < (ct ? 3 : 1) && this.t > T.nextDepth && L - T.offl > 13 && cx > 22) {
        let best = null,
          bw = 0.62;
        const line = O.ps.filter((o) => !o.gk && this.fx(t, o.x) > T.offl - 7).map((o) => this.fy(t, o.y));
        for (const p of T.ps) {
          if (!free(p) || (!['W', 'ST', 'AM'].includes(p.kind) && !(ct && p.kind === 'CM'))) continue;
          const x = this.fx(t, p.x),
            y = this.fy(t, p.y);
          if (T.offl - x > (ct ? 26 : 13) || x < cx - 6) continue;
          let gy = y,
            gap = -1;
          for (let k = -2; k <= 2; k++) {
            const Y = clamp(y + k * 4 + (p.tr.left ? -2 : 0), 6, 62),
              g = Math.min(8, ...line.map((l) => Math.abs(l - Y))) - Math.abs(k) * 0.3 - Math.abs(Y - CY) * 0.04;
            if (g > gap) {
              gap = g;
              gy = Y;
            }
          }
          const w =
            this.envie(p, 'depth', 0.7) *
            (0.45 + p.vit / 36) *
            (0.5 + gap / 9) *
            (0.5 + p.res / 2) *
            (ct ? 1.4 : 1) *
            this.gene(T, c, p, gy) *
            (0.75 + R() * 0.5);
          if (w > bw) {
            bw = w;
            best = { p, gy };
          }
        }
        if (best) {
          add(best.p, 'depth', 4, { y: best.gy, edge: R() < 0.55 ? R() * 1.6 : 0 });
          T.nextDepth = this.t + (ct ? 0.4 : (C.run.depthGap + R() * 6) * (T.plan.appels || 1));
        }
      }
      /* l'ailier : appel dans son couloir ou diagonale intérieure, souvent sans être servi */
      if (can && cnt('wing') < 1 && this.t > (T.nextWing || 0) && L - T.offl > 11 && cx > 32) {
        const w = T.ps
          .filter((p) => free(p) && p.kind === 'W' && this.fx(t, p.x) > cx - 4 && T.offl - this.fx(t, p.x) < 16)
          .sort((a, z) => this.envie(z, 'depth', 0.7) * z.res - this.envie(a, 'depth', 0.7) * a.res + (R() - 0.5))[0];
        if (w) {
          const y = this.fy(t, w.y),
            inn = R() < 0.5 + w.e.interieur + (w.e.alterne ? (Math.sin(this.t / 40 + w.id) > 0 ? 0.3 : -0.3) : 0);
          add(w, 'wing', 3.6, { y: inn ? lerp(y, CY, 0.5) : y < CY ? 9 : W - 9 });
          T.nextWing = this.t + 3.4 + R() * 4.2;
        }
      }
      /* latéral qui dédouble */
      if (can && cnt('overlap') < 1 && this.t > T.nextSide && cx > 46) {
        const left = cy < CY,
          s = T.ps.find((p) => p.slot === (left ? 'LB' : 'RB')),
          w = T.ps.find((p) => p.slot === (left ? 'LW' : 'RW'));
        if (
          s &&
          free(s) &&
          /* sans ailier devant lui, le latéral ne monte que si le système lui confie le couloir */
          (w || (T.plan.roles?.[s.cle]?.overlap ?? 1) > 1.1) &&
          Math.abs(cy - CY) > 8 &&
          this.fx(t, s.x) > cx - 20 &&
          R() < 0.35 * this.envie(s, 'overlap', 1)
        ) {
          add(s, 'overlap', 5, { left, dedans: s.e.dedansOverlap > 0.5 });
          T.nextSide = this.t + 6;
        }
      }
      /* décrochage */
      if (cnt('drop') < 1 && this.t > T.nextDrop && cx < 66) {
        let best = null,
          bw = 0.5;
        for (const p of T.ps) {
          if (!free(p) || !['W', 'ST', 'AM'].includes(p.kind)) continue;
          const d = hyp(p.x - c.x, p.y - c.y);
          if (d < 14) continue;
          const w = this.envie(p, 'drop', 0.35) * (0.6 + R() * 0.8) * clamp(1.4 - d / 50, 0.3, 1);
          if (w > bw) {
            bw = w;
            best = p;
          }
        }
        if (best) {
          add(best, 'drop', 3 + R(), { r: 8 + R() * 5 });
          T.nextDrop = this.t + 7 + R() * 9;
        }
      }
      /* milieu qui se projette */
      if (cnt('box') < (T.nx > C.run.deuxieme && T.siege > C.run.siege ? 2 : 1) && this.t > T.nextBox && T.nx > 64) {
        let best = null,
          bw = 0.36;
        for (const p of T.ps) {
          if (!free(p) || !['CM', 'AM', 'DM'].includes(p.kind) || (p.kind === 'DM' && !p.k.box && p.e.box <= 1.05))
            continue;
          const w = this.envie(p, 'box', 0.6) * (0.5 + R() * 0.7);
          if (w > bw) {
            bw = w;
            best = p;
          }
        }
        if (best) {
          add(best, 'box', 4, { y: CY + (R() < 0.5 ? -1 : 1) * (2 + R() * 6) });
          T.nextBox = this.t + C.run.boxGap * (1 + R());
        }
      }
    }
  };
