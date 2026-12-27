/** Sorties du ballon, poteaux et buts. */
import { CONFIG as C } from './config.js';
import { L, W, CY, clamp, hyp, lerp } from './outils.js';

/** Fin de chaque période, en secondes : deux mi-temps, puis la prolongation. */
export const FINS = [2700, 5400, 6300, 7200];

export const Limites = (Base) =>
  class extends Base {
    bounds(x0, y0) {
      const b = this.b;
      /* la ligne appartient au terrain : le ballon doit la franchir entièrement */
      const r = C.ball.rayon;
      if (b.x >= 0 && b.x <= L && b.y >= -r && b.y <= W + r) return;
      const lt = b.last ? b.last.team : 0;
      if (b.owner && b.held) return;
      if (b.x < 0 || b.x > L) {
        const X = b.x < 0 ? 0 : L,
          k = Math.abs(b.x - x0) > 1e-6 ? clamp((X - x0) / (b.x - x0), 0, 1) : 1,
          y = lerp(y0, b.y, k),
          dy = Math.abs(y - CY),
          def = this.fx(0, X) < 1 ? 0 : 1,
          att = 1 - def;
        /* poteaux et barre : cylindres ; l'angle de sortie dépend du point touché, donc parfois « poteau rentrant » */
        const pr = C.ball.post,
          sy = Math.sign(y - CY) || 1,
          s = X ? 1 : -1,
          oy = (dy - 3.72) / pr,
          oz = (b.z - 2.5) / pr;
        let hit = false,
          barre = false;
        const passe = (x0 - X) * s <= 0;
        if (!passe) {
          /* montant déjà dépassé : il ne peut plus être touché par l'avant */
        } else if (Math.abs(oy) < 1 && b.z < 2.6) {
          const nx = -s * Math.sqrt(1 - oy * oy),
            ny = sy * oy,
            q = b.vx * nx + b.vy * ny;
          if (q < 0) {
            b.vx -= (1 + C.ball.postE) * q * nx;
            b.vy -= (1 + C.ball.postE) * q * ny;
            hit = true;
          }
        } else if (Math.abs(oz) < 1 && dy < 3.72) {
          const nx = -s * Math.sqrt(1 - oz * oz),
            q = b.vx * nx + b.vz * oz;
          if (q < 0) {
            b.vx -= (1 + C.ball.postE) * q * nx;
            b.vz -= (1 + C.ball.postE) * q * oz;
            hit = barre = true;
          }
        }
        if (hit) {
          this.T[att].s.post = (this.T[att].s.post || 0) + 1;
          if (b.last) this.ev('poteau', `${b.last.name} : ${barre ? 'sur la barre' : 'sur le poteau'}`, att);
          b.curl = 0;
          if (b.vx * s < 0) {
            const off = b.off;
            b.x = X - s * 0.12;
            b.y = y;
            if (b.shot) b.shot.on = false;
            b.shot = null;
            b.pass = null;
            this.loose();
            b.off = off;
            this.repousser(att);
            return;
          }
        }
        /* le centre a passé la ligne, pas tout le ballon : le jeu continue */
        if ((b.x - X) * s < r) return;
        if (dy <= 3.72 && b.z <= 2.5) {
          this.goal(att);
          return;
        }
        /* un tir à ras du montant finit dans le petit filet, côté extérieur */
        if (b.shot && !hit && dy < 3.72 + C.ball.petitFilet && b.z < 2.2)
          this.ev('filet', `${b.shot.p.name} trouve le petit filet extérieur`, b.shot.p.team);
        if (b.owner) b.owner.s.lost++;
        if (b.pass && b.pass.team !== undefined) b.pass.from.s.lost++;
        if (lt === def) {
          this.T[att].s.corner++;
          this.dead('corner', att, X ? L - 0.4 : 0.4, b.y < CY ? 0.4 : W - 0.4, 6.4, 7.5);
        } else this.dead('goalkick', def, X ? L - 5.5 : 5.5, CY + (b.y < CY ? -5 : 5), 4.4, 7.5);
      } else {
        if (b.pass) b.pass.from.s.lost++;
        if (b.pass?.sw) this.T[b.pass.team].s.renversementsDehors++;
        this.dead('throw', 1 - lt, clamp(b.x, 0.6, L - 0.6), b.y < 0 ? 0 : W, 2.8, 6.5);
      }
    }
    goal(t) {
      const b = this.b;
      let sc = null,
        own = false;
      const ls = this.lastShot;
      if (ls && ls.p.team === t && this.t - ls.t < 3 && !(b.last && b.last.team === t && b.last !== ls.p)) {
        sc = ls.p;
        if (!ls.cnt) {
          ls.cnt = true;
          sc.s.on++;
          this.T[t].s.on++;
        }
      } else if (b.last && b.last.team === t) sc = b.last;
      else {
        sc = b.last;
        own = true;
      }
      this.score[t]++;
      /* un seul passeur, connu au moment de la frappe : jamais sur un penalty, un coup franc direct ou un ballon repoussé */
      const tir = !own && ls && ls.p === sc && this.t - ls.t < 3 ? ls : null,
        lp = !own && !tir && this.lastPass?.to === sc && this.lastPass.from !== sc ? this.lastPass : null,
        as = tir ? tir.passeur : lp && this.t - lp.t < 12 ? lp.from : null,
        pre = tir ? tir.avant : as ? (lp.avant ?? null) : null;
      if (!own && !tir) {
        sc.s.shot++;
        sc.s.on++;
        sc.s.xg += 0.05;
        const S = this.T[t].s;
        S.shot++;
        S.on++;
        S.xg += 0.05;
      } /* centre-tir */
      if (!own) {
        sc.s.goal++;
        if (as) as.s.assist++;
        if (as && pre) pre.s.pre++;
      }
      const g = this.gk(1 - t);
      if (g) g.s.conc++;
      this.goals.push({
        team: t,
        name: sc.name,
        min: this.label().includes('+')
          ? `${FINS[this.half - 1] / 60}+` + this.label().split('+')[1]
          : String(this.minute()),
        pen: !!(tir && tir.pen),
        own,
        ...{ passeur: as?.name ?? null, avant: as ? (pre?.name ?? null) : null },
        ...{
          type: own ? 'csc' : (tir?.type ?? (b.owner === sc ? 'conduite' : 'centreTir')),
          corps: own ? null : (tir?.corps ?? 'droit'),
        },
        ...{ origine: tir?.origine ?? this.origine(t), rebond: !!tir?.rebond, centre: !!tir?.centre },
        distance: own ? null : Math.round(tir?.d ?? hyp(L - this.fx(t, sc.x), sc.y - CY)),
        ...{ prolongation: this.half > 2, pas: this.pas },
      });
      this.ev('goal', sc.name + (own ? ' (c.s.c.)' : tir?.pen ? ' (pen.)' : ''), t);
      /* passe décisive à la limite du hors-jeu : la vidéo vérifie avant l'engagement */
      const verifie = Boolean(as && (tir ? tir.juste : lp?.juste));
      if (verifie) this.ev('var', 'Vérification du hors-jeu : but accordé', t);
      b.vx *= 0.25;
      b.vy *= 0.25;
      this.dead('kickoff', 1 - t, 52.5, CY, verifie ? 11 : 7, verifie ? 13 : 9);
      this.poss = 1 - t;
      for (const T of this.T) T.shape = 0.3;
    }
  };
