/** Pas de décision et place de chacun dans le bloc équipe. */
import { CONFIG as C } from './config.js';
import { L, W, CY, clamp, lerp, hyp, smooth } from './outils.js';

export const Bloc = (Base) =>
  class extends Base {
    /* ================= PAS DE DÉCISION : 0,25 s ================= */
    ai() {
      const b = this.b;
      this.buf.unshift(this.buf.pop());
      this.buf[0].x = this.mode === 'dead' && this.rs ? this.rs.x : clamp(b.x, 0, L);
      this.buf[0].y = this.mode === 'dead' && this.rs ? this.rs.y : clamp(b.y, 0, W);
      this.n = (this.n || 0) + 1;
      for (const T of this.T) this.readShape(T);
      this.lookAround();
      if (this.mode === 'dead') {
        this.deadTargets();
        return;
      }
      for (const p of this.pl) p.press = p === b.owner ? this.pressure(p) : 0;
      for (const T of this.T) this.assign(T);
      for (const p of this.pl)
        if (p.wake || (p.id + this.n) % 2 === 0) {
          p.wake = false;
          this.think(p);
        }
      if (this.mode !== 'play') return;
      this.duels();
      if (this.mode !== 'play') return;
      for (const p of this.pl) this.steer(p);
    }
    readShape(T) {
      if (T.cible) this.glisserPlan(T);
      const t = T.t,
        att = this.poss === t,
        o = this.T[1 - t],
        A = this.avg(att ? 12 : 8),
        N = this.avg(4),
        c = this.b.owner;
      T.shape = clamp(T.shape + (att ? 0.1 : -0.1), 0, 1);
      T.bx = this.fx(t, A.x);
      T.by = this.fy(t, A.y);
      T.nx = this.fx(t, N.x);
      T.ny = this.fy(t, N.y);
      /* ballon gardé sans avancer : au-delà de la patience du plan, il faut jouer vers l'avant, et l'adversaire sort */
      if (!att || !T.plan.patience) T.usure = 0;
      else {
        /* mieux passer que l'adversaire permet de garder plus longtemps sans être pris */
        if (this.n % 40 === 1 || T.aise === undefined) this.jauger(T, o);
        const temps = T.plan.patience * clamp(1 + C.usure.niveau * T.aise, 0.3, 2.5),
          loin = 1 - smooth(62, 80, T.bx),
          long = clamp((this.t - T.recT - temps) / temps, 0, 1);
        T.usure += clamp(long * loin - T.usure, -0.1, 0.05);
      }
      const m = this.clock / 60,
        df = this.score[t] - this.score[1 - t];
      T.risk = df < 0 ? (m > 80 ? 2 : m > 65 ? 1 : 0) : df > 0 && m > 55 ? -1 : 0;
      /* siège : après un long moment chez l'adversaire, toute l'équipe campe plus haut */
      T.siege = clamp((T.siege || 0) + (att && T.bx > 60 ? 0.035 : att ? -0.03 : -0.012), 0, 1);
      const off = clamp(5 + 0.6 * T.bx + (T.risk > 0 ? 3 : 0) + T.siege * 5, 13, 60);
      let push = T.plan.defShift + (T.risk < 0 ? -5 : T.risk > 0 ? 3 : 0);
      if (!att && c) {
        const face = -Math.cos(c.face) * this.dir[t];
        if (face > 0.3 && c.press < 0.3) push -= 3;
        else if (face < -0.3) push += 2;
      }
      T.push += (push - T.push) * 0.12;
      let def = clamp(6.5 + 0.5 * T.bx + T.push, 7, T.plan.maxLine);
      T.alert = false;
      if (!att) {
        let X = 99;
        if (c) {
          const v = -c.vx * this.dir[t];
          if (v > 3) X = this.fx(t, c.x) - v * 1.1;
        } else if (this.b.pass) {
          const x = this.fx(t, this.b.pass.x);
          if (x < T.bx - 8) X = x;
        }
        if (X < T.bx) {
          def = Math.min(def, 6.5 + 0.5 * lerp(T.bx, X, 0.75) + T.push, Math.max(6, X - 2));
          T.alert = X < T.line + 14;
        }
      }
      def = Math.min(def, Math.max(6.5, T.bx - 1));
      def = Math.max(def, 6);
      T.line += T.alert ? clamp(def - T.line, -1.7, 1) : clamp(lerp(def, off, T.shape) - T.line, -1.5, 1) * 0.5;
      const xs = o.ps.map((p) => this.fx(t, p.x)).sort((a, b) => b - a),
        ol = Math.max(52.5, xs[1] || 0, this.fx(t, this.b.x));
      T.offl = ol;
      T.offS = T.offS === undefined ? ol : T.offS + (ol - T.offS) * 0.5;
    }
    /** Rapport de forces balle au pied : `maitrise` et `domine` vont de 0 à 1, jamais les deux à la fois. */
    jauger(T, o) {
      T.aise = this.aisance(T) - this.aisance(o);
      T.maitrise = smooth(C.force.seuil, C.force.plein, T.aise);
      T.domine = smooth(C.force.seuil, C.force.plein, -T.aise);
    }
    /** Passe, technique et vision des joueurs de champ, sur 20. */
    aisance(T) {
      const l = T.ps.filter((p) => !p.gk);
      return l.reduce((s, p) => s + p.pas + p.tec + p.vis, 0) / (3 * l.length);
    }
    /** Un nouveau système s'installe en marchant : chaque repère glisse, aucun joueur n'est déplacé d'un coup. */
    glisserPlan(T) {
      let reste = 0;
      for (const phase of ['off', 'def'])
        for (const [k, c] of Object.entries(T.cible[phase])) {
          const q = (T.plan[phase][k] ??= [...c]);
          for (const i of [0, 1]) {
            const e = c[i] - q[i];
            q[i] += clamp(e, -0.5, 0.5);
            reste += Math.abs(c[i] - q[i]);
          }
        }
      if (reste < 0.01) T.cible = null;
    }
    /* place dans le bloc, repère de l'équipe */
    place(p) {
      const T = this.T[p.team],
        S = p.slot,
        o = T.plan.off[p.cle],
        d = T.plan.def[p.cle],
        s = T.shape;
      if (p.gk) return this.keeperPlace(p, T);
      const po = p.pl.off || [0, 0],
        pd = p.pl.def || [0, 0],
        e = p.e,
        /* « vers l'axe » dépend du côté où il joue ; un joueur axial n'a pas de côté */
        vers = (y) => (y < CY - 6 ? 1 : y > CY + 6 ? -1 : 0);
      const fx = this.fx(p.team, p.x),
        fy = this.fy(p.team, p.y),
        nearW = clamp((15 - hyp(fx - T.nx, fy - T.ny)) / 15, 0, 1) * 0.5;
      const bx = lerp(T.bx, T.nx, nearW),
        by = lerp(T.by, T.ny, nearW);
      let up = o[0] + po[0] + e.offX;
      if (T.plan.lateralGaucheOffensif && S === 'LB') up = lerp(4, 23, smooth(38, 62, bx));
      else if (S === 'LB' || S === 'RB') up *= lerp(0.55, 1, smooth(25, 55, bx));
      let xo = T.line + up * clamp((103 - T.line) / 44, 0.8, 1),
        yo = o[1] + po[1] + vers(o[1]) * e.offY + (by - CY) * (p.kind === 'W' || p.kind === 'FB' ? 0.08 : 0.22);
      if (s > 0.3) {
        const low = 1 - smooth(26, 42, bx),
          side = yo < CY ? -1 : 1,
          near = clamp(((by - CY) * side) / 16, -1, 1);
        if (p.kind === 'CB')
          yo += side * 4 * low; // sortie de balle : centraux écartés
        else if (S === 'DM') {
          xo -= low * (T.three ? 8 : 2);
        } // la sentinelle décroche entre eux, une fois sur deux
        else if (S === 'CM') {
          xo += low * 2;
          xo += near < 0 ? -2 : 1.5;
        } // l'autre milieu s'étage : jamais sur la même ligne
        else if (p.kind === 'FB') {
          xo += near > 0 ? near * 4 * (1 - low) : near * 7 * (1 - low);
          if (near < 0) yo += side * near * 8 * (1 - low);
        } // côté ballon il monte, à l'opposé il resserre
        else if (S === 'ST') yo += Math.sin(this.t / 7 + p.id) * 5; // il change de zone, d'un central à l'autre
        /* ballon sur l'aile près de la surface : premier poteau, second poteau, retrait */
        const cr = smooth(72, 84, T.nx) * smooth(9, 16, Math.abs(T.ny - CY)) * s,
          w = T.ny < CY ? -1 : 1;
        if (cr > 0) {
          let q = null;
          if (S === 'ST')
            q = p.rang
              ? [95.5, CY - w * 5.5]
              : (e.poteau ? e.poteau > 0 : p.tr.near || Math.sin(this.t / 5) > 0)
                ? [98.5, CY + w * 3.5]
                : [96, CY - w * 1];
          else if (p.kind === 'W' && side !== w) q = [97, CY - w * 6.5];
          else if (S === 'AM') q = [91.5, CY + w * 2];
          else if (S === 'CM') q = [86, CY - w * 3];
          if (q) {
            if (p.rang && S !== 'ST') q = [q[0] - 4 * p.rang, q[1] - w * 4 * p.rang];
            xo = lerp(xo, q[0], cr);
            yo = lerp(yo, q[1], cr);
          }
        }
      }
      const deep = clamp((T.bx - 6) / 24, 0.55, 1);
      let xd = T.line + (d[0] + pd[0] + e.defX) * deep,
        yd = d[1] + pd[1] + vers(d[1]) * e.defY + (by - CY) * (T.bx < 22 ? 0.3 : 0.42);
      if (T.risk > 0 && p.kind === 'FB') xo += 3;
      if (p.kind === 'ST') xo = Math.max(xo, lerp(xo, T.offS - 1.5, 0.65));
      else if (p.kind === 'W') xo = Math.max(xo, lerp(xo, T.offS - 3, 0.4));
      if (p.kind !== 'CB' && p.kind !== 'FB') xo = Math.min(xo, T.offS - 0.8);
      else xo = Math.min(xo, T.offS - 0.8);
      if (p.ecart && this.t < p.ecart.fin) {
        xo += p.ecart.x;
        yo += p.ecart.y;
      }
      return { x: clamp(lerp(xd, xo, s), 3, 102), y: clamp(lerp(yd, yo, s), 3, W - 3) };
    }
  };
