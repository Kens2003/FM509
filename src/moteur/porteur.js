/** Les options du porteur du ballon et son choix. */
import { CONFIG as C } from './config.js';
import { L, W, CY, clamp, lerp, hyp, smooth, angDiff, hash01, segDist } from './outils.js';
import { groundV0 } from './ballon.js';
import { angleOuvert, porte, ttr, valF, xgF } from './evaluation.js';

const ARRIERE = new Set(['GK', 'CB', 'FB']),
  ATTAQUE = new Set(['CM', 'AM', 'W', 'ST']);

export const Porteur = (Base) =>
  class extends Base {
    /* ================= LE PORTEUR ================= */
    view(p) {
      const t = p.team,
        f = (q) => {
          const s = this.see(p, q);
          return {
            id: q.id,
            q,
            gk: q.gk,
            x: this.fx(t, s.x),
            y: this.fy(t, s.y),
            vx: s.vx * this.dir[t],
            vy: s.vy * this.dir[t],
            vm: q.vm,
          };
        };
      const o = {
        op: this.opps(p)
          .filter((q) => q.gk || this.age(p, q) < C.sight.foes)
          .map(f),
        ma: this.mates(p)
          .filter((q) => q !== p && this.spots(p, q))
          .map(f),
        t,
        me: p,
        bx: this.fx(t, this.b.x),
        by: this.fy(t, this.b.y),
      };
      const xs = o.op.map((q) => q.x).sort((a, b) => b - a);
      o.line = Math.max(52.5, xs[1] || 0, o.bx);
      return o;
    }
    /* le porteur ne peut servir que celui qu'il voit, garde en mémoire, ou qu'il entend appeler tout près */
    spots(p, q) {
      const a = this.age(p, q);
      return (
        a < p.memT ||
        (a < 6 && hyp(q.x - p.x, q.y - p.y) < 13 && this.T[p.team].tok.some((k) => k.p === q)) ||
        !!this.rs ||
        this.mode === 'dead'
      );
    }
    noise(p, key) {
      const a = p.dice.lucid ? C.dice.calm : C.dice.noise;
      return 1 + a * (hash01(p.dice.s, key) * 2 - 1);
    }
    /* meilleure suite probable depuis un point */
    suite(V, x, y, skip) {
      let s = xgF(x, y) * 0.9,
        nr = 9;
      for (const o of V.op) if (!o.gk) nr = Math.min(nr, hyp(o.x - x - 0.5, o.y - y));
      s *= clamp(nr / 4, 0.4, 1);
      if (nr > 5) s = Math.max(s, valF(Math.min(x + 6, 101), y) * 0.8);
      const f = (mx, my) => {
        const d = hyp(mx - x, my - y);
        if (d < 5 || d > 30) return;
        const v = valF(mx, my) * 0.9;
        if (v <= s) return;
        let l = 9;
        for (const o of V.op) {
          const q = segDist(o.x, o.y, x, y, mx, my);
          if (q < l) l = q;
          if (l < 0.8) return;
        }
        const w = v * clamp((l - 0.8) / 3, 0, 1) * (1 - d / 90);
        if (w > s) s = w;
      };
      for (const m of V.ma) if (m.id !== skip && m.x < V.line + 1) f(m.x, m.y);
      if (skip !== -1) f(Math.min(V.bx + 7, 100), V.by); /* le passeur continue sa course */
      return s;
    }
    evalPass(V, m, kind, X, Y, run) {
      const p = V.me,
        ox = V.bx,
        oy = V.by,
        d = hyp(X - ox, Y - oy);
      if (d < 3.5 || X < 2 || X > 103 || Y < 1.2 || Y > W - 1.2) return null;
      const loft = kind === 'loft' || kind === 'cross' || kind === 'throw';
      let cut = 1,
        T,
        v0 = 0,
        near = 0;
      const mt = { x: m.x, y: m.y, vx: m.vx, vy: m.vy, vm: m.vm };
      const tm = ttr(mt, X, Y, 0.8);
      const add = (g) => {
        const k = 1 - smooth(-0.6, 0.4, g);
        cut *= 1 - k * 0.97;
        if (k > 0.15) near++;
      };
      if (loft) {
        T =
          kind === 'throw'
            ? 0.45 + d * 0.035
            : 0.85 + d * (kind === 'loft' && d > 30 && Math.abs(Y - oy) > 28 ? C.pass.vol : 0.031);
        if (d > (kind === 'throw' ? 24 : 62)) return null;
        /* un changement d'aile laisse à l'adversaire le temps de venir : il faut un partenaire vraiment libre */
        const large = kind === 'loft' && d > 30 && Math.abs(Y - oy) > 28,
          te = Math.max(T, tm) + 0.15 + (large ? C.pass.marge : 0),
          big = kind === 'cross' || X > 88;
        for (const o of V.op) {
          if (kind !== 'throw') {
            const q = segDist(o.x, o.y, ox, oy, ox + ((X - ox) / d) * 2.5, oy + ((Y - oy) / d) * 2.5);
            if (q < 0.8) cut *= 0.6;
          }
          const g = ttr(o, X, Y, o.gk && X > 90 ? 1.6 : 1) - te;
          const k = 1 - smooth(-0.55, 0.55, g);
          if (k > 0) {
            near++;
            cut *= 1 - k * clamp((big ? 0.62 : 0.72) - (m.q.tet - (o.q.tet || 12)) * 0.02, 0.35, 0.9);
          }
        }
        /* une longue transversale est un geste difficile : on ne la tente que vers un joueur vraiment seul */
        if (large) cut *= 1 - C.pass.gene * p.press;
        cut *= 0.96 - d * 0.0018 - (kind === 'loft' ? Math.max(0, d - 28) * 0.007 * (1.7 - p.pas / 20) : 0);
        if (run) cut *= 0.8;
      } else {
        if (d > 40) return null;
        v0 = groundV0(d, run ? 4.2 : C.pass.arrive + d * 0.03);
        if (v0 > C.pass.max) return null;
        const n = Math.max(2, Math.ceil(d / 2.2)),
          ds = d / n;
        let v = v0,
          tb = 0;
        const ux = (X - ox) / d,
          uy = (Y - oy) / d,
          mg = V.op.map(() => 9);
        for (let i = 1; i <= n; i++) {
          v = Math.max(1, v - ((C.ball.k0 + C.ball.k1 * v) / v) * ds);
          tb += ds / v;
          const last = i === n,
            px = ox + ux * ds * i,
            py = oy + uy * ds * i,
            te = last ? Math.max(tb, tm) : tb;
          for (let j = 0; j < V.op.length; j++) {
            const g = ttr(V.op[j], px, py, V.op[j].gk ? 1.3 : 0.95) - te;
            if (g < mg[j]) mg[j] = g;
          }
        }
        for (const g of mg) add(g);
        T = tb;
      }
      if (tm > T) cut *= 1 - smooth(0.25, 1.5, tm - T) * 0.9;
      const base = 0.99 - d * 0.0021 * (1.7 - p.pas / 20) - p.press * 0.05;
      if (Y < 3.5 || Y > W - 3.5) cut *= 0.95;
      return { P: clamp(cut * base, 0, 0.99), T, v0, d, near };
    }
    options(p, dead) {
      const t = p.team,
        T = this.T[t],
        V = this.view(p),
        S = [],
        x = V.bx,
        y = V.by,
        pr = p.press,
        risk = T.risk,
        /* dominée, une équipe ne sait pas faire tourner derrière ; dominante, elle s'installe et attend l'ouverture */
        F = C.force,
        domine = x < 60 ? T.domine || 0 : 0,
        maitrise = T.maitrise || 0,
        keep =
          T.plan.keep * (1 - C.usure.garde * T.usure) * (1 - F.garde * domine) * (x > 45 ? 1 + F.calme * maitrise : 1) +
          (risk < 0 ? 0.005 : risk > 0 ? -0.004 * risk : 0),
        /* ballon tout juste gagné haut, sans passe encore : chercher un partenaire vaut mieux que foncer seul */
        chaud = !this.lastPass && x > 60 && this.t - T.recT < 5,
        eclair = this.eclaire(p),
        SU = C.value.suite,
        simple = pr > 0.5 && !p.dice.cool,
        ct = this.t < T.counter,
        e = p.e;
      const held = this.t - p.recv,
        old = 1 + Math.max(0, held - C.hold.patience) * 0.12,
        cnt = this.t < T.counter;
      const side = V.op.filter((o) => !o.gk && o.y < CY === y < CY).length >= 6;
      const note = (P, vx, vy, suite, lx, ly, kk) =>
        P * (kk + valF(vx, vy) + SU * suite + C.value.entree * porte(vx, vy)) -
        (1 - P) * (C.value.lossKeep + valF(L - lx, ly));
      for (const m of V.ma) {
        const D = hyp(m.x - x, m.y - y);
        if (!p.dice.vision && D > 24 && hash01(p.dice.s, m.id) < 0.5) continue;
        if ((simple && D > 20) || (dead === 'kickoff' && m.gk)) continue;
        const tok = T.tok.find((k) => k.p === m.q),
          off =
            m.x > V.line + 0.1 + (1.15 - p.vis / 20) * 3.4 * hash01(p.dice.s, m.id + 40) &&
            dead !== 'throw' &&
            dead !== 'corner' &&
            dead !== 'goalkick';
        if (off) continue;
        const tryP = (kind, X, Y, run, mul, key) => {
          const q = this.evalPass(V, m, kind, X, Y, run);
          /* personne ne traverse le terrain en espérant : trop incertain, il garde ou joue plus près */
          const aile = q && kind !== 'cross' && !run && q.d > 30 && Math.abs(Y - y) > 28;
          if (!q || q.P < (aile ? C.pass.sureAile : 0.12)) return;
          const mx = (x + X) / 2,
            my = (y + Y) / 2;
          let n = note(
            q.P,
            X,
            Y,
            this.suite(V, X, Y, m.id),
            lerp(mx, X, 0.5),
            lerp(my, Y, 0.5),
            m.gk ? keep * 0.5 : keep,
          );
          if (n > 0) n *= mul * (1 + e.surete * (q.P - 0.75)) * this.noise(p, m.id * 9 + key);
          S.push({
            type: 'pass',
            kind: run && kind !== 'cross' ? 'deep' : kind,
            loft: kind === 'loft' || kind === 'cross' || kind === 'throw',
            m: m.q,
            X,
            Y,
            tx: this.fx(t, X),
            ty: this.fy(t, Y),
            T: q.T,
            v0: q.v0,
            P: q.P,
            d: q.d,
            note: n,
            sw: Math.abs(Y - y) > 28 && q.d > 30,
          });
        };
        let mul = old;
        const fw = m.x - x;
        if (cnt && fw > 6) mul *= T.plan.vertical * e.transition;
        if (risk > 0 && fw > 5) mul *= 1.06 * risk;
        if (D < 14) mul *= (p.n.short || 1) * (T.plan.court || 1) * e.court;
        else if (D > 28) mul *= e.long * (1 + F.long * domine);
        if (fw > 5) mul *= (T.plan.avant || 1) * (1 + C.usure.avant * T.usure) * e.avant;
        else if (fw < 0) mul *= (1 - C.usure.arriere * T.usure) * (1 - F.retour * domine) * e.recycle;
        if (chaud) mul *= C.pass.chaud;
        if (eclair && fw > 6) mul *= 1.25;
        if (this.lastPass && this.lastPass.to === p) {
          if (D < 14 && fw < 2) mul *= (p.n.lay || 1) * e.remise;
          if (tok && this.lastPass.from !== m.q) mul *= e.troisieme;
        }
        /* celui qui dicte le rythme se fait donner le ballon */
        mul *= m.q.e.appui;
        if (m.y < CY !== y < CY && Math.abs(m.y - y) > 14) mul *= e.oppose;
        if (e.lignes !== 1 && fw > 4 && fw < 25 && V.op.filter((o) => !o.gk && o.x > x + 1 && o.x < m.x).length > 2)
          mul *= e.lignes;
        if (p.gk) mul *= m.q.kind === 'CB' ? e.centraux : m.q.kind === 'ST' || m.q.kind === 'W' ? e.pointes : 1;
        const thr = (p.n.through || 1) * (T.plan.risque || 1) * e.profondeur;
        if (dead === 'throw') {
          tryP('throw', m.x + m.vx * 0.5, m.y + m.vy * 0.5, false, 1, 1);
          continue;
        }
        /* une-deux : celui qui vient de donner et qui part est servi plus volontiers */
        if (tok?.retour === p) mul *= 1.22 * (T.plan.combine || 1);
        const lt = clamp(D / 14, 0.3, 1.6),
          X = m.x + clamp(m.vx * lt * 0.7, -7, 7),
          Y = m.y + clamp(m.vy * lt * 0.7, -7, 7);
        tryP('foot', X, Y, false, mul * (fw > 12 && thr > 1 && !tok ? thr : 1), 1);
        if (m.gk) continue;
        if (D > 23 && !simple) {
          const sw = side && Math.abs(Y - y) > 28;
          /* le long de la touche, on vise un peu à l'intérieur : le receveur a de la place pour contrôler */
          tryP(
            'loft',
            X,
            clamp(Y, 4.5, W - 4.5),
            false,
            mul * (sw ? 1.1 * (T.plan.renversements || 1) * e.renverse : 1) * (sw || D > 28 ? p.n.switch || 1 : 1),
            2,
          );
        }
        if (simple) continue;
        const rn = tok && tok.type !== 'drop';
        /* le milieu qui arrive lancé dans la surface est souvent oublié : on le cherche */
        if (tok) mul *= tok.type === 'box' ? C.run.vu : 1.06;
        if (
          (rn && (tok.type === 'depth' || tok.type === 'wing')) ||
          (cnt && ['ST', 'W'].includes(m.q.kind) && m.vx > 2)
        ) {
          const gy = tok && tok.y !== undefined ? tok.y : m.y;
          for (const a of [8, 13, 19]) {
            const XX = Math.min(100, Math.max(m.x, V.line - 2) + a),
              YY = clamp(lerp(m.y, lerp(gy, CY, 0.15), clamp(a / 13, 0, 1)), 4, 64);
            tryP('foot', XX, YY, true, mul * thr, 3);
            if (a > 7 && D > (p.vis > 15 ? 8 : 14) && hyp(XX - x, YY - y) < 44)
              tryP('loft', XX, YY, true, mul * thr * e.pique, 4);
          }
        } else if (rn) {
          const k = tok.type === 'overlap';
          tryP('foot', Math.min(m.x + 6, 101), k ? m.y : lerp(m.y, tok.y, 0.5), true, mul * thr, 3);
        } else if (hyp(m.vx, m.vy) > 3 && m.vx > 1)
          tryP('foot', Math.min(m.x + m.vx * 1.1, V.line + 8), m.y + m.vy, true, mul, 5);
        if (x > 74 - e.precoce && Math.abs(y - CY) > 12 && m.x > 83 && Math.abs(m.y - CY) < 13) {
          const XX = clamp(m.x + 1.6 + m.vx * 0.45, 89, 99.5),
            YY = lerp(m.y + m.vy * 0.4, CY, 0.15),
            wd = ['W', 'FB'].includes(p.kind) ? 1.22 : 1.1;
          tryP(
            'cross',
            XX,
            YY,
            false,
            mul *
              (p.n.cross || 1) *
              (T.plan.centres || 1) *
              wd *
              1.08 *
              e.centre *
              (x < 84 ? e.recule : 1) *
              (x < 92 ? 2 - e.fond : e.fond),
            6,
          ); // centre tendu vers la tête
          if (x > 90)
            tryP(
              'foot',
              clamp(m.x - 1, 84, 96),
              YY,
              false,
              mul * (m.q.kind === 'CM' || m.q.kind === 'AM' ? 1.4 : 1.2) * e.retrait,
              7,
            ); // centre en retrait
        }
      }
      if (dead) return { S, V };
      if (this.direction) this.relancer(p, V, S);
      /* face au gardien, certains préfèrent le contourner */
      const seul = e.contourne && V.op.some((o) => o.gk && o.x > x && hyp(o.x - x, o.y - y) < 9);
      /* tir */
      const g = hyp(L - x, y - CY);
      if (g < C.shot.maxDist + (eclair ? 6 : 0) && x < L - 0.5 && !p.gk) {
        const xg = xgF(x, y);
        let cone = 0;
        for (const o of V.op) {
          if (o.gk || o.x < x) continue;
          const w = segDist(o.x, o.y, x, y, L, CY);
          const lim = 0.5 + 2.6 * clamp((o.x - x) / (L - x), 0, 1);
          if (w < lim) cone += o.x - x < 8 ? 1 : 0.6;
        }
        const sk = g > 18 ? p.loi : p.tir,
          /* presque sur la ligne de fond, le but ne s'ouvre plus : centrer, remettre en retrait ou garder */
          ouvert = angleOuvert(x, y),
          val = xg * Math.pow(0.8, cone) * (1 - 0.35 * pr) * (0.7 + sk * 0.02) * ouvert,
          fw = Math.cos(p.face) * this.dir[t];
        if (xg * ouvert > (eclair ? 0.006 : 0.014) && (fw > 0.1 || g < 9)) {
          let n =
            val +
            C.shot.base +
            (val > 0.15 ? C.shot.bonus1 : 0) +
            (val > 0.3 ? C.shot.bonus2 : 0) +
            (g > 17 ? (p.n.long || 0) + (T.plan.tirs || 0) + e.loin : 0) -
            (cone > 2 ? 0.012 : 0);
          if (g > 25) n -= (g - 25) * (eclair ? 0.001 : 0.003);
          n -= C.shot.base * (1 - ouvert);
          /* une équipe qui tient le ballon ne gâche pas une attaque placée sur un tir bouché */
          if (val < 0.07) n -= 0.004 * maitrise;
          if (g > 16 && cone < 1 && ['CM', 'AM', 'DM'].includes(p.kind)) n += C.shot.milieu;
          if (eclair && g > 16 && cone < 1.7) n += 0.022;
          /* laissé libre face au but à l'entrée de la surface, il tente sa chance */
          if (g > 15 && g < 27 && cone < 1.7 && Math.abs(y - CY) < 15) n += C.shot.libre * (1 - pr) * (1 - cone / 3);
          /* un partenaire nettement mieux placé, vu et accessible : le tir perd de son attrait */
          if (!eclair && this.mieuxPlace(V, val)) n *= C.shot.attendre;
          if (n > 0) n *= e.tirer * (val < 0.12 ? 1 - e.attente : 1) * (seul ? 1 - e.contourne * 0.3 : 1);
          S.push({
            type: 'shot',
            note: n * this.noise(p, 501) * (risk > 0 ? 1.06 : 1),
            xg: xg * ouvert * Math.pow(0.8, cone) * (1 - 0.3 * pr),
            tx: this.fx(t, L),
            ty: CY,
          });
        }
      }
      if (p.gk) return { S, V };
      /* conduite dans cinq directions */
      const vb = p.vm * 0.7,
        dist = ct || pr < 0.05 ? 9 : 7,
        tp = dist / vb + 0.25;
      let bestD = null;
      [0, 0.6, -0.6, 1.35, -1.35].forEach((a, i) => {
        const X = x + Math.cos(a) * dist,
          Y = y + Math.sin(a) * dist;
        if (X > 102 || Y < 3 || Y > W - 3) return;
        let P = 1,
          worst = 0;
        for (const o of V.op) {
          if (o.gk && X < 90) continue;
          const g1 = ttr(o, X, Y, 1) - tp,
            g2 = ttr(o, (x + X) / 2, (y + Y) / 2, 1) - tp * 0.55,
            rk = 1 - smooth(-0.55, 0.55, Math.min(g1, g2));
          if (rk > 0) {
            worst = Math.max(worst, rk);
            P *= 1 - rk * clamp(0.42 - (p.dri - 14) * 0.032 + (o.q.def - 14) * 0.014, 0.12, 0.7);
          }
        }
        let n = note(P * 0.985, X, Y, this.suite(V, X, Y, -1), x + 2, y, keep);
        if (n > 0)
          n *=
            (worst > 0.3 ? p.n.dribble || 1 : pr < 0.2 && p.n.dribble && X > 60 ? lerp(1, p.n.dribble, 0.6) : 1) *
            this.noise(p, 600 + i) *
            this.gout(p, a, y, Y, worst, held) *
            (eclair && Math.abs(a) < 1 ? 1.3 : 1) *
            (x > 80 && Math.abs(y - CY) > 14 && Math.abs(a) < 1 ? e.fond : 1) *
            (seul && a && Math.abs(a) < 1 ? 1 + e.contourne : 1);
        if (simple && worst > 0.3) n *= 0.8;
        S.push({
          type: 'run',
          note: n,
          tx: this.fx(t, x + Math.cos(a) * 14),
          ty: clamp(this.fy(t, y + Math.sin(a) * 14), 4, W - 4),
          risk: worst,
          fast: worst < 0.5 && x > 40 && a * a < 1 && X < 95,
        });
      });
      /* provoquer : attaquer son vis-à-vis, en sachant qu'on peut y laisser le ballon */
      if (
        (p.tr.prov || e.duel > 1.05 || this.t < p.flair) &&
        x > 46 &&
        (this.t > p.skCd || (eclair && this.t > p.skill))
      ) {
        let o = null,
          n6 = 0;
        for (const q of V.op) {
          if (q.gk) continue;
          const d = hyp(q.x - x, q.y - y);
          if (d < 6) n6++;
          if (d < 3.8 && q.x > x - 0.6 && (!o || d < o.d)) o = { d, q };
        }
        if (o && n6 <= 2 + (e.serre > 0.5 ? 1 : 0)) {
          const s = y < 9 ? 1 : y > W - 9 ? -1 : o.q.y > y ? -1 : 1,
            X = Math.min(o.q.x + 4.5, 101),
            Y = clamp(y + s * 3.2, 4, W - 4),
            /* partir du côté de son mauvais pied se fait moins bien */
            pied = p.pied === 'B' || s * this.dir[t] > 0 === (p.pied === 'D') ? 0 : 0.08 * (1 - p.faible),
            /* on passe par le dribble, par la vitesse ou par la technique, selon ce que l'on fait le mieux */
            force = p.dri + e.parVitesse * (p.vit - p.dri) * 0.5 + e.parTechnique * (p.tec - p.dri) * 0.5,
            P = clamp(0.52 + (force - o.q.q.def) * 0.03 + (this.t < p.flair ? 0.15 : 0) - pied, 0.3, 0.85);
          const n =
            note(P, X, Y, this.suite(V, X, Y, -1), x, y, keep) *
            (eclair ? 1.5 : 1.2) *
            (p.tr.prov || 1) *
            e.duel *
            this.noise(p, 640);
          S.push({
            type: 'skill',
            note: n,
            tx: this.fx(t, X + 5),
            ty: this.fy(t, clamp(Y + s * 1.5, 4, W - 4)),
            mx: this.fx(t, x + 1.5),
            my: this.fy(t, Y),
            pres: o.d,
          });
        }
      }
      S.push({
        type: 'hold',
        note:
          note(0.97 - 0.4 * pr, x, y, this.suite(V, x, y, -1) * 0.55, x, y, keep) *
          (1 - Math.max(0, held - 3) * 0.06) *
          e.garde,
      });
      if (x < 32 + 8 * domine && pr > 0.3 - F.sortie * domine)
        S.push({ type: 'clear', note: 0.4 * 0.035 - 0.6 * 0.026 + pr * 0.006 + e.degage * 0.004 + 0.006 * domine });
      return { S, V };
    }
    /**
     * La possession sert à avancer : quand un défenseur voit une passe sûre vers un milieu ou un attaquant plus haut, il
     * la préfère à la passe entre défenseurs. Sans solution, il garde et fait tourner comme avant.
     */
    relancer(p, V, S) {
      if (!['CB', 'FB', 'DM'].includes(p.kind) || V.bx > 58) return;
      const R = C.relance,
        devant = S.filter(
          (s) => s.type === 'pass' && s.note > 0 && s.P >= R.sure && s.X - V.bx >= R.avance && ATTAQUE.has(s.m.kind),
        );
      if (!devant.length) return;
      for (const s of devant) s.note *= R.vers * (s.m.kind === 'W' ? R.aile : 1);
      for (const s of S)
        if (s.note > 0 && s.type === 'pass' && ARRIERE.has(s.m.kind) && s.X - V.bx < 5) s.note *= R.lateral;
        else if (s.note > 0 && s.type === 'hold') s.note *= R.garde;
    }
    /** Un partenaire en jeu, démarqué, à qui la passe est ouverte, a-t-il une bien meilleure occasion ? */
    mieuxPlace(V, val) {
      return V.ma.some((m) => {
        if (m.gk || m.x > V.line + 0.2 || m.x < 82) return false;
        if (xgF(m.x, m.y) * angleOuvert(m.x, m.y) < Math.max(0.12, val * 1.5)) return false;
        return V.op.every(
          (o) => o.gk || (hyp(o.x - m.x, o.y - m.y) > 1.6 && segDist(o.x, o.y, V.bx, V.by, m.x, m.y) > 1.1),
        );
      });
    }
    /** Goût du joueur pour une conduite : direction, risque, et élan juste après son contrôle. */
    gout(p, a, y, Y, worst, held) {
      const e = p.e,
        rentre = Math.abs(y - CY) - Math.abs(Y - CY),
        vague = e.alterne ? 1 + e.alterne * (Math.sin(this.t / 40 + p.id) > 0 ? 1 : -1) : 1;
      return (
        e.porter *
        (a ? 1 : e.axe) *
        (Y < y - 1 ? e.gauche : Y > y + 1 ? e.droite : 1) *
        (rentre > 1 ? e.dedans * vague : rentre < -1 ? e.dehors / vague : 1) *
        (worst > 0.3 ? e.osee : 1) *
        (held < 0.6 ? e.elan : 1)
      );
    }
    bestPass(k, dead) {
      k.press = 0;
      const { S } = this.options(k, dead);
      let b = null;
      for (const o of S) if (o.type === 'pass' && (!b || o.note > b.note)) b = o;
      return b;
    }
    decide(p) {
      const b = this.b;
      if (p.act || b.z > 1) return;
      const fast = p.press > 0.42,
        wait = this.t < p.holdT && !(fast && this.t > p.recv + 0.15);
      if (b.held && this.t < p.holdT + (this.t < this.T[p.team].counter ? 0.1 : 0.8)) return;
      const { S } = this.options(p);
      if (!S.length) return;
      let o = S[0];
      for (const s of S) if (s.note > o.note) o = s;
      const base = S.find((s) => s.type === 'hold');
      if (wait && base) {
        /* il lève la tête, sauf si une vraie occasion se présente */ const hot =
          (o.type === 'shot' || o.kind === 'deep' || o.kind === 'cross') &&
          o.note > base.note * 1.35 &&
          this.t > p.recv + 0.25;
        if (!hot) {
          if (!p.carry) this.look(p, S, base);
          return;
        }
      }
      if (p.carry && this.t < p.carry.until && o.type !== 'shot' && p.press < 0.5) {
        if (o.type === 'run' || o.note < p.carry.note * C.engage.gain) return;
      }
      if (p.gk && o.type !== 'pass') {
        const q = S.filter((s) => s.type === 'pass').sort((a, z) => z.note - a.note)[0];
        if (!q) {
          if (this.t > p.recv + 5 || p.press > 0.4) p.act = { at: this.t + 0.1, opt: { type: 'clear' } };
          return;
        }
        o = q;
        if (this.t < this.T[p.team].counter && b.held) {
          const f = S.filter((s) => s.type === 'pass' && s.P > 0.42 && this.fx(p.team, s.tx) > 38).sort(
            (a, z) => z.note - a.note,
          )[0];
          if (f && f.note > (q.note * 0.72) / p.e.contre) o = f;
        }
      }
      if (o.type === 'skill') {
        p.skill = this.t + 1.1;
        this.noterGeste(p, this.feinteDe(p, o.pres));
        p.skCd = this.t + 6 + this.R() * 7;
        p.carry = { tx: o.tx, ty: o.ty, sp: p.vm * (0.82 + 0.08 * p.e.parVitesse), until: this.t + 1.1, note: o.note };
        return;
      }
      if (o.type === 'run') {
        p.carry = {
          tx: o.tx,
          ty: o.ty,
          sp: o.fast
            ? p.vm * (p.tr.turbo ? 1 : this.T[p.team].counter > this.t || p.n.dribble ? 0.95 : 0.8)
            : p.vm * (o.risk > 0.3 ? 0.72 : 0.55),
          until: this.t + C.engage.min,
          note: o.note,
        };
        return;
      }
      if (o.type === 'hold') {
        const s = this.shield(p);
        p.carry = { tx: s.x, ty: s.y, sp: p.press > 0.3 ? 2 : 0.6, until: this.t + 0.5, note: o.note };
        return;
      }
      const turn = o.tx !== undefined ? Math.abs(angDiff(p.face, Math.atan2(o.ty - p.y, o.tx - p.x))) : 0;
      p.act = {
        at:
          this.t +
          (o.type === 'shot' ? 0.18 - p.e.vite : this.t < (p.one || 0) ? 0.02 : 0.08) +
          (this.t < p.flair || this.t < (p.one || 0) ? 0 : clamp(turn - 1.2, 0, 2) * 0.16),
        opt: o,
      };
    }
    /** Le geste choisi pour passer son vis-à-vis : les plus difficiles demandent les meilleurs pieds. */
    feinteDe(p, pres) {
      const l = [
        ['crochet', 3],
        ['feinte', 2.5 * p.e.feinte],
        ['passement', p.dri > 14 ? 1.5 : 0],
        ['doubleContact', p.dri > 15.5 ? (p.dri - 15) * 0.8 : 0],
        ['petitPont', pres < 2.2 && p.dri > 15.5 ? (p.dri - 15) * 0.5 : 0],
        ['roulette', p.tec > 16.5 && p.press > 0.25 ? (p.tec - 16) * 0.5 : 0],
      ];
      let u = this.R() * l.reduce((n, x) => n + x[1], 0);
      for (const [nom, w] of l) if ((u -= w) <= 0) return nom;
      return 'crochet';
    }
    look(p, S, base) {
      let r = null;
      for (const s of S) if (s.type === 'run' && s.risk < 0.25 && (!r || s.note > r.note)) r = s;
      if (r && p.press < 0.12) p.carry = { tx: r.tx, ty: r.ty, sp: 2.6, until: this.t + C.engage.min, note: base.note };
      else {
        const s = this.shield(p);
        p.carry = { tx: s.x, ty: s.y, sp: p.press > 0.3 ? 2 : 0.5, until: this.t + 0.6, note: base.note };
      }
      p.look = this.dir[p.team] > 0 ? 0 : Math.PI;
    }
    shield(p) {
      let x = 0,
        y = 0;
      for (const o of this.opps(p)) {
        const d = hyp(p.x - o.x, p.y - o.y);
        if (d < 5) {
          x += (p.x - o.x) / d;
          y += (p.y - o.y) / d;
        }
      }
      if (!x && !y) x = this.dir[p.team];
      const m = hyp(x, y) || 1;
      return { x: clamp(p.x + (x / m) * 5, 2, L - 2), y: clamp(p.y + (y / m) * 5, 4, W - 4) };
    }
    steerCarry(p) {
      const b = this.b;
      if (b.held) {
        p.tx = this.fx(p.team, Math.min(13, this.fx(p.team, p.x) + 2));
        p.ty = p.y;
        p.sp = 1.2;
        return;
      }
      const d = hyp(b.x - p.x, b.y - p.y);
      if (d > 1.3) {
        p.tx = b.x + b.vx * 0.3;
        p.ty = b.y + b.vy * 0.3;
        p.sp = Math.max(3.5, hyp(b.vx, b.vy) + 1.8);
        return;
      }
      const c = p.carry;
      if (c) {
        p.tx = c.tx;
        p.ty = c.ty;
        p.sp = p.act ? Math.min(c.sp, 3.5) : c.sp;
        if (hyp(c.tx - p.x, c.ty - p.y) < 1.5) {
          p.carry = null;
          p.wake = true;
        }
      } else {
        p.tx = p.x + p.vx * 0.5;
        p.ty = clamp(p.y + p.vy * 0.5, 3, W - 3);
        p.sp = 1;
      }
    }
    acts() {
      const b = this.b,
        p = b.owner;
      if (!p || !p.act || this.t < p.act.at) return;
      if (!b.held && hyp(b.x - p.x, b.y - p.y) > 1.7) {
        if (this.t > p.act.at + 0.5) p.act = null;
        return;
      }
      const o = p.act.opt;
      p.act = null;
      if (o.type === 'pass') {
        if (this.pl.includes(o.m)) this.doPass(p, o);
      } else if (o.type === 'shot') this.shoot(p, {});
      else this.clear(p);
    }
  };
