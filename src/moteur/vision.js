/** Champ de vision, mémoire et perception des joueurs. */
import { CONFIG as C } from './config.js';

export const Vision = (Base) =>
  class extends Base {
    /* champ de vision : ce qui est dans le cône est vu ; le reste vit un moment en mémoire, entretenue par des coups d'œil */
    lookAround() {
      const t = this.t,
        a = this.pl;
      for (const p of a) {
        const cyc = p.scan,
          ph = (t + p.id * 0.37) % cyc,
          side = Math.floor((t + p.id * 0.37) / cyc) % 2 ? 1 : -1,
          hd = p.face + (ph < 0.4 ? side * 1.9 : 0),
          cx = Math.cos(hd),
          cy = Math.sin(hd),
          cf = t < p.flair ? -1 : Math.cos(p.fov);
        for (const q of a) {
          if (q === p) continue;
          const dx = q.x - p.x,
            dy = q.y - p.y,
            d = Math.sqrt(dx * dx + dy * dy);
          if (d < C.sight.near || dx * cx + dy * cy > cf * d) {
            p.mt[q.id] = t;
            const s = p.ms[q.id] || (p.ms[q.id] = {});
            s.x = q.x;
            s.y = q.y;
            s.vx = q.vx;
            s.vy = q.vy;
          }
        }
      }
    }
    age(p, q) {
      const m = p.mt[q.id];
      return m === undefined ? 99 : this.t - m;
    }
    see(p, q) {
      const ag = this.age(p, q);
      if (ag > 0.3 && p.ms[q.id]) {
        const s = p.ms[q.id],
          d = Math.min(ag, 0.9);
        return { id: q.id, x: s.x + s.vx * d, y: s.y + s.vy * d, vx: s.vx * 0.7, vy: s.vy * 0.7, vm: q.vm, q };
      }
      const h = q.h[(q.hi - p.delay + 16) % 8],
        d = p.delay * 0.05;
      return { id: q.id, x: h.x + h.vx * d, y: h.y + h.vy * d, vx: h.vx, vy: h.vy, vm: q.vm, q };
    }
  };
