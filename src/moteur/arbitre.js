/** L'arbitre suit le jeu sur une diagonale. Il ne touche jamais le ballon et n'influence aucun joueur. */
import { L, CY, clamp, hyp } from './outils.js';

const VITESSE = 7,
  ACCELERATION = 4.5,
  DISTANCE = 11;
export const Arbitre = (Base) =>
  class extends Base {
    placerArbitre() {
      this.arbitre = { x: L / 2 - 6, y: CY - 8, px: L / 2 - 6, py: CY - 8, vx: 0, vy: 0 };
    }
    suivreArbitre(dt) {
      const a = this.arbitre,
        b = this.buf[2] ?? this.b;
      a.px = a.x;
      a.py = a.y;
      /* d'un coin à l'autre : à gauche du jeu dans un camp, à sa droite dans l'autre */
      const k = clamp((b.x - L / 2) / (L / 2), -1, 1),
        X = clamp(b.x - k * DISTANCE * 0.75, 12, L - 12),
        Y = clamp(CY + k * 13 + (b.y - CY) * 0.35, 8, 60);
      let dx = X - a.x,
        dy = Y - a.y;
      /* il s'écarte de la ligne de passe quand le ballon arrive sur lui */
      const db = hyp(a.x - this.b.x, a.y - this.b.y);
      if (db < 6) {
        dx += ((a.x - this.b.x) / (db || 1)) * (6 - db) * 2;
        dy += ((a.y - this.b.y) / (db || 1)) * (6 - db) * 2;
      }
      const d = hyp(dx, dy),
        v = d < 1 ? 0 : Math.min(VITESSE, d * 0.7),
        ax = (dx / (d || 1)) * v - a.vx,
        ay = (dy / (d || 1)) * v - a.vy,
        n = hyp(ax, ay),
        q = n ? Math.min(1, (ACCELERATION * dt) / n) : 0;
      a.vx += ax * q;
      a.vy += ay * q;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
    }
  };
