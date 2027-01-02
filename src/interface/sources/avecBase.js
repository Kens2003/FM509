/**
 * Source branchée sur la base de données du jeu : fiches réelles des joueurs et des clubs, équipes pour le moteur.
 * Commune à la carrière et à l'aperçu.
 */
import { avecConsigne, consignesPour } from '../../tactique/individuelles.js';
import { signature } from '../../tactique/signature.js';
import { SourceSaison } from './saison.js';
import * as R from './raccordement.js';
import { anneeDe, preparerMatch } from '../../donnees/adaptateurs/adaptateurMoteur.js';
import { equipeDuPlan, planDeCompo, vueDe } from '../match/adaptateur.js';
import { replier } from '../../donnees/configuration/attributs.js';
import { habitudesDe } from '../../tactique/traits.js';
import { creerCoach, preparer } from '../../tactique/coach.js';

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
  /** Caractéristiques de jeu : la même lecture que dans une carrière, sans travail individuel. */
  habitudes(id) {
    const f = this.origines.get(id),
      j = this.joueur(id);
    if (!f?.caracteristiques || !j?.poste) return null;
    return {
      liste: habitudesDe(replier(f.caracteristiques), j.poste, id, { annee: anneeDe(f.identite?.dateNaissance) }),
      ...{ choix: null, travail: null },
    };
  }
  /** Consignes individuelles utiles à ce joueur. */
  consignesIndividuelles(id) {
    const f = this.origines.get(id) ?? this.ficheInternationale?.(id),
      j = this.joueur(id);
    if (!f?.caracteristiques || !j?.poste) return [];
    return consignesPour({
      ...{ notes: replier(f.caracteristiques), poste: f.profilSportif?.postePrincipal, id },
      ...{ annee: anneeDe(f.identite?.dateNaissance), acquis: this.monde?.joueurs.get(id)?.habits ?? null },
    });
  }
  signature(id) {
    const f = this.origines.get(id),
      j = this.joueur(id);
    return f?.caracteristiques && j?.poste ? signature(replier(f.caracteristiques), j.poste) : null;
  }
  /** Fiches de la base des joueurs qu'un club peut aligner. */
  fichesDuClub(clubId) {
    return [...this.origines.values()].filter((j) => j.clubActuelId === clubId);
  }
  /** Plan de l'adversaire : son entraîneur choisit avec les mêmes règles que dans tous les autres matchs. */
  plansAdverses(m, cotes) {
    return cotes.map((id) => {
      const c = this.base.club(id),
        coach = creerCoach(id, null, { formation: c.sportif?.formation, style: c.sportif?.style }),
        l = this.fichesDuClub(id)
          .filter((f) => f.caracteristiques && this.joueur(f.id) && !this.joueur(f.id).blessure)
          .map((f) => ({ ...vueDe(f), moy: this.joueur(f.id).moy ?? 60, cond: this.joueur(f.id).condition ?? 95 }));
      return { ...preparer(coach, l, { cle: [m.id] }), coach };
    });
  }
  /** Les deux équipes au format du moteur : la nôtre selon la composition choisie, l'autre selon son entraîneur. */
  equipesDuMatch(m, compo) {
    const camps = [m.dom, m.ext];
    return this.assemblerEquipes(m, compo, {
      ...{ camps, nous: camps.indexOf(this.clubId), plans: this.plansAdverses(m, camps) },
      tenues: preparerMatch(...camps.map((id) => ({ club: this.base.club(id), joueurs: this.fichesDuClub(id) }))),
      fiche: (id) => this.origines.get(id),
    });
  }
  /** Commun aux clubs et aux sélections : `plans`, `tenues` et `fiche` viennent de l'appelant. */
  assemblerEquipes(m, compo, { camps: clubs, nous, plans: autres, tenues, fiche, numeros = null }) {
    const notre = nous < 0 ? null : planDeCompo(compo, (id) => this.joueur(id)),
      etat = (id) => {
        const j = this.joueur(id);
        return {
          nom: j.nom,
          court: j.court,
          numero: numeros?.get(id) ?? j.numero,
          cond: j.condition ?? 100,
          forme: this.monde?.joueurs.get(id)?.forme,
          acquis: this.monde?.joueurs.get(id)?.habits ?? null,
        };
      };
    return clubs.map((_, i) => {
      const p = autres[i],
        plan =
          i === nous
            ? notre
            : {
                ...{ formation: p.formation, consignes: p.consignes, coach: p.coach },
                ...{ onze: p.onze.map((x) => ({ poste: x.poste, id: x.j.id })), banc: p.banc.map((j) => j.id) },
              };
      /* une consigne individuelle ne vaut que pour nos joueurs, et seulement pour cette rencontre */
      const individuelles = i === nous ? (compo.individuelles ?? {}) : {},
        etatNotre = (id) => {
          const e = etat(id);
          return individuelles[id] ? { ...e, acquis: avecConsigne(e.acquis, individuelles[id]) } : e;
        };
      return equipeDuPlan(tenues[i], plan, fiche, etatNotre);
    });
  }
  /** Ce qu'il faut pour départager les deux équipes : prolongation, tirs au but, match aller. */
  regleDuMatch() {
    return {};
  }
}
