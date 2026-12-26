/** Carrière réelle : la sauvegarde, plus la base de données du jeu, chargée au fur et à mesure des écrans. */
import { NON_INTEGRE } from './source.js';
import { SourceSaison } from './saison.js';
import * as R from './raccordement.js';
import * as sauvegardes from '../noyau/sauvegardes.js';
import { preferences } from '../noyau/preferences.js';
import { ajouterJours, jourSemaine } from '../noyau/format.js';
import { calculerAge } from '../../donnees/services/calculAge.js';
import { empreinte } from '../../donnees/services/hasard.js';
import { preparerMatch } from '../../donnees/adaptateurs/adaptateurMoteur.js';
import { ORGANISATION, Saison } from '../../saison/saison.js';
import { equipeChoisie } from '../match/adaptateur.js';

const PERMISES = ['tactique', 'compo', 'avancer', 'resultat'];
const FIN = 'La saison est terminée. La saison suivante n’est pas encore disponible.';

export class SourceCarriere extends SourceSaison {
  /** `raccord` : { base, catalogue }, voir base.js. Sans lui, la carrière s'ouvre sans clubs ni joueurs. */
  constructor(sauvegarde, raccord = null) {
    super();
    this.sauvegarde = sauvegarde;
    this.modifie = false;
    this.base = raccord?.base ?? null;
    this.charges = new Map();
    this.fiches = new Map();
    this.references = new Map();
    /* fiches de la base, pour le moteur, et comptes rendus déjà relus */
    this.origines = new Map();
    this.relus = new Map();
    this.sais = null;
    this.echecSauvegarde = null;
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
    const nom = new Map(clubs.map((c) => [c.id, c.nom]));
    Object.assign(this, {
      pays,
      /* à égalité parfaite, l'ordre alphabétique départage */
      competitions: competitions.map((c) => ({
        ...c,
        clubs: [...c.clubs].sort((a, b) => nom.get(a).localeCompare(nom.get(b), 'fr')),
      })),
      clubs: clubs.map((c) => ({ ...c })),
    });
    /* un club que la base ne connaît plus ne bloque pas la carrière */
    if (this.clubId && !this.monClub) this.clubId = null;
    this.palmares = R.palmares(this.clubs, competitions, this.saison);
    this.ouvrirSaison();
    if (!this.monClub) return;
    this.monClub.entraineur = this.manager.nom;
    this.finances = R.finances(this.base.club(this.clubId));
    this.evenements = R.evenements(this.competition(this.monClub.comp));
  }

  /** Calendrier propre à cette carrière, puis résultats déjà joués. */
  ouvrirSaison() {
    const source = this;
    try {
      this.sais = new Saison({
        competitions: this.competitions,
        stadeDe: (id) => this.base.club(id)?.stadeId ?? null,
        graine: empreinte(this.sauvegarde.id),
        debut: this.date,
        etat: this.sauvegarde.donnees.saison ?? null,
      });
    } catch (e) {
      console.error(e);
      throw new sauvegardes.ErreurSauvegarde('Le calendrier de cette sauvegarde est endommagé.');
    }
    for (const m of this.sais.matchs)
      Object.defineProperty(m, 'cr', {
        get() {
          return source.compteRendu(this);
        },
      });
    this.matchs = this.sais.matchs;
    this.cloturer();
  }
  compteRendu(m) {
    if (this.relus.has(m.id)) return this.relus.get(m.id);
    const cr = this.sais.compteRendu(
      m,
      (id) => {
        const j = this.joueur(id);
        return { nom: j?.court ?? 'Joueur inconnu', num: j?.numero ?? null };
      },
      (id) => this.club(id)?.nom ?? 'Club inconnu',
    );
    /* tant que les fiches ne sont pas chargées, les noms manquent : on ne garde pas cette lecture */
    if (cr && this.charges.get(m.comp)?.pret) this.relus.set(m.id, cr);
    return cr;
  }

