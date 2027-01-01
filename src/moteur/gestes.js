/** Exécution des passes, dégagements et tirs. */
import { CONFIG as C } from './config.js';
import { L, W, CY, G, clamp, hyp, angDiff, segDist } from './outils.js';
import { launch } from './ballon.js';
import { xgF } from './evaluation.js';

export const Gestes = (Base) =>
  class extends Base {
    /* ================= GESTES : la technique règle la précision ================= */
    footPenalty(p, X, Y) {
      if (!this.mauvaisCote(p, X, Y)) return 1;
      /* un pied faible médiocre coûte cher ; un ambidextre ne perd presque rien */
      return p.pied === 'B' ? 1.05 : 1.02 + 0.45 * (1 - p.faible);
    }
    /** Le geste demande-t-il l'autre pied ? */
    mauvaisCote(p, X, Y) {
      const a = angDiff(p.face, Math.atan2(Y - p.y, X - p.x));
      return p.pied === 'G' ? a < -0.5 : a > 0.5;
    }
    /** Garde la trace d'un geste technique ; il ne change rien au jeu par lui-même. */
    noterGeste(p, nom) {
      this.gestes.push({ t: this.t, pas: this.pas, min: this.minute(), team: p.team, name: p.name, nom });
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
        qualite = o.kind === 'cross' ? (p.pas + p.q.centre) / 2 : p.pas,
        tour = Math.abs(angDiff(p.face, Math.atan2(Y0, X0))),
        talon = !dead && !o.loft && tour > 2.2 && d < 11 && p.tec > 15.5 && this.R() < (p.tec - 15) * 0.14,
        exterieur =
          !dead &&
          !talon &&
          d > 9 &&
          p.faible < 0.7 &&
          p.q.effet > (p.e.exterieur ? 14.5 : 16) &&
          this.mauvaisCote(p, o.tx, o.ty) &&
          this.R() < 0.3 + p.e.exterieur,
        s =
          (C.pass.sigma + C.pass.sigmaSkill * (1 - qualite / 20)) *
          p.forme *
          (1 + 0.8 * p.press + 0.045 * v + 0.5 * (1 - p.st)) *
          (talon || exterieur ? 1.08 : this.footPenalty(p, o.tx, o.ty)) *
          (o.loft ? 1.25 : 1) *
          (dead ? 0.8 : 1) *
          (this.t < p.flair ? 0.6 : 1);
      /* une transversale demande plus que de la précision : la voir partir, être bien orienté, viser un joueur calme */
      const large =
        o.sw && !dead
          ? C.pass.transversale *
            (1 + 0.3 * clamp(tour - 0.5, 0, 2)) *
            (1.4 - (p.vis + p.tec) / 80) *
            (1 + 0.25 * clamp((d - 34) / 20, 0, 1)) *
            (1 + 0.03 * hyp(o.m.vx, o.m.vy))
          : 1;
      const a = Math.atan2(Y0, X0) + this.gauss() * s * large,
        k = 1 + this.gauss() * s * (o.sw ? C.pass.renverse * large : 1.3);
      if (talon) this.noterGeste(p, 'talonnade');
      if (exterieur) this.noterGeste(p, 'exterieur');
      if (o.kind === 'cross') p.s.cross++;
      if (o.sw) T.s.renversements++;
      if (o.loft) {
        const D = d * k,
          t = p.team,
          cr = o.kind === 'cross',
          x = this.fx(t, b.x),
          w = this.fy(t, b.y) < CY ? -1 : 1;
        let X = b.x + Math.cos(a) * D,
          Y = b.y + Math.sin(a) * D,
          /* une transversale descend sur la poitrine : elle s'amortit, au lieu de rebondir par-dessus le receveur */
          Z = cr ? (d < 17 ? 1.5 : 1.9) - 0.15 * p.e.tendu : d > 22 && o.kind === 'loft' ? 0.95 : 0,
          F = o.T * (cr && d < 17 ? 0.88 : 1) * (cr ? 1 - 0.05 * p.e.tendu : 1),
          cu = cr ? (this.R() < 0.5 ? 3.5 : -3.5) : d > 30 ? (this.R() - 0.5) * 4 : 0;
        if (cr && x > 82 && this.R() < 0.05) {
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
      if (o.sw && !p.gk && (o.kind === 'foot' || o.kind === 'loft') && (!dead || dead === 'freekick'))
        this.renverse = { t: p.team, cause: null };
      /* une-deux : la course suit la passe */
      const x = this.fx(p.team, p.x);
      if (
        !dead &&
        !p.gk &&
        o.d < 18 &&
        x > 40 &&
        p.kind !== 'CB' &&
        p.kind !== 'DM' &&
        p.res > 0.35 &&
        !T.tok.some((q) => q.type === 'depth') &&
        this.fx(p.team, o.tx) > x - 3 &&
        this.R() < 0.2 * this.envie(p, 'give', 0.55 + p.tec * 0.02)
      ) {
        T.tok.push({
          p,
          type: 'depth',
          retour: o.m,
          t0: this.t,
          until: this.t + 3,
          y: clamp(this.fy(p.team, p.y) + (this.fy(p.team, p.y) < CY ? 3 : -3), 6, 62),
        });
        T.nextDepth = this.t + 3;
        p.wake = true;
      }
    }
    /**
     * Issue d'un changement d'aile, comptée une seule fois : le ballon arrive à un coéquipier qui le garde, l'adversaire
     * l'intercepte, le contrôle est manqué puis perdu, le ballon sort, ou le jeu s'arrête (hors-jeu, faute).
     */
    suivreRenversement(issue) {
      const r = this.renverse;
      if (!r) return;
      this.renverse = null;
      this.T[r.t].s[issue]++;
    }
    regPass(p, m, X, Y, T, kind, noOff) {
      const b = this.b,
        t = p.team;
      b.pass = { from: p, to: m, team: t, x: X, y: Y, t: this.t, eta: this.t + T, kind, x0: this.fx(t, p.x) };
      m.meet = null;
      m.wake = true;
      if (!noOff) {
        const xs = this.T[1 - t].ps.map((q) => this.fx(t, q.x)).sort((a, z) => z - a),
          l = Math.max(52.5, xs[1] || 0, this.fx(t, p.x));
        const s = new Set();
        for (const q of this.mates(p)) if (q !== p && this.fx(t, q.x) > l + 0.15) s.add(q.id);
        b.off = s.size ? s : null;
        /* à quelques centimètres de la ligne : la vidéo regardera si l'action va au bout */
        b.pass.juste = Math.abs(this.fx(t, m.x) - l) < C.ball.litige;
      }
      for (const q of this.opps(p)) if (hyp(q.x - X, q.y - Y) < 9) q.wake = true;
    }
    clear(p) {
      const t = p.team,
        y = this.fy(t, p.y),
        a = (y < CY ? -1 : 1) * (0.25 + this.R() * 0.6),
        T = 1.7 + this.R() * 0.6,
        v = 15 + this.R() * 6;
      if (this.fx(t, p.x) < 9 && p.press > 0.4 && Math.abs(y - CY) > 5 && this.R() < 0.55) {
        /* sous pression près de sa ligne : corner plutôt que ballon perdu devant le but */
        this.kick(p, -this.dir[t] * 9, (y < CY ? -1 : 1) * this.dir[t] * 5, 1.5, 0);
        return;
      }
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
        z0 = m.head ? b.z : 0,
        vz0 = b.z;
      let cone = 0;
      for (const o of this.opps(p)) {
        if (o.gk) continue;
        const ox = this.fx(t, o.x);
        if (ox > x && segDist(ox, this.fy(t, o.y), x, y, L, CY) < 0.5 + 2.6 * clamp((ox - x) / (L - x + 0.01), 0, 1))
          cone += ox - x < 8 ? 1 : 0.6;
      }
      const xg = m.pen
        ? 0.76
        : xgF(x, y) *
          Math.pow(0.8, m.fk ? 1 : cone) *
          (1 - 0.3 * p.press) *
          (m.head ? 0.55 : 1) *
          (m.back ? 0.6 : 1) *
          (m.volee ? 0.8 : 1);
      p.s.shot++;
      T.s.shot++;
      this.menaces[t].push(this.lastPass ? this.fy(1 - t, this.lastPass.from.y) : this.fy(1 - t, b.y));
      p.s.xg += xg;
      T.s.xg += xg;
      if (d > 17.5 && !m.pen) T.s.far++;
      /* le passeur est connu dès la frappe : un tir contré puis rentré garde sa passe, un ballon repoussé la perd */
      const lp = !m.pen && !m.fk && this.lastPass?.to === p && this.lastPass.from !== p ? this.lastPass : null,
        passeur = lp && this.t - lp.t < 12 ? lp.from : null;
      if (passeur && this.t - lp.t < 6) {
        passeur.s.key++;
        if (xg > 0.15) passeur.s.occ++;
      }
      const rebond = !m.pen && !m.fk && this.repousse && this.repousse.team === t && this.t - this.repousse.t < 4;
      this.repousse = null;
      const sk = m.pen
          ? 13.5 + p.q.pen * 0.2
          : m.fk
            ? p.q.cf
            : m.head
              ? p.tet
              : m.volee
                ? (p.tir + p.q.volee) / 2
                : d > 18
                  ? p.loi
                  : p.tir,
        v = hyp(p.vx, p.vy),
        autre = !m.head && !m.pen && !m.fk && this.mauvaisCote(p, this.fx(t, L), CY),
        /* extérieur du pied fort plutôt qu'un mauvais pied trop faible */
        ext = autre && p.faible < 0.6 && p.q.effet > 16 && d < 22 && R() < 0.35,
        talon = !m.head && !m.pen && d < 9 && Math.cos(p.face) * this.dir[t] < -0.3 && p.tec > 15 && R() < 0.5,
        wp = m.head ? 1.5 : ext || talon ? 1.1 : autre ? this.footPenalty(p, this.fx(t, L), CY) : 1;
      const sig =
        (C.shot.sigma + C.shot.sigmaSkill * (1 - sk / 20)) *
        (m.pen ? C.penalty.dispersion : (1 + 0.7 * p.press + 0.03 * v + 0.3 * (1 - p.st)) * wp * (m.volee ? 1.25 : 1)) *
        p.forme *
        /* placer son tir ou l'appuyer : la précision et la vitesse s'échangent */
        (1 - p.e.place) *
        (1 + (p.e.puissance - 1) * 0.8);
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
          R() < (this.t < p.flair ? 0.7 : 0.25 * p.e.lob),
        pan = m.pen && p.tec > 17 && R() < 0.08,
        /* plat du pied enroulé : rentré sur son pied fort, loin du gardien */
        enroule =
          !m.head &&
          !m.pen &&
          !m.fk &&
          !m.volee &&
          !chip &&
          !talon &&
          !ext &&
          !autre &&
          d > 13 &&
          d < 27 &&
          Math.abs(y - CY) > 2.5 &&
          y < CY === (p.pied !== 'G') &&
          p.q.effet > 14.5 &&
          R() < (p.q.effet - 13) * 0.2 * p.e.enroule,
        plonge = m.head && vz0 < 1.55 && v > 3.5 && p.q.detente > 12 && R() < 0.35;
      const gy = g ? this.fy(t, g.y) : CY,
        side = (gy > CY + 0.4 ? -1 : gy < CY - 0.4 ? 1 : R() < 0.5 ? -1 : 1) * (R() < 0.78 ? 1 : -1),
        ay = pan ? CY + this.gauss() * 0.3 : CY + side * (m.pen ? C.penalty.ecart + R() * 0.9 : 1.7 + R() * 1.5),
        ah = m.head ? 0.4 + R() * 1.3 : 0.3 + R() * R() * 2;
      const sp = pan
          ? 11.5
          : chip
            ? hyp(L - x, y - CY) / 1.35
            : m.head
              ? (11 + p.tet * 0.3) * (m.back ? 0.75 : 1)
              : m.pen
                ? 23 + R() * 3
                : clamp(20 + sk * 0.4 + this.gauss() * 1.6, 17, 30) *
                  p.e.puissance *
                  (1 - p.e.place) *
                  (talon ? 0.62 : enroule ? 0.93 : autre && !ext ? 0.9 + 0.1 * p.faible : 1),
        D = hyp(L - x, ay - y),
        F = D / sp,
        cu = !m.head && !m.pen && (p.tr.curl || m.fk) && d > 15 ? (y < CY ? 1 : -1) * (p.pied === 'G' ? -1 : 1) * 6 : 0;
      const cs = chip || pan || talon ? 0 : enroule ? (y < CY ? 7 : -7) : p.tr.curl && y < CY ? 6 : m.fk ? cu : 0,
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
      const e = this.gauss() * sig * (m.back ? 1.4 : 1) * (enroule ? 0.93 : 1) * (this.t < p.flair ? 0.75 : 1),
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
      const type = m.pen
        ? pan
          ? 'panenka'
          : 'penalty'
        : m.fk
          ? 'coupFranc'
          : m.head
            ? plonge
              ? 'tetePlongeante'
              : 'tete'
            : talon
              ? 'talonnade'
              : chip
                ? d > 15
                  ? 'lob'
                  : 'pichenette'
                : m.volee
                  ? m.volee
                  : enroule
                    ? 'enroule'
                    : ext
                      ? 'exterieur'
                      : m.direct
                        ? 'reprise'
                        : d > 20
                          ? 'loin'
                          : 'tir';
      if (
        ['panenka', 'tetePlongeante', 'talonnade', 'lob', 'pichenette', 'volee', 'demiVolee', 'retourne'].includes(type)
      )
        this.noterGeste(p, type);
      else if (enroule || ext) this.noterGeste(p, type);
      b.shot = this.lastShot = {
        ...{ type, rebond, passeur, avant: passeur ? (lp.avant ?? null) : null, d, origine: this.origine(t) },
        corps: m.head
          ? 'tete'
          : autre && !ext && !talon
            ? p.pied === 'G'
              ? 'droit'
              : 'gauche'
            : p.pied === 'G'
              ? 'gauche'
              : 'droit',
        centre: !!passeur && lp.kind === 'cross',
        juste: !!passeur && !!lp.juste,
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
