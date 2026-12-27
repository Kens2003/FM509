/** Qui a le ballon, passes réussies et changements de possession. */
import { CONFIG as C } from './config.js';
import { clamp, lerp, hyp } from './outils.js';

export const Possession = (Base) =>
  class extends Base {
    /* ================= POSSESSION ================= */
    own(p, held) {
      const b = this.b,
        bp = b.pass,
        T = this.T[p.team];
      if (b.off && b.off.has(p.id)) {
        this.offside(p);
        return false;
      }
      if (this.renverse)
        this.suivreRenversement(
          p.team === this.renverse.t ? 'renvReussis' : this.renverse.cause ? 'renvControles' : 'renvInterceptes',
        );
      if (bp) {
        if (bp.team === p.team && bp.from !== p) {
          bp.from.s.ok++;
          T.s.ok++;
          this.recue(bp, p);
          if (this.seq.t !== p.team) this.endSeq();
          this.seq.t = p.team;
          this.seq.n++;
          if (bp.kind === 'deep') T.s.through++;
          if (bp.sw) T.s.switch++;
        } else if (bp.team !== p.team) {
          bp.from.s.lost++;
          p.s.inter++;
          T.s.inter++;
          this.T[p.team].trig = 0;
        }
      }
      b.owner = p;
      b.held = !!held;
      b.pass = null;
      b.shot = null;
      b.off = null;
      b.last = p;
      b.next = 0;
      b.freeT = 0;
      if (this.poss !== p.team) this.turnover(p.team);
      p.recv = this.t;
      p.act = null;
      p.carry = null;
      p.wake = true;
      p.look = p.face;
      p.moving = true;
      this.setHold(p);
      this.eclore(p);
      for (const Q of this.T) {
        Q.chaser = null;
      }
      T.tok = T.tok.filter((k) => k.p !== p);
      if (this.adv && this.adv.team !== p.team) {
        const a = this.adv;
        this.adv = null;
        this.freeKick(a.team, a.x, a.y);
        return false;
      }
      return true;
    }
    /** Une passe arrive : dernière passe, avant-dernière passe et combinaisons à deux ou trois. */
    recue(bp, p) {
      const T = this.T[p.team],
        q = this.lastPass,
        suite = q && q.to === bp.from && this.t - q.t < 10,
        avant = suite && q.from !== p ? q.from : null;
      if (bp.kind === 'cross') bp.from.s.crossOk++;
      this.lastPass = {
        from: bp.from,
        to: p,
        t: this.t,
        kind: bp.kind,
        juste: !!bp.juste,
        avant,
        x: bp.x0,
        depart: bp.t,
        tete: suite ? q : null,
      };
      if (!suite || bp.kind === 'throw') return;
      const x = this.fx(p.team, p.x),
        une = bp.t - q.t < 1.3;
      if (q.from === p) {
        if (this.t - q.depart < 5 && x > q.x + 4) T.s.unedeux++;
      } else {
        if (une && x > q.x + 6 && T.tok.some((k) => k.p === p && k.type !== 'drop')) T.s.troisieme++;
        const z = q.tete;
        if (z && z.from === p && this.t - z.depart < 9) T.s.triangle++;
      }
      q.tete = null;
    }
    setHold(p) {
      const T = this.T[p.team];
      let m = 9;
      for (const o of this.opps(p)) m = Math.min(m, hyp(o.x - p.x, o.y - p.y));
      const s = clamp((m - 2) / 7, 0, 1);
      p.holdT =
        this.t +
        (p.gk
          ? this.t < this.T[p.team].counter && this.R() < 0.75 + 0.15 * p.e.main
            ? 0.15
            : (1 + this.R() * 1.2) * (this.score[p.team] > this.score[1 - p.team] ? p.e.mene : 1) * (1 - 0.3 * p.e.main)
          : clamp(
              lerp(C.hold.min, C.hold.max, s) *
                (0.55 + this.R() * 0.5) *
                (p.tr.hold || 1) *
                (p.e.tempo / (T.rythme || 1)),
              0.15,
              2.6,
            ));
    }
    /** D'où vient l'action : coup de pied arrêté récent, ballon récupéré haut, contre, ou construction. */
    origine(t) {
      const f = this.phaseJeu,
        durees = { penalty: 6, corner: 9, freekick: 9, throw: 12, contre: 14, pressing: 7 };
      return f && f.team === t && this.t - f.t < (durees[f.type] ?? 0) ? f.type : 'construit';
    }
    endSeq() {
      if (this.seq.n >= 8 && this.seq.t >= 0) this.T[this.seq.t].s.seq8++;
      this.seq = { t: -1, n: 0 };
    }
    turnover(t) {
      const o = 1 - t,
        A = this.T[t],
        D = this.T[o],
        bx = this.fx(t, this.b.x);
      this.endSeq();
      this.poss = t;
      this.lastPass = null;
      A.recT = this.t;
      D.lossT = this.t;
      A.tok = [];
      D.tok = [];
      A.marks = [];
      D.marks = [];
      A.press = [];
      D.press = [];
      A.trig = 0;
      let n = 0;
      for (const q of D.ps) if (!q.gk && this.fx(t, q.x) < bx + 1) n++;
      A.counter = n >= 4 ? this.t + 5 : 0;
      if (n >= 4) A.s.counter++;
      this.phaseJeu = { team: t, t: this.t, type: bx > 62 ? 'pressing' : n >= 4 ? 'contre' : 'construit' };
      D.counter = 0;
      A.nextDepth = n >= 4 ? 0 : this.t + 1;
      D.cpress =
        this.fx(o, this.b.x) > 40 && (D.plan.counterPress || D.siege > 0.5) ? this.t + (D.plan.counterPress || 3) : 0;
      A.three = this.R() < 0.45;
      A.cpress = 0;
      for (const q of this.pl) if (hyp(q.x - this.b.x, q.y - this.b.y) < 25) q.wake = true;
    }
  };
