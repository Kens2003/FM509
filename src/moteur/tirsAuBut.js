/**
 * Séance de tirs au but en direct. Chaque tir est un vrai tir : le tireur vise, le gardien choisit un côté, et c'est le
 * ballon qui décide. Le score du match, les buteurs et les statistiques ne changent pas.
 */
import { L, CY, clamp, hyp } from './outils.js';
import { launch } from './ballon.js';
import { CONFIG as C } from './config.js';
import { egaliser, seanceFinie } from '../saison/tirsAuBut.js';

const POINT = L - 11;
/** Nombre fixe entre 0 et 1 pour varier la mise en scène : il ne touche jamais au hasard du match. */
const variation = (k, sel) => ((((k + 1) * 0.618034 + sel * 0.414214) % 1) + 1) % 1;
export const TirsAuBut = (Base) =>
  class extends Base {
    ouvrirTab() {
      const R = this.R,
        ordre = this.T.map((T) =>
          T.ps
            .filter((p) => !p.gk)
            .map((p) => ({ p, v: p.tir * 0.5 + p.tec * 0.5 + (p.name === this.data[T.t].tireur ? 3 : 0) + R() }))
            .sort((a, b) => b.v - a.v)
            .map((x) => x.p)
            .concat(T.ps.filter((p) => p.gk)),
        );
      this.phase = 'tab';
      this.phaseT = 0;
      this.mode = 'dead';
      this.rs = null;
      this.tab = { tirs: [[], []], premier: R() < 0.5 ? 0 : 1, ordre: egaliser(ordre), etat: 'attente', camp: 0 };
      this.dir = [1, -1];
      this.ev('tab', 'Tirs au but', -1);
      Object.assign(this.b, { owner: null, held: false, pass: null, shot: null, curl: 0 });
      this.installerTir();
    }
    installerTir() {
      const s = this.tab,
        k = s.tirs[0].length + s.tirs[1].length,
        camp = (s.premier + k) % 2,
        /* tir décisif : marqué ou manqué, il peut finir la séance */
        decisif = [true, false].some((but) => seanceFinie(s.tirs.map((t, i) => (i === camp ? [...t, but] : t))));
      Object.assign(s, {
        camp,
        etat: 'annonce',
        decisif,
        /* le rythme varie : l'un part vite, l'autre prend son temps ; plus la séance avance, plus on respire */
        scene: {
          annonce: decisif ? 1.1 : 0.4 + variation(k, 1) * 0.4,
          marche: decisif ? 5.2 : 6.6 + variation(k, 2) * 1.4,
          souffle: (decisif ? 1.3 : 0.5) + variation(k, 3) * (k > 7 ? 1.5 : 1),
          recul: 2.4 + variation(k, 4) * 2.2,
          cote: variation(k, 5) < 0.5 ? -1 : 1,
          course: 4.6 + variation(k, 6) * 1.8,
        },
        tireur: s.ordre[camp][s.tirs[camp].length % s.ordre[camp].length],
        gardien: this.T[1 - camp].ps.find((p) => p.gk) ?? this.T[1 - camp].ps[0],
      });
      this.phaseT = 0;
      Object.assign(this.b, { x: POINT, y: CY, z: 0, px: POINT, py: CY, pz: 0, vx: 0, vy: 0, vz: 0, curl: 0, show: 1 });
      for (const T of this.T) {
        let i = 0;
        for (const p of T.ps) {
          p.act = null;
          p.dive = p.down = 0;
          p.dvx = p.dvy = 0;
          const [x, y] =
            p === s.gardien
              ? [L - 0.4, CY]
              : p.gk
                ? [L - 3, CY + 22]
                : [L / 2 - 1.5, CY + (T.t ? 1 : -1) * (3 + 2.1 * i++)];
          Object.assign(p, { tx: x, ty: y });
        }
      }
    }
    /** Marche vers sa place, sans jamais sauter d'un point à l'autre. */
    marcher(p, dt, v) {
      const dx = p.tx - p.x,
        dy = p.ty - p.y,
        d = hyp(dx, dy),
        k = d < 0.05 ? 0 : Math.min(1, (v * dt) / d);
      p.x += dx * k;
      p.y += dy * k;
      if (d > 0.3) p.face = Math.atan2(dy, dx);
      else p.face = p.x > L - 5 ? Math.PI : 0;
      return d;
    }
    stepTab(dt) {
      const s = this.tab,
        b = this.b,
        R = this.R;
      this.phaseT += dt;
      this.fade = Math.max(0, this.fade - dt);
      this.stepLeavers(dt);
      const S = s.scene,
        allure = { annonce: 8, marche: S.marche, recul: 2.2, souffle: 2.2, elan: S.course }[s.etat] ?? 8;
      let loin = 0;
      for (const p of this.pl) {
        if (p === s.gardien && s.etat === 'vol') continue;
        const d = this.marcher(p, dt, p === s.tireur ? allure : 8);
        if (p === s.tireur || p === s.gardien) loin = Math.max(loin, d);
      }
      const passer = (etat, tx, ty) => {
        Object.assign(s, { etat });
        this.phaseT = 0;
        if (tx !== undefined) Object.assign(s.tireur, { tx, ty });
      };
      /* il quitte le groupe du rond central, marche jusqu'au ballon, recule, respire, puis s'élance */
      if (s.etat === 'annonce') {
        if (this.phaseT > S.annonce) passer('marche', POINT - 0.8, CY - 0.5 * S.cote);
        return;
      }
      if (s.etat === 'marche') {
        if (loin < 0.2) passer('recul', POINT - S.recul, CY - 1.2 * S.cote);
        return;
      }
      if (s.etat === 'recul') {
        if (loin < 0.2) passer('souffle');
        return;
      }
      if (s.etat === 'souffle') {
        if (this.phaseT > S.souffle) passer('elan', POINT - 0.3, CY - 0.1 * S.cote);
        return;
      }
      if (s.etat === 'elan') {
        if (loin > 0.25) return;
        const p = s.tireur,
          g = s.gardien,
          adresse = p.gk ? 9 : p.tir * 0.6 + p.tec * 0.4,
          cote = R() < 0.5 ? -1 : 1,
          y = CY + cote * (1.6 + R() * 1.5) + this.gauss() * (0.42 + (20 - adresse) * 0.045),
          z = 0.25 + R() * R() * 2 + Math.abs(this.gauss()) * 0.12,
          v = 21 + R() * 5,
          q = launch(b, L, y, z, 11 / v, 0);
        Object.assign(b, { vx: q.vx, vy: q.vy, vz: q.vz });
        s.etat = 'vol';
        s.vole = 0;
        s.contact = false;
        /* le gardien part au moment de la frappe, sans savoir où elle va */
        g.dvy = (R() < 0.5 ? -1 : 1) * (4.2 + g.ref * 0.12);
        g.dvx = -0.6;
        g.dive = this.t + 0.55;
        g.down = this.t + 1.3;
        s.retard = 0.1 - g.ref * 0.003;
        return;
      }
      if (s.etat === 'vol') {
        const g = s.gardien,
          x0 = b.x,
          y0 = b.y,
          z0 = b.z;
        s.vole += dt;
        if (s.vole > s.retard && s.vole < 0.6) {
          g.x += g.dvx * dt;
          g.y += g.dvy * dt;
        }
        if (!s.contact) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vz -= 9.81 * dt;
          b.z = Math.max(0, b.z + b.vz * dt);
          const k = b.x > g.x && x0 <= g.x ? (g.x - x0) / (b.x - x0) : null;
          if (k !== null) {
            const y = y0 + (b.y - y0) * k,
              z = z0 + (b.z - z0) * k;
            if (Math.abs(y - g.y) < 0.95 && z < 2.2 && R() < 0.72 + g.ref * 0.014) {
              s.contact = true;
              Object.assign(b, { x: g.x - 0.2, y, vx: -4, vy: (y - CY) * 1.5, vz: 1 });
            }
          }
          const r = C.ball.rayon;
          if (!s.contact && (b.x > L + r || s.vole > 3)) {
            const m = clamp((L + r - x0) / (b.x - x0 || 1), 0, 1),
              y = Math.abs(y0 + (b.y - y0) * m - CY),
              z = z0 + (b.z - z0) * m;
            return this.finirTir(b.x > L + r && y < 3.66 - r && z < 2.44 - r);
          }
        } else {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (s.vole > 1.1) return this.finirTir(false);
        }
        return;
      }
      /* le ballon finit sa course dans le filet ou à côté */
      if (b.x < L + 1.7) b.x += b.vx * dt * 0.4;
      if (this.phaseT < (seanceFinie(s.tirs) ? 4 : 1.6)) return;
      if (seanceFinie(s.tirs)) this.terminer();
      else this.installerTir();
    }
    finirTir(but) {
      const s = this.tab;
      s.tirs[s.camp].push(but);
      s.etat = 'fini';
      this.phaseT = 0;
      /* séance gagnée : les vainqueurs courent vers leur héros, tireur ou gardien */
      if (seanceFinie(s.tirs)) {
        const gagne = but ? s.camp : 1 - s.camp,
          heros = but ? s.tireur : s.gardien;
        this.T[gagne].ps.forEach((p, i) => {
          const a = (i * 2 * Math.PI) / 11;
          if (p !== heros) Object.assign(p, { tx: heros.x - 2.5 + Math.cos(a) * 2, ty: heros.y + Math.sin(a) * 2.4 });
        });
      }
      this.ev('tir', `${s.tireur.name} ${but ? 'marque' : 'manque'} son tir au but`, s.camp);
      this.events.at(-1).but = but;
    }
  };
