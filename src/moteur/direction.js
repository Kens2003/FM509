/**
 * Ordres venus des deux bancs. Une direction est un objet { regles: { max, fenetres, prolongation }, arret(match, T) } :
 * `arret` est appelé à chaque arrêt de jeu utile pour les équipes dirigées par le jeu. Un humain passe par `ordonner` :
 * l'ordre est daté, puis appliqué au premier arrêt. Rejouer la même graine et les mêmes ordres rend le même match.
 */
import { clamp } from './outils.js';
import { KIND } from './joueur.js';

export const Direction = (Base) =>
  class extends Base {
    preparerDirection() {
      this.ordres = [];
      this.journalOrdres = [];
      this.aRejouer = [];
      this.menaces = [[], []];
      this.direction?.demarrer(this);
    }
    /** Arrêt où l'on peut remplacer sans utiliser un arrêt de jeu. */
    get pause() {
      return this.phase === 'half';
    }
    get droits() {
      const r = this.direction?.regles ?? { max: 0, fenetres: 0 },
        p =
          this.half > 2 || (this.half === 2 && this.phase === 'half')
            ? (r.prolongation ?? { max: 0, fenetres: 0 })
            : null;
      return { max: r.max + (p?.max ?? 0), fenetres: r.fenetres + (p?.fenetres ?? 0) };
    }
    /** Raison du refus d'un groupe de changements [{ sort, entre }] (identifiants `tr.cle`), ou null. */
    refusChangements(t, l) {
      const T = this.T[t],
        { max, fenetres } = this.droits,
        trouver = (liste, id) => liste.find((p) => p.tr.cle === id);
      if (!l.length) return 'Choisissez au moins un remplacement.';
      if (T.subs + l.length > max)
        return `Il reste ${Math.max(0, max - T.subs)} remplacement${max - T.subs > 1 ? 's' : ''} sur ${max}.`;
      if (!this.pause && T.fen >= fenetres) return `Les ${fenetres} arrêts de remplacement sont déjà utilisés.`;
      for (const x of l) {
        if (!trouver(T.ps, x.sort)) return 'Le joueur à sortir n’est plus sur le terrain.';
        if (!trouver(T.bench, x.entre)) return 'Ce joueur n’est pas disponible sur le banc.';
      }
      if (new Set(l.map((x) => x.sort)).size < l.length || new Set(l.map((x) => x.entre)).size < l.length)
        return 'Un joueur est choisi deux fois.';
      return null;
    }
    changer(t, l) {
      const non = this.refusChangements(t, l);
      if (non) return non;
      const T = this.T[t];
      for (const x of l)
        this.entrer(
          T,
          T.ps.find((p) => p.tr.cle === x.sort),
          T.bench.find((p) => p.tr.cle === x.entre),
        );
      if (!this.pause) T.fen++;
      return null;
    }
    /** Nouveau système : `places` = [{ id, cle, slot, rang, genre }], `plan` = repères et réglages. */
    organiser(t, { formation, places, plan }, texte = null) {
      const T = this.T[t],
        { off, def, ...reglages } = plan;
      Object.assign(T.plan, reglages);
      if (places) {
        const avant = new Map(T.ps.map((p) => [p.tr.cle, [T.plan.off[p.cle], T.plan.def[p.cle]]])),
          neuf = { off: {}, def: {} };
        for (const x of places) {
          const p = T.ps.find((q) => q.tr.cle === x.id);
          if (!p || (p.gk && p.slot === 'GK')) continue;
          Object.assign(p, { cle: x.cle, slot: x.slot, rang: x.rang, kind: x.genre ?? KIND[x.slot] });
          if (x.slot === 'GK') {
            this.garderLeBut(p);
            continue;
          }
          /* chacun part de son ancien repère, puis glisse vers le nouveau */
          const [o, d] = avant.get(x.id);
          neuf.off[x.cle] = [...o];
          neuf.def[x.cle] = [...d];
        }
        Object.assign(T.plan.off, neuf.off);
        Object.assign(T.plan.def, neuf.def);
      }
      T.cible = { off: structuredClone(off), def: structuredClone(def) };
      if (formation && T.formations.at(-1)?.formation !== formation) {
        T.formations.push({ min: this.minute(), formation });
        this.ev('forme', texte ?? `${T.name} passe en ${formation}`, t);
        this.events.at(-1).formation = formation;
      }
    }
    /** Un joueur de champ enfile les gants quand il n'y a plus de gardien : il fait ce qu'il peut. */
    garderLeBut(p) {
      if (p.gk) return;
      Object.assign(p, { gk: true, depanne: true, ref: 6, sor: 6 });
    }
    ordonner(ordre) {
      const o = { pas: this.pas, ordre };
      this.journalOrdres.push(o);
      this.ordres.push(ordre);
      if (this.pause) this.appliquerOrdres();
    }
    /** Ordres d'un match déjà joué, à redonner au même instant. */
    recevoir() {
      while (this.aRejouer.length && this.aRejouer[0].pas <= this.pas) this.ordonner(this.aRejouer.shift().ordre);
    }
    appliquerOrdres() {
      const l = this.ordres;
      this.ordres = [];
      /* plusieurs demandes au même arrêt ne comptent que pour un seul arrêt */
      for (const t of [0, 1]) {
        const c = l.filter((o) => o.t === t && o.changements).flatMap((o) => o.changements);
        if (c.length) {
          const non = this.changer(t, c);
          if (non) this.ev('refus', non, t);
        }
        const o = l.filter((x) => x.t === t && (x.formation || x.consignes)).at(-1);
        if (o) this.organiser(t, this.direction.organisation(this, t, o));
      }
    }
    arretUtile() {
      this.appliquerOrdres();
      for (const T of this.T) this.direction.arret(this, T);
    }
    /** Part d'énergie restante, de 0 à 100, telle que l'écran la montre. */
    energie(p) {
      return Math.round(clamp(p.st, 0, 1) * 100);
    }
  };
