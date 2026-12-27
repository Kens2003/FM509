/**
 * Un match complet. Le moteur ne touche jamais à la page : il peut tourner sans écran.
 * Chaque fichier importé ajoute un groupe de méthodes à la classe Match.
 */
import { CONFIG as C } from './config.js';
import { L, W, clamp, mulberry } from './outils.js';
import { stepBall } from './ballon.js';
import { mkPlayer, razIds } from './joueur.js';

import { FRANCE } from '../donnees/equipes/france.js';
import { BRESIL } from '../donnees/equipes/bresil.js';
import { Vision } from './vision.js';
import { Physique } from './physique.js';
import { Possession } from './possession.js';
import { Contacts } from './contacts.js';
import { Duels } from './duels.js';
import { Gardien } from './gardien.js';
import { Arrets } from './arrets.js';
import { Limites } from './limites.js';
import { Bloc } from './bloc.js';
import { Roles } from './roles.js';
import { Courses } from './courses.js';
import { Intentions } from './intentions.js';
import { Deplacements } from './deplacements.js';
import { Porteur } from './porteur.js';
import { Gestes } from './gestes.js';
import { Bilan } from './bilan.js';
import { FINS } from './limites.js';
import { Direction } from './direction.js';
import { TirsAuBut } from './tirsAuBut.js';
import { Arbitre } from './arbitre.js';
import { Inspirations } from './inspirations.js';

const Complet = [
  Vision,
  Physique,
  Possession,
  Contacts,
  Duels,
  Gardien,
  Arrets,
  Limites,
  Bloc,
  Roles,
  Courses,
  Intentions,
  Deplacements,
  Porteur,
  Gestes,
  Bilan,
  Direction,
  TirsAuBut,
  Arbitre,
  Inspirations,
].reduce((Base, ajouter) => ajouter(Base), class {});