  /* ---------- Chargement ---------- */
  async chargerChampionnat(id) {
    if (!this.base) return;
    if (!this.charges.has(id)) {
      const p = (async () => {
        const [l, contrats] = await Promise.all([this.base.chargerChampionnat(id), this.base.contratsDe(id)]),
          parId = new Map(contrats.map((c) => [c.id, c]));
        for (const j of l) this.origines.set(j.id, j);
        this.joueurs = [...this.joueurs, ...l.map((j) => R.joueur(j, parId.get(j.contratActuelId) ?? null, this.date))];
        this.change();
        p.pret = true;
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
  /** Ce qu'un écran doit avoir en mémoire avant de s'afficher. */
  async preparer({ page, id, sous }) {
    if (!this.base) return;
    if (this.monClub) await this.chargerChampionnat(this.monClub.comp);
    if (page === 'transferts' || (['monde', 'palmares'].includes(page) && this.matchs.some((m) => m.score)))
      await this.tousLesJoueurs();
    if (page === 'competition' && this.competition(id)) await this.chargerChampionnat(id);
    if (['rencontre', 'match', 'direct', 'final', 'rapport'].includes(page) && this.match(id))
      await this.chargerChampionnat(this.match(id).comp);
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
  matchsDe(clubId) {
    return this.memo(`matchs${clubId}`, () => super.matchsDe(clubId));
  }
  /** Aucun transfert en cours de saison : tous les matchs d'un joueur sont dans le championnat de son club. */
  competitionsDuJoueur(id) {
    const j = this.joueur(id);
    return j ? this.competitionsDe(j.clubId) : [];
  }
  saisonsJoueur(id) {
    return this.fiches.get(id)?.saisons ?? [];
  }

  /* ---------- Le temps ---------- */
  get matchDuJour() {
    if (!this.monClub) return null;
    return this.matchsDe(this.clubId).find((m) => m.date === this.date && !m.score) ?? null;
  }
  get arret() {
    if (!this.sais) return { type: 'indisponible', raison: 'Les championnats n’ont pas pu être chargés.' };
    const m = this.matchDuJour;
    if (m) return { type: 'match', id: m.id };
    if (!this.sais.terminee) return null;
    return this.monClub ? { type: 'saison' } : { type: 'indisponible', raison: FIN };
  }
  /** Joue toutes les autres rencontres du jour, puis passe au lendemain. Rien ne change si un chargement échoue. */
  async jourSuivant() {
    const l = this.sais.aJouer(this.date);
    try {
      await Promise.all([...new Set(l.map((m) => m.comp))].map((c) => this.chargerChampionnat(c)));
    } catch (e) {
      console.error(e);
      throw new Error('Les effectifs n’ont pas pu être chargés. Vérifiez votre connexion, puis réessayez.');
    }
    const effectifs = new Map();
    for (const j of l.length ? this.origines.values() : []) {
      if (!effectifs.has(j.clubActuelId)) effectifs.set(j.clubActuelId, []);
      effectifs.get(j.clubActuelId).push(j);
    }
    for (const m of l) this.sais.simuler(m, (club) => effectifs.get(club) ?? []);
    this.date = ajouterJours(this.date, 1);
    return l;
  }
  /** Vrai si l'on doit rendre la main : match, date importante, ou journée de championnat terminée. */
  etape(joues) {
    if (this.arret || this.evenements.some((e) => e.date === this.date)) return true;
    if (!this.monClub) return joues.length > 0 && jourSemaine(this.date) === 0;
    const fin = joues.find((m) => m.comp === this.monClub.comp);
    return Boolean(
      fin &&
      !this.matchs.some((m) => m.comp === fin.comp && m.journee === fin.journee && !m.score && m.date >= fin.date),
    );
  }
  async avancer() {
    const joues = [];
    try {
      do joues.push(...(await this.jourSuivant()));
      while (!this.etape(joues));
    } finally {
      /* même interrompue, l'avance garde les jours complets */
      for (const j of this.joueurs) j.age = calculerAge(j.naissance, this.date);
      this.cloturer();
      this.change();
    }
    return { matchs: joues.length };
  }
  /** Fin de saison : champions ajoutés au palmarès et bilan du club. */
  cloturer() {
    if (!this.sais.terminee || this.bilanSaison) return;
    this.change();
    this.palmares = [
      ...this.competitions.map((c) => {
        const [un, deux] = this.classement(c.id);
        return {
          id: `${c.id}-${this.saison}`,
          comp: c.id,
          saison: this.saison,
          clubId: un.clubId,
          finalisteId: deux.clubId,
        };
      }),
      ...this.palmares,
    ];
    const a = +this.saison.slice(5);
    this.bilanSaison = { saison: this.saison, prochaine: `${a}-${a + 1}` };
    const source = this;
    Object.defineProperty(this.bilanSaison, 'joueurId', {
      get: () => source.meilleurs('note', { clubId: source.clubId, n: 1 })[0]?.j.id ?? null,
    });
  }

  /* ---------- Le match ---------- */
  /** Les deux équipes au format du moteur : la nôtre selon la composition choisie, l'autre selon ses qualités. */
  equipesDuMatch(m, compo) {
    const nous = m.dom === this.clubId ? 0 : 1,
      cotes = [m.dom, m.ext].map((id) => ({
        club: this.base.club(id),
        joueurs: [...this.origines.values()].filter((j) => j.clubActuelId === id),
      })),
      equipes = preparerMatch(...cotes);
    equipes[nous] = equipeChoisie(equipes[nous], compo, (id) => this.joueur(id), this.origines);
    return equipes;
  }
  noterResultat({ id, cr }) {
    const m = this.match(id);
    if (!m || (m.dom !== this.clubId && m.ext !== this.clubId)) throw new Error('Cette rencontre n’est pas la vôtre.');
    /* une seconde validation du même match ne change rien */
    if (m.score) return;
    if (m.date !== this.date) throw new Error('Cette rencontre ne se joue pas aujourd’hui.');
    const n = this.compo?.formation ?? ORGANISATION;
    this.sais.noter(id, {
      ...structuredClone(cr),
      formations: m.dom === this.clubId ? [n, ORGANISATION] : [ORGANISATION, n],
    });
    this.cloturer();
  }

  /* ---------- Actions ---------- */
  refus(action) {
    if (!PERMISES.includes(action)) return NON_INTEGRE;
    if (action !== 'avancer') return null;
    const a = this.arret;
    if (!a) return null;
    return a.raison ?? (a.type === 'match' ? 'Un match vous attend aujourd’hui.' : FIN);
  }
  async agir(action, donnees) {
    const non = this.refus(action);
    if (non) throw new Error(non);
    if (action === 'avancer') {
      /* un second appel pendant l'avance attend le premier, sans avancer deux fois */
      this.avance ??= this.avancer().finally(() => {
        this.avance = null;
        this.garder();
      });
      return this.avance;
    }
    if (action === 'compo') this.compo = donnees;
    if (action === 'tactique') this.tactiques = donnees;
    if (action === 'resultat') this.noterResultat(donnees);
    this.change();
    this.garder();
  }
  /** Sauvegarde automatique. Un stockage plein ne fait pas perdre l'action : il est signalé à l'écran. */
  garder() {
    this.modifie = true;
    this.echecSauvegarde = null;
    if (!preferences.sauvegardeAuto) return;
    try {
      this.sauvegarder();
    } catch (e) {
      if (!(e instanceof sauvegardes.ErreurSauvegarde)) throw e;
      this.echecSauvegarde = e.message;
    }
  }
  sauvegarder() {
    const t = Date.now();
    this.sauvegarde = sauvegardes.ecrire({
      ...this.sauvegarde,
      date: this.date,
      tempsJeu: this.sauvegarde.tempsJeu + Math.round((t - this.ouvertA) / 1000),
      donnees: {
        ...this.sauvegarde.donnees,
        versionDonnees: this.base?.manifeste.versionDonnees ?? this.sauvegarde.donnees.versionDonnees ?? null,
        tactiques: this.tactiques,
        compo: this.compo,
        saison: this.sais?.enregistrer() ?? this.sauvegarde.donnees.saison ?? null,
      },
    });
    this.ouvertA = t;
    this.modifie = false;
  }
}
