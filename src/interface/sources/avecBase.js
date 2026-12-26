/**
 * Source branchée sur la base de données du jeu : fiches réelles des joueurs et des clubs, équipes pour le moteur.
 * Commune à la carrière et à l'aperçu.
 */
import { SourceSaison } from './saison.js';
import * as R from './raccordement.js';
import { preparerMatch } from '../../donnees/adaptateurs/adaptateurMoteur.js';
import { equipeChoisie } from '../match/adaptateur.js';

export class SourceBase extends SourceSaison {
  constructor(base) {
    super();
    this.base = base;
    /* histoires déjà lues, clubs hors championnats, et fiches d'origine pour le moteur */
    this.fiches = new Map();
    this.references = new Map();
    this.origines = new Map();
  }
  /** Saisons passées, transferts et récompenses d'un joueur, lus à l'ouverture de sa fiche. */
  async chargerFiche(id) {
    if (this.fiches.has(id)) return;
    const [stats, transferts, histoire] = await Promise.all([
      this.base.statistiques(id),
      this.base.transferts(id),
      this.base.historique(id),
    ]);
    const f = {
      saisons: R.saisons(stats, this.saison),
      transferts: transferts.map(R.transfert).filter((t) => !t.date || t.date <= this.date),
    };
    await this.nommer([...f.saisons.map((x) => x.clubId), ...f.transferts.flatMap((t) => [t.de, t.vers])]);
    this.fiches.set(id, f);
    const connus = new Set(this.transferts.map((t) => t.id));
    this.transferts = [...this.transferts, ...f.transferts.filter((t) => !connus.has(t.id))];
    this.joueur(id).distinctions = Object.entries(histoire?.recompenses ?? {})
      .flatMap(([nom, saisons]) => saisons.map((saison) => ({ nom, saison })))
      .filter((d) => d.saison < this.saison.slice(0, 4))
      .sort((a, b) => (a.saison < b.saison ? 1 : -1));
    this.change();
  }
  /** Clubs cités dans une histoire mais hors des dix championnats : un nom, sans fiche à ouvrir. */
  async nommer(ids) {
    for (const id of new Set(ids)) {
      if (!id || this.club(id)) continue;
      const c = await this.base.clubReference(id);
      if (c)
        this.references.set(id, {
          id,
          nom: c.nom,
          court: c.nom,
          pays: R.codePays(c.pays),
          tenue: null,
          reference: true,
        });
    }
  }
  club(id) {
    return super.club(id) ?? this.references.get(id) ?? null;
  }
  saisonsJoueur(id) {
    return this.fiches.get(id)?.saisons ?? [];
  }
  /** Fiches de la base des joueurs qu'un club peut aligner. */
  fichesDuClub(clubId) {
    return [...this.origines.values()].filter((j) => j.clubActuelId === clubId);
  }
  /** Les deux équipes au format du moteur : la nôtre selon la composition choisie, l'autre selon ses qualités. */
  equipesDuMatch(m, compo) {
    const nous = m.dom === this.clubId ? 0 : 1,
      cotes = [m.dom, m.ext].map((id) => ({
        club: this.base.club(id),
        joueurs: this.fichesDuClub(id),
      })),
      equipes = preparerMatch(...cotes);
    equipes[nous] = equipeChoisie(equipes[nous], compo, (id) => this.joueur(id), this.origines);
    return equipes;
  }
}