export class Match extends Complet {
  /**
   * `options.regle` : { prolongation, tab, cumul: [but déjà marqués par le club qui reçoit, par l'autre] }.
   * `options.direction` : qui décide pour les deux bancs, voir direction.js. Sans elle, le banc se gère seul.
   */
  constructor(seed, equipes = [FRANCE, BRESIL], { regle = {}, direction = null } = {}) {
    super();
    this.regle = regle;
    this.direction = direction;
    razIds();
    this.seed = seed >>> 0;
    const R = (this.R = mulberry(this.seed));
    this.t = 0;
    this.tick = 0;
    this.pas = 0;
    this.clock = 0;
    this.half = 1;
    this.phase = 'play';
    this.phaseT = 0;
    this.fade = 1;
    this.added = [60 + R() * 60, 120 + R() * 90];
    this.score = [0, 0];
    this.dir = [1, -1];
    this.poss = 0;
    this.kick1 = R() < 0.5 ? 0 : 1;
    this.events = [];
    this.goals = [];
    this.leavers = [];
    this.data = equipes;
    this.pl = [];
    this.T = [0, 1].map((t) => {
      const d = this.data[t],
        ps = d.xi.map((x) => mkPlayer(x, t, x.slot, R));
      this.pl.push(...ps);
      return {
        t,
        /* avec une direction, le plan change en cours de match : l'équipe préparée reste intacte */
        plan: direction ? structuredClone(d.plan) : d.plan,
        cible: null,
        fen: 0,
        formations: d.formation ? [{ min: 0, formation: d.formation }] : [],
        name: d.name,
        /* cadence du championnat : 1 par défaut, le ballon circule un peu plus vite au-dessus */
        rythme: d.rythme ?? 1,
        ps,
        all: ps.slice(),
        bench: d.bench.map((x) => mkPlayer(x, t, x.slot.split(' ')[0], R)),
        subs: 0,
        subAt: [57 + R() * 10, 66 + R() * 10, 74 + R() * 11],
        need: [],
        shape: 0.5,
        line: 25,
        bx: 50,
        by: 34,
        offl: 60,
        push: 0,
        usure: 0,
        tok: [],
        /* temps passé trop près l'un de l'autre, par duo d'attaquants, et moments où l'un a dû s'adapter */
        serres: new Map(),
        genes: [],
        nextDepth: 0,
        nextDrop: 4 + R() * 5,
        nextSide: 0,
        nextBox: 0,
        chaser: null,
        press: [],
        pressT: 0,
        marks: [],
        trig: 0,
        cpress: 0,
        counter: 0,
        recT: 0,
        lossT: 0,
        sup: [],
        s: {
          pass: 0,
          ok: 0,
          shot: 0,
          on: 0,
          xg: 0,
          far: 0,
          foul: 0,
          yellow: 0,
          red: 0,
          corner: 0,
          off: 0,
          poss: 0,
          seq8: 0,
          tack: 0,
          inter: 0,
          switch: 0,
          through: 0,
          counter: 0,
          renversements: 0,
          renversementsDehors: 0,
          /* issue de chaque changement d'aile, une seule par tentative : voir suivreRenversement() */
          renvReussis: 0,
          renvInterceptes: 0,
          renvControles: 0,
          renvSortis: 0,
          renvAutres: 0,
          unedeux: 0,
          troisieme: 0,
          triangle: 0,
        },
      };
    });
    this.b = {
      x: 52.5,
      y: 34,
      z: 0,
      px: 52.5,
      py: 34,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      curl: 0,
      owner: null,
      held: false,
      next: 0,
      pass: null,
      shot: null,
      last: null,
      off: null,
      path: null,
      pathT: 0,
      show: 1,
      freeT: 0,
    };
    this.buf = Array.from({ length: 12 }, () => ({ x: 52.5, y: 34 }));
    this.seq = { t: -1, n: 0 };
    this.adv = null;
    this.pendCard = [];
    this.rs = null;
    this.mode = 'dead';
    this.lastPass = null;
    this.gestes = [];
    this.repousse = null;
    this.phaseJeu = null;
    this.safe = null;
    for (const p of this.pl) {
      p.x = p.gk ? this.fx(p.team, 5) : this.fx(p.team, 35);
      p.y = 34;
    }
    this.preparerDirection();
    this.setKickoff(this.kick1, true);
    this.placerArbitre();
    for (const p of this.pl) for (let i = 0; i < 8; i++) p.h.push({ x: p.x, y: p.y, vx: 0, vy: 0 });
  }
  gauss() {
    let u = 0;
    while (!u) u = this.R();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * this.R());
  }
  fx(t, x) {
    return this.dir[t] > 0 ? x : L - x;
  }
  fy(t, y) {
    return this.dir[t] > 0 ? y : W - y;
  }
  ev(type, text, team) {
    this.events.push({ t: this.t, type, text, team, min: this.minute() });
  }
  /** Durée réglementaire du match en cours, en minutes. */
  get terme() {
    return this.half > 2 ? 120 : 90;
  }
  minute() {
    return Math.min(FINS[this.half - 1] / 60, Math.floor(this.clock / 60) + 1);
  }
  label() {
    const lim = FINS[this.half - 1],
      c = Math.min(this.clock, lim),
      f = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    return this.clock > lim ? f(lim) + ' +' + (Math.floor((this.clock - lim) / 60) + 1) : f(c);
  }
  mates(p) {
    return this.T[p.team].ps;
  }
  opps(p) {
    return this.T[1 - p.team].ps;
  }
  gk(t) {
    return this.T[t].ps.find((p) => p.gk);
  }
  avg(n) {
    let x = 0,
      y = 0;
    for (let i = 0; i < n; i++) {
      x += this.buf[i].x;
      y += this.buf[i].y;
    }
    return { x: x / n, y: y / n };
  }

  /* ================= PAS DE TEMPS ================= */
  step() {
    const dt = C.time.phys;
    if (this.phase === 'end') return;
    this.recevoir();
    this.pas++;
    this.t += dt;
    const b = this.b;
    b.px = b.x;
    b.py = b.y;
    b.pz = b.z;
    for (const p of this.pl) {
      p.px = p.x;
      p.py = p.y;
    }
    if (this.phase === 'half') {
      this.stepHalf(dt);
      return;
    }
    if (this.phase === 'tab') {
      this.stepTab(dt);
      return;
    }
    this.fade = Math.max(0, this.fade - dt / 1.2);
    this.clock += (dt * C.time.chrono) / C.time.sim;
    if (this.tick % 5 === 0) this.ai();
    this.tick++;
    for (const p of this.pl) this.movePlayer(p, dt);
    this.separate();
    this.suivreArbitre(dt);
    this.stepLeavers(dt);
    const x0 = b.x,
      y0 = b.y;
    if (b.owner && !b.held) this.dribble(b.owner);
    if (b.held && b.owner) {
      const o = b.owner;
      b.x = o.x + Math.cos(o.face) * 0.35;
      b.y = o.y + Math.sin(o.face) * 0.35;
      b.z = 0.9;
      b.vx = b.vy = b.vz = 0;
    } else stepBall(b, dt);
    if (this.mode === 'play') {
      this.acts();
      if (!b.owner) this.contacts(x0, y0);
      this.bounds(x0, y0);
      this.T[this.poss].s.poss += dt;
      if (this.adv && this.t > this.adv.until) this.adv = null;
    } else this.deadStep();
    this.sanity();
    this.whistle();
  }
  sanity() {
    const b = this.b;
    let ok = isFinite(b.x + b.y + b.z + b.vx + b.vy + b.vz);
    for (const p of this.pl) if (!isFinite(p.x + p.y + p.vx + p.vy)) ok = false;
    if (!ok && this.safe) {
      Object.assign(b, this.safe.b, { owner: null, held: false, pass: null, shot: null, path: null });
      for (const s of this.safe.p)
        Object.assign(s.p, { x: s.x, y: s.y, px: s.x, py: s.y, vx: 0, vy: 0, tx: s.x, ty: s.y });
    } else if (ok && this.tick % 20 === 0)
      this.safe = { b: { x: b.x, y: b.y, z: 0, vx: 0, vy: 0, vz: 0 }, p: this.pl.map((p) => ({ p, x: p.x, y: p.y })) };
  }
  whistle() {
    const lim = FINS[this.half - 1] + this.added[this.half - 1];
    if (this.clock < lim) return;
    const b = this.b,
      hot =
        this.mode === 'play'
          ? this.fx(this.poss, b.x) > 72 || b.shot
          : this.rs && (this.rs.type === 'penalty' || this.rs.type === 'corner');
    if (hot && this.clock < lim + 60) return;
    this.endSeq();
    const encore = this.half === 1 || this.half === 3 || (this.half === 2 && this.regle.prolongation && this.egalite());
    if (encore) {
      this.phase = 'half';
      this.phaseT = 0;
      this.ev('half', ['Mi-temps', 'Fin du temps réglementaire', 'Mi-temps de la prolongation'][this.half - 1], -1);
      if (this.half === 2) this.added.push(30 + this.R() * 60, 40 + this.R() * 80);
      if (this.direction) this.arretUtile();
      return;
    }
    if (this.half !== 1 && this.regle.tab && this.egalite()) this.ouvrirTab();
    else this.terminer();
  }
  /** Égalité sur l'ensemble : le match aller compte quand il y en a un. */
  egalite() {
    const [a, b] = this.regle.cumul ?? [0, 0];
    return this.score[0] + a === this.score[1] + b;
  }
  terminer() {
    this.phase = 'end';
    for (const p of this.pl) p.s.min1 = this.terme;
    this.finish();
    this.ev('end', 'Fin du match', -1);
  }
  stepHalf(dt) {
    this.phaseT += dt;
    const k = this.phaseT;
    this.fade = clamp((k - 2.5) / 1.2, 0, 1);
    if (k > 4.6) {
      this.clock = FINS[this.half - 1];
      this.half++;
      this.dir = [this.dir[1], this.dir[0]];
      if (this.half === 3) this.kick1 = this.R() < 0.5 ? 0 : 1;
      this.setKickoff(this.half === 3 ? this.kick1 : 1 - this.kick1, true);
      for (const p of this.pl) p.st = Math.min(1, p.st + (this.half === 2 ? 0.06 : 0.03));
      this.phase = 'play';
    }
  }
  setKickoff(team, place) {
    const b = this.b;
    this.mode = 'dead';
    this.poss = team;
    this.rs = {
      type: 'kickoff',
      team,
      x: 52.5,
      y: 34,
      t0: this.t,
      min: place ? 2.2 : 6.5,
      max: place ? 4 : 9,
      taker: null,
      spot: false,
    };
    if (place) {
      Object.assign(b, {
        x: 52.5,
        y: 34,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        px: 52.5,
        py: 34,
        owner: null,
        held: false,
        pass: null,
        shot: null,
        show: 1,
      });
      this.rs.spot = true;
      this.buf.forEach((q) => {
        q.x = 52.5;
        q.y = 34;
      });
    }
    for (const T of this.T) {
      T.tok = [];
      T.marks = [];
      T.press = [];
      T.chaser = null;
      T.shape = 0.3;
      T.counter = 0;
      T.cpress = 0;
      T.trig = 0;
    }
    this.pickTaker();
    if (place) {
      for (const T of this.T) {
        T.line = 27;
        T.offS = 74;
        this.readShape(T);
      }
      this.deadTargets();
      for (const p of this.pl) {
        p.x = p.px = p.tx;
        p.y = p.py = p.ty;
        p.vx = p.vy = 0;
        p.face = this.dir[p.team] > 0 ? 0 : Math.PI;
        p.h.forEach((h) => {
          h.x = p.x;
          h.y = p.y;
          h.vx = h.vy = 0;
        });
      }
    }
  }
}
