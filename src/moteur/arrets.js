/** Coups de pied arrêtés, cartons et remplacements. */
import { CONFIG as C } from './config.js';
import { L, W, CY, clamp, hyp } from './outils.js';
import { launch } from './ballon.js';
import { xgF } from './evaluation.js';

export const Arrets = (Base) =>
  class extends Base {
    /* ================= ARRÊTS DE JEU ================= */
    /** Deux ailiers changent de côté pendant un arrêt : ils rejoignent leur nouvelle place en marchant. */
    echanger(T) {
      const [a, b] = T.ps.filter((p) => p.kind === 'W');
      if (!b || !(a.e.echange || b.e.echange) || this.t < (T.nextEchange ?? 420)) return;
      T.nextEchange = this.t + 600 + this.R() * 900;
      for (const k of ['cle', 'slot', 'rang']) [a[k], b[k]] = [b[k], a[k]];
      a.adjT = b.adjT = -9;
    }
    dead(type, team, x, y, min, max) {
      const b = this.b;
      this.suivreRenversement(['throw', 'goalkick', 'corner'].includes(type) ? 'renvSortis' : 'renvAutres');
      this.endSeq();
      this.adv = null;
      if (b.owner) b.owner.act = null;
      b.owner = null;
      b.held = false;
      b.pass = null;
      b.shot = null;
      b.off = null;
      this.mode = 'dead';
      this.poss = team;
      this.rs = { type, team, x, y, t0: this.t, min, max, taker: null, spot: false };
      if (['goalkick', 'throw', 'freekick'].includes(type)) for (const T of this.T) this.echanger(T);
      for (const T of this.T) {
        T.tok = [];
        T.marks = [];
        T.press = [];
        T.chaser = null;
        T.counter = 0;
        T.cpress = 0;
        T.trig = 0;
      }
      for (const p of this.pl) {
        p.act = null;
        p.carry = null;
        p.stun = Math.min(p.stun, this.t + 0.3);
        p.intent = 'place';
        p.meet = null;
      }
      for (const { p, card } of this.pendCard) this.giveCard(p, card);
      this.pendCard = [];
      if (this.pendInj) {
        const p = this.pendInj;
        this.pendInj = null;
        if (this.pl.includes(p) && !p.gk) {
          this.ev('injury', p.name + ' se blesse', p.team);
          p.hurt = true;
          p.st = Math.min(p.st, 0.4);
          this.T[p.team].need.push(p);
        }
      }
      if (this.direction) this.arretUtile();
      else this.maybeSubs();
      this.pickTaker();
    }
    giveCard(p, card) {
      if (!this.pl.includes(p)) return;
      const T = this.T[p.team];
      if (card === 'yellow') {
        p.yellow++;
        T.s.yellow++;
        this.ev('yellow', p.name, p.team);
        if (p.yellow > 1) card = 'red';
      }
      if (card === 'red') {
        T.s.red++;
        p.red = true;
        this.ev('red', p.name + ' est exclu', p.team);
        this.removePlayer(p);
        if (!this.direction && ['CB', 'FB', 'DM', 'GK'].includes(p.kind)) {
          const r = T.ps.find((q) => q.slot === 'AM') || T.ps.find((q) => q.slot === 'LW');
          if (r) {
            r.slot = p.slot;
            r.kind = p.kind;
            r.gk = p.kind === 'GK';
            if (r.gk) {
              r.ref = 6;
              r.sor = 6;
            }
          }
        }
      }
    }
    removePlayer(p) {
      const T = this.T[p.team];
      T.ps = T.ps.filter((q) => q !== p);
      this.pl = this.pl.filter((q) => q !== p);
      p.s.min1 = this.minute();
      p.off = true;
      this.leavers.push(p);
      if (this.rs && this.rs.taker === p) this.pickTaker();
    }
    maybeSubs() {
      const m = this.clock / 60;
      for (const T of this.T) {
        T.need = T.need.filter((p) => T.ps.includes(p));
        while (T.need.length && T.subs < C.subs.max) {
          const p = T.need.shift();
          if (!this.sub(T, p)) break;
        }
        if (m < C.subs.from || T.subs >= C.subs.max || m < T.subAt[T.subs]) continue;
        const w = { GK: -9, CB: -0.35, FB: -0.08, DM: 0, CM: 0.1, W: 0.12, AM: 0.1, ST: 0.1 };
        const c = T.ps
          .filter((p) => !p.s.min0)
          .map((p) => ({ p, v: 1 - p.st + w[p.kind] + (p.yellow ? 0.06 : 0) + this.R() * 0.12 }))
          .sort((a, b) => b.v - a.v);
        for (const q of c.slice(0, 5)) if (this.sub(T, q.p)) break;
      }
    }
    sub(T, p) {
      let k = T.bench.findIndex((q) => q.role.split(' ').includes(p.slot));
      if (k < 0 && p.hurt) k = T.bench.findIndex((q) => !q.gk);
      if (k < 0) return false;
      this.entrer(T, p, T.bench[k]);
      return true;
    }
    /** `n` prend la place de `p`. Un sorti ne revient pas : il n'est plus sur le banc. */
    entrer(T, p, n) {
      T.bench.splice(T.bench.indexOf(n), 1);
      T.subs++;
      n.slot = p.slot;
      n.kind = p.kind;
      n.cle = p.cle;
      n.rang = p.rang;
      /* un vrai gardien entre : celui qui dépannait au but reprend la place libérée dans le champ */
      const d = n.gk && T.ps.find((q) => q.depanne && q !== p);
      if (d) {
        for (const k of ['slot', 'kind', 'cle', 'rang']) [n[k], d[k]] = [d[k], n[k]];
        d.gk = d.depanne = false;
      } else if (n.slot === 'GK') this.garderLeBut(n);
      n.s.min0 = this.minute();
      T.all.push(n);
      this.removePlayer(p);
      n.x = n.px = 52.5;
      n.y = n.py = this.dir[0] > 0 ? W + 1 : -1;
      n.y = n.py = W + 1.2;
      n.tx = n.x;
      n.ty = n.y;
      for (let i = 0; i < 8; i++) n.h.push({ x: n.x, y: n.y, vx: 0, vy: 0 });
      T.ps.push(n);
      this.pl.push(n);
      this.ev('sub', n.name + ' remplace ' + p.name, T.t);
      Object.assign(this.events.at(-1), { entre: n, sort: p });
    }
    pickTaker() {
      const r = this.rs,
        ps = this.T[r.team].ps,
        by = (s) => ps.find((p) => p.slot === s),
        nm = this.data[r.team].tireur,
        star = ps.find((p) => p.name === nm);
      let k = null;
      const f = this.fx(r.team, r.x);
      if (r.type === 'kickoff') k = by('ST') || by('AM');
      else if (r.type === 'goalkick') k = ps.find((p) => p.gk);
      else if (r.type === 'penalty' || r.type === 'corner' || (r.type === 'freekick' && f > 68))
        k =
          this.tireurDe(r.type, r.team) ||
          star ||
          ps.filter((p) => !p.gk).sort((a, b) => b.tec + b.loi - a.tec - a.loi)[0];
      if (r.type === 'corner' && k && hyp(k.x - r.x, k.y - r.y) > 55) k = null;
      if (!k) {
        let m = 1e9;
        for (const p of ps) {
          if (p.gk && !(r.type === 'freekick' && f < 16)) continue;
          let c =
            hyp(p.x - r.x, p.y - r.y) +
            (r.type === 'throw'
              ? { FB: -9, CB: 8, ST: 8, W: 0 }[p.kind] || 0
              : r.type === 'freekick'
                ? p.kind === 'ST'
                  ? 6
                  : 0
                : 0);
          if (c < m) {
            m = c;
            k = p;
          }
        }
      }
      r.taker = k;
    }
    /** Tireur choisi par le plan, sinon le meilleur dans ce geste précis. `null` : la fiche ne le dit pas. */
    tireurDe(type, t) {
      const l = this.T[t].ps.filter((p) => !p.gk),
        c = { penalty: 'pen', freekick: 'cf', corner: 'corner' }[type],
        choisi = l.find((p) => p.name === this.data[t].tireurs?.[c]);
      if (choisi) return choisi;
      if (type === 'penalty' || !this.data[t].tireurs) return null;
      return l.reduce((a, b) => (b.q[c] > a.q[c] ? b : a), l[0]) ?? null;
    }
    deadStep() {
      const r = this.rs,
        b = this.b,
        e = this.t - r.t0;
      if (!r.spot) {
        if (e > 0.9) {
          b.show = clamp(1 - (e - 0.9) / 0.35, 0, 1);
        }
        if (e > 1.3) {
          r.spot = true;
          Object.assign(b, { x: r.x, y: r.y, z: 0, vx: 0, vy: 0, vz: 0, px: r.x, py: r.y, curl: 0 });
        }
        if (r.type === 'kickoff' || Math.abs(b.y - CY) < 4) {
          if (b.x < -0.2 || b.x > L + 0.2) {
            b.vx *= 0.8;
            b.vy *= 0.8;
          }
        }
      } else {
        b.show = Math.min(1, b.show + 0.12);
        b.vx = b.vy = b.vz = 0;
        b.x = r.x;
        b.y = r.y;
        b.z = 0;
      }
      const k = r.taker;
      if (!k || !this.pl.includes(k)) {
        this.pickTaker();
        return;
      }
      if (!r.spot || e < r.min) return;
      let ready = hyp(k.x - r.x, k.y - r.y) < 1.25;
      if (ready && r.type === 'kickoff' && e < r.max)
        ready = !this.pl.some((p) => this.fx(p.team, p.x) > 53.2 && p !== k);
      if (!ready && e > r.max + 1.5) {
        let m = 1e9;
        for (const p of this.T[r.team].ps) {
          if (p.gk && r.type !== 'goalkick') continue;
          const d = hyp(p.x - r.x, p.y - r.y);
          if (d < m) {
            m = d;
            r.taker = p;
          }
        }
      }
      if (ready) this.restart(k);
    }
    deadTargets() {
      const r = this.rs,
        t = r.team;
      for (const p of this.pl) {
        const q = this.place(p);
        let x = q.x,
          y = q.y,
          me = p.team === t;
        p.sp = 0;
        if (r.type === 'kickoff') {
          x = Math.min(x, p.kind === 'ST' || p.kind === 'AM' || p.kind === 'W' ? 50.5 : 44);
          if (p.gk) x = 6;
        }
        if (r.type === 'corner') {
          const c = this.cornerSpot(p, me);
          x = c.x;
          y = c.y;
        }
        if (r.type === 'penalty' && !p.gk && p !== r.taker) {
          if (me) x = Math.min(Math.max(x, 60), 87 - (p.id % 3));
          else x = Math.max(18 + (p.id % 3), Math.min(x, 34));
          y = clamp(y, 14, 54);
        }
        if (r.type === 'freekick' && this.fx(t, r.x) > 70 && !p.gk && p !== r.taker) {
          const wide = Math.abs(r.y - CY) > 13;
          if (me) {
            if (['ST', 'CM', 'RCB', 'LCB', 'AM', 'W'].includes(p.kind) || p.kind === 'CB') {
              x = 92 - (p.id % 4) * 0.9;
              y = 25 + ((p.id * 5) % 11) * 1.8;
            }
          } else if (p.kind !== 'W' && p.kind !== 'ST') {
            const i = ['DM', 'CM', 'AM'].indexOf(p.slot) + (p.rang ? 3 : 0),
              ds = hyp(L - this.fx(t, r.x), r.y - CY);
            if (i >= (ds > 32 ? 2 : 0) && !wide) {
              const gx = -this.fx(p.team, r.x),
                gy = CY - this.fy(p.team, r.y),
                m = hyp(gx, gy);
              x = this.fx(p.team, r.x) + (gx / m) * 9.3 - (gy / m) * (i - 1) * 0.8;
              y = this.fy(p.team, r.y) + (gy / m) * 9.3 + (gx / m) * (i - 1) * 0.8;
            } else {
              x = 11.5;
              y = 25 + ((p.id * 5) % 11) * 1.8;
            }
          }
        }
        let X = this.fx(p.team, x),
          Y = this.fy(p.team, y);
        if (p === r.taker) {
          const s = this.dir[t];
          X = r.x - s * (r.type === 'penalty' && this.t - r.t0 < r.min - 1 ? 2.6 : 0.55);
          Y = r.y;
          if (r.type === 'throw') {
            X = r.x;
            Y = r.y + (r.y < 5 ? -0.5 : 0.5);
          }
          if (r.type === 'corner') {
            X = r.x + (r.x < 9 ? -0.5 : 0.5);
            Y = r.y + (r.y < 9 ? -0.4 : 0.4);
          }
        } else if (!me && !(p.gk && r.type === 'penalty')) {
          const R0 = r.type === 'throw' ? 3 : 9.3,
            dx = X - r.x,
            dy = Y - r.y,
            d = hyp(dx, dy);
          if (d < R0) {
            const k = R0 / (d || 1);
            X = r.x + (d ? dx * k : -this.dir[p.team] * R0);
            Y = r.y + dy * k;
          }
        }
        if (p.gk && r.type === 'penalty' && !me) {
          X = this.fx(p.team, 0.4);
          Y = CY;
        }
        if (r.type === 'goalkick' && !me) {
          const fx = this.fx(t, X);
          if (fx < 19) X = this.fx(t, 19);
        }
        this.go(
          p,
          X,
          Y,
          p === r.taker ? 6.4 : null,
          r.type === 'corner' || r.type === 'kickoff' || (r.type === 'freekick' && this.fx(t, r.x) > 70) ? 6.6 : 4.6,
        );
      }
    }
    go(p, X, Y, sp, cap) {
      const d = hyp(X - p.x, Y - p.y);
      p.tx = X;
      p.ty = Y;
      if (sp) {
        p.sp = sp;
        return;
      }
      if (d < 0.7) p.moving = false;
      else if (d > 1.7) p.moving = true;
      p.sp = p.moving ? Math.min(1 + d * 0.42, cap || 6) : 0;
    }
    cornerSpot(p, me) {
      const r = this.rs,
        cy = this.fy(r.team, r.y) < CY ? -1 : 1; // côté du corner, repère attaque
      if (me) {
        const box = {
          ST: [99.6, CY + cy * 5],
          RCB: [96, CY - cy * 1],
          LCB: [97, CY - cy * 6],
          CM: [93, CY + cy * 1.5],
          RW: [95.5, CY - cy * 10],
          LW: [86, CY + cy * 12],
          AM: [83, CY],
          RB: [58, 40],
          LB: [60, 27],
          DM: [66, 34],
        };
        return p.gk ? { x: 12, y: CY } : { x: box[p.slot][0] - 3 * p.rang, y: box[p.slot][1] + cy * 2.5 * p.rang };
      }
      const c2 = -cy,
        box = {
          ST: [44, 34],
          RW: [36, 48],
          LW: [24, 24],
          RCB: [6.5, CY],
          LCB: [7, CY + c2 * -4],
          RB: [6, CY + c2 * 4.2],
          LB: [8.5, CY - c2 * 8],
          DM: [10.5, CY + c2 * 1],
          CM: [11.5, CY - c2 * 5],
          AM: [18, CY + c2 * 6],
        };
      return p.gk
        ? { x: 1.3, y: CY + c2 * 0.4 }
        : { x: box[p.slot][0] + 1.5 * p.rang, y: box[p.slot][1] + c2 * 3 * p.rang };
    }
    restart(k) {
      const r = this.rs,
        b = this.b,
        t = r.team,
        R = this.R;
      this.mode = 'play';
      this.poss = t;
      b.show = 1;
      b.owner = k;
      b.held = false;
      b.last = k;
      b.next = this.t + 1;
      b.pass = null;
      b.shot = null;
      b.off = null;
      b.path = null;
      k.recv = this.t;
      this.rs = null;
      k.act = null;
      this.lastPass = null;
      this.repousse = null;
      this.phaseJeu = { team: t, t: this.t, type: r.type };
      this.solo = k; /* il ne peut pas rejouer le ballon avant un autre joueur */
      const x = this.fx(t, r.x),
        y = this.fy(t, r.y),
        d = hyp(L - x, y - CY);
      for (const T of this.T) {
        T.nextDepth = this.t + 1.5;
        T.lossT = this.t - 9;
        T.recT = this.t - 9;
      }
      if (r.type === 'penalty') {
        k.s.pens = (k.s.pens ?? 0) + 1;
        this.shoot(k, { pen: true });
        return;
      }
      if (r.type === 'freekick' && d < 29 && Math.abs(y - CY) < 15 && xgF(x, y) > 0.022 && R() < 0.85) {
        this.shoot(k, { fk: true });
        return;
      }
      if (r.type === 'corner' || (r.type === 'freekick' && x > 74)) {
        const c = this.mates(k).filter((p) => p !== k && !p.gk && this.fx(t, p.x) > 88);
        if (c.length && R() < (r.type === 'corner' ? 0.85 : 0.95)) {
          /* premier poteau, second poteau, axe ou en retrait : le tireur varie */
          let m = null,
            bw = -1;
          const u = R(),
            zone = u < 0.25 ? 'premier' : u < 0.5 ? 'second' : u < 0.88 ? 'axe' : 'retrait',
            cote = y < CY ? -1 : 1;
          for (const p of c) {
            const dy = (this.fy(t, p.y) - CY) * cote,
              grand = p.kind === 'CB' ? 0.26 : p.kind === 'CM' ? 0.08 : 0,
              ici = { premier: dy > 2.5, second: dy < -2.5, axe: Math.abs(dy) < 6, retrait: this.fx(t, p.x) < 94 }[
                zone
              ],
              w = p.tet * 0.05 + R() * 0.9 + (p.tr.near ? 0.2 : 0) + (ici ? 0.3 : 0) + grand;
            if (w > bw) {
              bw = w;
              m = p;
            }
          }
          const pq = 1.35 - k.q.corner * 0.022,
            X = m.x + this.dir[t] * 1.2 + this.gauss() * 1.3 * pq,
            Y = m.y + this.gauss() * 1.5 * pq,
            D = hyp(X - b.x, Y - b.y),
            T = 0.75 + D * 0.024;
          this.T[t].s.pass++;
          k.s.pass++;
          const cu = (R() < 0.6 ? 1 : -1) * 3.2,
            q = launch(b, X, Y, 1.85, T, cu);
          this.kick(k, q.vx, q.vy, q.vz, cu);
          this.regPass(k, m, X, Y, T, 'cross', r.type === 'corner');
          return;
        }
      }
      const o = this.bestPass(k, r.type);
      if (o) this.doPass(k, o, r.type);
      else b.next = 0;
      k.noTouch = this.t + 1;
    }
  };
