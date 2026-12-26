/** Carrière réelle : la sauvegarde, plus la base de données du jeu, chargée au fur et à mesure des écrans. */
import { Source, NON_INTEGRE } from './source.js';
import * as R from './raccordement.js';
import * as sauvegardes from '../noyau/sauvegardes.js';
import { preferences } from '../noyau/preferences.js';

const LOCALES = ['tactique', 'compo'];

export class SourceCarriere extends Source {
  /** `raccord` : { base, catalogue }, voir base.js. Sans lui, la carrière s'ouvre sans clubs ni joueurs. */
  constructor(sauvegarde, raccord = null) {
    super();
    this.sauvegarde = sauvegarde;
    this.modifie = false;
    this.base = raccord?.base ?? null;
    this.charges = new Map();
    this.fiches = new Map();
    this.references = new Map();
    Object.assign(this, {
      date: sauvegarde.date,
      saison: sauvegarde.saison,
      manager: sauvegarde.manager,
      clubId: sauvegarde.clubId,
      tactiques: sauvegarde.donnees.tactiques || [],
      compo: sauvegarde.donnees.compo || null,
    });
    if (raccord) this.installer(raccord.catalogue);
    this.ouvertA = Date.now();
  }
  installer({ pays, competitions, clubs }) {
    Object.assign(this, { pays, competitions, clubs: clubs.map((c) => ({ ...c })) });
    /* un club que la base ne connaît plus ne bloque pas la carrière */
    if (this.clubId && !this.monClub) this.clubId = null;
    this.palmares = R.palmares(this.clubs, competitions, this.saison);
    if (!this.monClub) return;
    this.monClub.entraineur = this.manager.nom;
    this.finances = R.finances(this.base.club(this.clubId));
    this.evenements = R.evenements(this.competition(this.monClub.comp));
  }

  /* ---------- Chargement ---------- */
  async chargerChampionnat(id) {
    if (!this.base) return;
    if (!this.charges.has(id)) {
      const p = (async () => {
        const [l, contrats] = await Promise.all([this.base.chargerChampionnat(id), this.base.contratsDe(id)]),
          parId = new Map(contrats.map((c) => [c.id, c]));
        this.joueurs = [...this.joueurs, ...l.map((j) => R.joueur(j, parId.get(j.contratActuelId) ?? null, this.date))];
        this.change();
      })();
      p.catch(() => this.charges.delete(id));
      this.charges.set(id, p);
    }
    return this.charges.get(id);
  }
  tousLesJoueurs() {
    return Promise.all(this.competitions.map((c) => this.chargerChampionnat(c.id)));
  }
  async chargerJoueur(id, fiche) {
    if (!this.base || !id) return;
    if (!this.joueur(id)) {
      const l = (await this.base.annuaire()).find((x) => x[0] === id);
      if (!l || !this.competition(l[2])) return;
      await this.chargerChampionnat(l[2]);
    }
    if (!fiche || this.fiches.has(id)) return;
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
    this.transferts = [...this.transferts, ...f.transferts];
    this.joueur(id).distinctions = Object.entries(histoire?.recompenses ?? {})
      .flatMap(([nom, saisons]) => saisons.map((saison) => ({ nom, saison })))
      .filter((d) => d.saison < this.date.slice(0, 4))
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
  /** Ce qu'un écran doit avoir en mémoire avant de s'afficher. */
  async preparer({ page, id, sous }) {
    if (!this.base) return;
    if (this.monClub) await this.chargerChampionnat(this.monClub.comp);
    if (page === 'transferts') await this.tousLesJoueurs();
    if (page === 'joueur') await this.chargerJoueur(id, true);
    if (['comparer', 'proposer', 'contrat'].includes(page))
      await Promise.all([this.chargerJoueur(id), this.chargerJoueur(sous)]);
    if (page === 'club') {
      const c = super.club(id);
      if (!c) return;
      await this.chargerChampionnat(c.comp);
      if (c.id !== this.clubId && c.entraineurId && !c.entraineur)
        c.entraineur = (await this.base.entraineur(c.entraineurId))?.identite.nomUsuel ?? null;
    }
  }
  /** Recherche dans toute la base par l'annuaire, sans charger les fiches. */
  async rechercherJoueurs(texte, n) {
    if (!this.base) return [];
    return (await this.base.rechercher(texte, n * 3))
      .filter((x) => this.competition(x.championnatId))
      .slice(0, n)
      .map((x) => ({ id: x.id, nom: x.nom, clubId: x.clubId, poste: R.posteDe(x.poste), numero: null }));
  }

  /* ---------- Lecture ---------- */
  classement(comp, { journee } = {}) {
    const c = this.competition(comp);
    if (!c || journee) return null;
    /* aucune rencontre jouée : tous à zéro, dans l'ordre alphabétique */
    return c.clubs
      .map((id) => this.club(id))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      .map((x, i) => ({
        clubId: x.id,
        place: i + 1,
        ...{ mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, diff: 0, pts: 0 },
        forme: [],
      }));
  }
  saisonsJoueur(id) {
    return this.fiches.get(id)?.saisons ?? [];
  }

  /* ---------- Actions ---------- */
  refus(action) {
    return LOCALES.includes(action) ? null : NON_INTEGRE;
  }
  async agir(action, donnees) {
    if (this.refus(action)) throw new Error(NON_INTEGRE);
    if (action === 'compo') this.compo = donnees;
    if (action === 'tactique') this.tactiques = donnees;
    this.modifie = true;
    this.change();
    if (preferences.sauvegardeAuto) this.sauvegarder();
  }
  sauvegarder() {
    const t = Date.now();
    this.sauvegarde = sauvegardes.ecrire({
      ...this.sauvegarde,
      tempsJeu: this.sauvegarde.tempsJeu + Math.round((t - this.ouvertA) / 1000),
      donnees: {
        ...this.sauvegarde.donnees,
        versionDonnees: this.base?.manifeste.versionDonnees ?? this.sauvegarde.donnees.versionDonnees ?? null,
        tactiques: this.tactiques,
        compo: this.compo,
      },
    });
    this.ouvertA = t;
    this.modifie = false;
  }
}
