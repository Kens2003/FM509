/** Pression, tacles, fautes, avantage et hors-jeu. */
import { CONFIG as C } from './config.js';
import { L, W, CY, clamp, hyp } from './outils.js';

export const Duels = (Base) =>
  class extends Base {
    pressure(p) {
      let s = 0;
      for (const o of this.opps(p)) {
        const d = hyp(o.x - p.x, o.y - p.y);
        if (d < 5) s += (1 - d / 5) * (1 - d / 7);
      }
      return clamp(s, 0, 1);
    }

    /* ================= DUELS ================= */
    duels() {
      const b = this.b,
        c = b.owner;
      if (!c || b.held) return;
      const t = 1 - c.team,
        D = this.T[t],
        R = this.R;
      for (const p of D.ps) {
        const d = hyp(p.x - b.x, p.y - b.y);
        if (p.gk) {
          /* il plonge dans les pieds */
          if (d > 1.6 || !this.inBox(t, b.x, b.y) || this.t < p.tackCd || this.t < p.down) continue;
          p.tackCd = this.t + 1.1;
          p.dvx = (b.x - p.x) * 2.5;
          p.dvy = (b.y - p.y) * 2.5;
          p.dive = this.t + 0.35;
          const u = R(),
            ok = 0.34 + p.sor * 0.014 - (c.dri - 14) * 0.015;
          if (u < ok) {
            p.s.save++;
            c.s.lost++;
            c.act = null;
            c.stun = this.t + 0.4;
            if (R() < 0.7) this.own(p, true);
            else {
              b.vx = this.dir[t] * (3 + R() * 4);
              b.vy = this.gauss() * 4;
              b.last = p;
              c.noTouch = this.t + 0.5;
              p.noTouch = this.t + 0.6;
              this.loose(c);
            }
            return;
          }
          if (R() < 0.07) {
            this.foul(p, c, false);
            return;
          }
          p.down = p.stun = this.t + 0.9;
          continue;
        }
        const cb = p.kind === 'CB',
          home = this.fx(t, b.x) < 34,
          sk = this.t < c.skill,
          fl = this.t < c.flair;
        if (d > (cb && home ? 1.6 : 1.45) || this.t < p.tackCd || this.t < p.stun) continue;
        if (!(D.press.includes(p) || p.intent === 'mark' || p.intent === 'chase' || d < 0.9)) continue;
        const dc = hyp(b.x - c.x, b.y - c.y),
          shield = hyp(p.x - c.x, p.y - c.y) < d - 0.15 ? 0.17 + 0.03 * c.e.corps : 0,
          box = this.inBox(t, b.x, b.y);
        const ch =
          C.tackle.base +
          (p.def - 14) * 0.021 -
          (c.dri - 14) * 0.017 +
          clamp(dc - 0.7, 0, 1.4) * 0.3 -
          shield +
          (p.st - c.st) * 0.1 +
          (this.t < c.recv + 0.4 ? 0.06 : 0) +
          (cb && home ? 0.07 : 0) +
          (sk ? (fl ? -0.16 : 0.05) : 0) +
          (this.age(c, p) > 0.4 ? 0.09 : 0) /* venu dans son dos */ +
          /* poussé vers son mauvais pied */
          (p.e.piedFaible && this.mauvaisCote(c, c.x + this.dir[c.team] * 5, c.y + c.vy)
            ? p.e.piedFaible * 0.03 * (1 - c.faible)
            : 0);
        const tact =
          D.lossT > this.t - 5 &&
          this.T[c.team].counter > this.t &&
          this.fx(c.team, b.x) > 35 &&
          this.fx(c.team, b.x) < 75;
        if (
          ch < C.tackle.min - 0.04 * p.e.tacle - (p.def < 11 ? 0.08 : 0) - (cb && home ? 0.08 : 0) &&
          !(tact && p.tr.tactical) &&
          R() > (sk ? 0.45 : 0.1)
        )
          continue;
        p.tackCd = this.t + C.tackle.cd;
        const u = R();
        if (u < ch) {
          p.s.tack++;
          D.s.tack++;
          c.s.lost++;
          c.act = null;
          if (R() < 0.55) {
            b.last = p;
            b.pass = null;
            this.own(p);
            c.stun = this.t + 0.45;
          } else {
            const a = Math.atan2(b.y - p.y, b.x - p.x) + this.gauss() * 0.6,
              s = 3.5 + R() * 3.5;
            b.vx = Math.cos(a) * s;
            b.vy = Math.sin(a) * s;
            b.last = p;
            c.noTouch = this.t + 0.4;
            c.stun = this.t + 0.3;
            this.loose(c);
          }
          return;
        }
        const pf =
          C.tackle.foul *
          (box ? C.tackle.boxFoul : 1) *
          (p.yellow ? 0.7 : 1) *
          (tact ? 1.5 : 1) *
          (tact && p.tr.tactical ? 1.6 : 1) *
          (0.7 + c.dri * 0.022) *
          (cb ? 1.2 : 1) *
          (sk ? 1.25 : 1) *
          c.e.faute *
          (1 + 0.12 * p.e.tacle);
        if (R() < pf) {
          this.foul(p, c, tact);
          return;
        }
        p.stun = this.t + ((sk ? 0.85 : 0.55) + R() * 0.35) * (1 - 0.25 * p.e.appuis);
        if (cb && home && R() < 0.4) c.stun = this.t + 0.22;
        c.wake = true;
        return;
      }
    }
    foul(p, c, tact) {
      const D = this.T[p.team],
        b = this.b,
        R = this.R,
        x = b.x,
        y = b.y;
      p.s.foul++;
      D.s.foul++;
      const danger = R();
      let card = null;
      if (danger < 0.004) card = 'red';
      else if (R() < (tact ? 0.4 : 0.1) * (p.yellow ? 0.2 : 1)) card = 'yellow';
      if (card) this.pendCard.push({ p, card });
      const hurt = R() < C.injury;
      if (hurt) this.pendInj = c;
      const pen = this.inBox(p.team, x, y),
        T = this.T[c.team];
      const open = !pen && !hurt && card !== 'red' && this.fx(c.team, c.x) > 45 && this.pressure(c) < 0.55 && R() < 0.4;
      p.stun = this.t + 0.8;
      if (open) {
        this.adv = { team: c.team, x, y, until: this.t + 2.2 };
        c.wake = true;
        return;
      }
      if (pen) this.dead('penalty', c.team, this.dir[c.team] > 0 ? L - 11 : 11, CY, 6.5, 7.5);
      else this.freeKick(c.team, x, y);
    }
    freeKick(t, x, y) {
      const near = this.fx(t, x) > 72;
      this.dead('freekick', t, clamp(x, 1, L - 1), clamp(y, 1, W - 1), near ? 5 : this.R() < 0.35 ? 2 : 3.6, 7.5);
    }
    offside(p) {
      this.T[p.team].s.off++;
      if (this.b.pass) {
        this.b.pass.from.s.lost++;
        if (this.b.pass.juste && this.fx(p.team, p.x) > 84)
          this.ev('var', `Position de ${p.name} vérifiée, hors-jeu confirmé`, p.team);
      }
      this.dead('freekick', 1 - p.team, p.x, p.y, 3.8, 7);
    }
  };
