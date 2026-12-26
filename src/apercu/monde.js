/**
 * Monde de l'aperçu : les vrais clubs et joueurs de la base, dans une saison simulée, à la tête de Barcelona.
 * Il vit en mémoire : aucune lecture ni écriture de sauvegarde, et la base n'est jamais modifiée.
 * Les résultats sont joués jour après jour, donc classements, statistiques et articles concordent.
 */
import { SourceBase } from '../interface/sources/avecBase.js';
import * as R from '../interface/sources/raccordement.js';
import { creerCalendrier } from '../saison/calendrier.js';
import { ORGANISATION } from '../saison/saison.js';
import { ajouterJours, ecartJours } from '../interface/noyau/format.js';
import { normaliser, vierge } from '../interface/tactique/composition.js';
import { hasard, grain } from './hasard.js';
import { creerJeunes } from './joueurs.js';
import { jouerRapide, onze } from './rencontres.js';
import * as vie from './vie.js';

export const SCENARIOS = {
  saison: { nom: 'Milieu de saison', date: '2027-01-21' },
  debut: { nom: 'Saison non commencée', date: '2026-08-03' },
  fin: { nom: 'Saison terminée', date: '2027-06-10' },
  sansclub: { nom: 'Manager sans club', date: '2027-01-21' },
};
/** Barcelona dans la base. */
export const MON_CLUB = 'C000048';
const GRAINE = 509,
  COUPE = 'COPA';
/** Dates visées ; chaque tour prend le premier jour libre pour tous les clubs du pays. */
const TOURS = [
  ['Huitièmes de finale', '2026-10-14', 8],
  ['Quarts de finale', '2026-12-09', 4],
  ['Demi-finales', '2027-03-03', 2],
  ['Finale', '2027-05-22', 1],
];
const BLESSURES = [
  ['Élongation à la cuisse', 12, 20, 30],
  ['Entorse de la cheville', 18, 32, 45],
  ['Contusion au genou', 6, 12, 15],
  ['Déchirure au mollet', 28, 45, 60],
  ['Lésion du ligament du genou', 95, 130, 90],
];
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/** Effectifs, entraîneurs et arrivées de l'année, lus une fois pour toutes. */
async function lireBase({ base, catalogue }) {
  const [effectifs, entraineurs] = await Promise.all([
    Promise.all(
      catalogue.competitions.map(async (c) => {
        const [fiches, contrats] = await Promise.all([base.chargerChampionnat(c.id), base.contratsDe(c.id)]);
        return { fiches, contrats };
      }),
    ),
    Promise.all(catalogue.clubs.map(async (c) => [c.id, (await base.entraineur(c.entraineurId))?.identite.nomUsuel])),
  ]);
  const fiches = effectifs.flatMap((x) => x.fiches),
    arrivees = await Promise.all(
      fiches
        .filter(
          (j) => catalogue.clubs.find((c) => c.id === MON_CLUB).comp === base.club(j.clubActuelId)?.championnatActuelId,
        )
        .map(async (j) =>
          (await base.transferts(j.id))
            .filter((t) => t.date?.startsWith('2026') && t.versClubId === j.clubActuelId && t.deClubId)
            .map(R.transfert)
            .at(-1),
        ),
    );
  return {
    base,
    catalogue,
    fiches,
    contrats: new Map(effectifs.flatMap((x) => x.contrats.map((c) => [c.id, c]))),
    entraineurs: new Map(entraineurs),
    arrivees: arrivees.filter(Boolean),
  };
}

export class SourceApercu extends SourceBase {
  static async ouvrir(scenario, raccord) {
    const donnees = await lireBase(raccord),
      s = new SourceApercu(scenario, donnees);
    await s.nommer(s.transferts.flatMap((t) => [t.de, t.vers]));
    s.installer();
    return s;
  }
  constructor(scenario, donnees) {
    super(donnees.base);
    this.mode = 'apercu';
    this.scenario = SCENARIOS[scenario] ? scenario : 'saison';
    this.saison = '2026-2027';
    this.date = '2026-07-01';
    this.batir(donnees);
  }
  /** Joue la saison jusqu'à la date du scénario, puis prépare la vie du club. */
  installer() {
    const but = SCENARIOS[this.scenario].date;
    while (this.date < but) this.jourSuivant(true);
    if (this.scenario === 'sansclub') this.clubId = null;
    vie.installer(this);
    if (this.clubId) {
      const ef = this.effectif(),
        c = onze(this.monClub, ef, this.date);
      this.compo = normaliser({ ...vierge(c.formation), xi: c.xi }, ef);
      this.compo.tireurs = vie.tireurs(ef, this.compo);
      this.tactiques = vie.tactiques(this);
    }
    this.change();
  }
  batir({ base, catalogue, fiches, contrats, entraineurs, arrivees }) {
    this.pays = catalogue.pays;
    this.clubId = MON_CLUB;
    this.clubs = catalogue.clubs.map((c) => {
      const { niveauEquipe, formation } = base.club(c.id).sportif;
      return {
        ...c,
        niveau: niveauEquipe,
        formation: c.id === MON_CLUB ? '4-3-3' : formation,
        entraineur: entraineurs.get(c.id) ?? null,
      };
    });
    this.parClub = new Map(this.clubs.map((c) => [c.id, []]));
    for (const f of fiches) {
      const j = {
        ...R.joueur(f, contrats.get(f.contratActuelId) ?? null, SCENARIOS[this.scenario].date),
        condition: hasard(grain(f.id)).entre(88, 100),
      };
      this.origines.set(f.id, f);
      this.joueurs.push(j);
      this.parClub.get(j.clubId)?.push(j);
    }
    this.academie = creerJeunes(this.club(MON_CLUB), new Set(this.joueurs.map((j) => j.nom)));
    this.joueurs.push(...this.academie);
    this.transferts = arrivees.map((t) => ({ ...t, saison: this.saison }));
    this.competitions = catalogue.competitions.map((c) => ({ ...c }));
    for (const c of this.competitions)
      for (const m of creerCalendrier(c, GRAINE, (id) => base.club(id).stadeId))
        this.matchs.push({ ...m, tour: null, score: null, tab: null, statut: 'prevu' });
    this.ouvrirCoupe();
  }
  /** Coupe simplifiée : seize clubs du pays, quatre tours. */
  ouvrirCoupe() {
    const { pays } = this.monClub,
      ligues = this.competitions.filter((c) => c.pays === pays).sort((a, b) => a.niveau - b.niveau),
      forts = (c, n) =>
        this.clubs
          .filter((x) => x.comp === c.id)
          .sort((a, b) => b.niveau - a.niveau)
          .slice(0, n)
          .map((x) => x.id),
      pris = this.matchs.filter((m) => ligues.some((c) => c.id === m.comp)).map((m) => m.date),
      jours = [...new Set(pris)],
      libre = (d, n) => jours.every((x) => Math.abs(ecartJours(x, d)) >= n);
    this.tours = TOURS.map(([nom, vise, n]) => {
      const proches = Array.from({ length: 21 }, (_, i) => ajouterJours(vise, i));
      return { nom, n, date: proches.find((d) => libre(d, 2)) ?? proches.find((d) => libre(d, 1)) };
    });
    this.coupe = {
      id: COUPE,
      nom: 'Copa del Rey',
      court: 'Copa del Rey',
      pays,
      type: 'coupe',
      niveau: null,
      zones: [],
      saison: this.saison,
      clubs: [...forts(ligues[0], 10), ...forts(ligues[1], 6)],
    };
    this.competitions.push(this.coupe);
    this.titresCoupe = this.clubs
      .flatMap((c) =>
        (this.base.club(c.id).palmares?.[this.coupe.nom] ?? [])
          .filter((x) => /^20[2-9]\d-/.test(x) && x < this.saison)
          .map((saison) => ({ id: `${COUPE}-${saison}`, comp: COUPE, saison, clubId: c.id, finalisteId: null })),
      )
      .sort((a, b) => (a.saison < b.saison ? 1 : -1));
    this.tirage(0, this.coupe.clubs);
  }
  /** Le transfert d'un joueur déplace sa fiche d'une liste à l'autre. */
  effectif(clubId = this.clubId) {
    return [...(this.parClub.get(clubId) ?? [])];
  }
  fichesDuClub(clubId) {
    return this.effectif(clubId)
      .filter((j) => !j.blessure && !j.suspendu)
      .map((j) => this.origines.get(j.id));
  }
  async preparer({ page, id }) {
    if (page === 'joueur' && this.origines.has(id)) await this.chargerFiche(id);
  }
  tirage(tour, qualifies) {
    const { nom, date } = this.tours[tour],
      H = hasard(77 + tour),
      l = [...qualifies].sort(() => H.R() - 0.5);
    for (let i = 0; i < l.length; i += 2)
      this.matchs.push({
        id: `${COUPE}-${tour + 1}-${i / 2 + 1}`,
        comp: COUPE,
        journee: tour + 1,
        tour: nom,
        date,
        heure: i % 4 ? '21:00' : '18:30',
        dom: l[i],
        ext: l[i + 1],
        neutre: tour === 3,
        score: null,
        statut: 'prevu',
      });
  }

  /* ---------- Le temps ---------- */
  enregistrer(m, cr) {
    m.score = [...cr.score];
    m.tab = cr.tab || null;
    m.statut = 'termine';
    m.cr = cr;
    const H = hasard(grain(m.id + 'b'));
    cr.equipes.forEach((e) =>
      e.joueurs.forEach((x) => {
        const j = this.joueur(x.id);
        if (!j) return;
        const min = Math.max(0, (x.fin ?? 90) - x.debut);
        j.condition = Math.max(38, Math.round(j.condition - min * 0.36 - H.entre(0, 4)));
        if (H.chance(0.012)) this.blesser(j, H.un(BLESSURES), H);
      }),
    );
    if (m.comp === COUPE) {
      const t = this.matchs.filter((x) => x.comp === COUPE && x.journee === m.journee);
      if (t.every((x) => x.score) && t.length > 1)
        this.tirage(
          m.journee,
          t.map((x) => (this.issue(x, x.dom) === 'V' ? x.dom : x.ext)),
        );
    }
  }
  blesser(j, [type, min, max, gravite], H) {
    j.blessure = {
      type,
      gravite,
      debut: this.date,
      retourMin: ajouterJours(this.date, min),
      retourMax: ajouterJours(this.date, max),
      fin: ajouterJours(this.date, H.entre(min, max)),
    };
  }
  jourSuivant(tout) {
    const compos = (id) => {
      const c = this.club(id),
        ef = this.effectif(id),
        o = onze(c, ef, this.date);
      return {
        formation: o.formation,
        xi: o.xi.map((x) => this.joueur(x)),
        banc: ef.filter((j) => !o.xi.includes(j.id) && !j.blessure && !j.suspendu).sort((a, b) => b.niveau - a.niveau),
      };
    };
    for (const m of this.matchs.filter((x) => x.date === this.date && !x.score && x.statut !== 'reporte'))
      if (tout || (m.dom !== this.clubId && m.ext !== this.clubId))
        this.enregistrer(
          m,
          jouerRapide(m, [this.club(m.dom), this.club(m.ext)], [compos(m.dom), compos(m.ext)], m.comp === COUPE),
        );
    this.date = ajouterJours(this.date, 1);
    for (const j of this.joueurs) {
      if (j.condition < 100) j.condition = Math.min(100, j.condition + (j.blessure ? 1 : 4));
      if (j.blessure && j.blessure.fin <= this.date) j.blessure = null;
    }
    this.change();
  }
  get matchDuJour() {
    return this.clubId
      ? this.matchs.find((m) => m.date === this.date && !m.score && (m.dom === this.clubId || m.ext === this.clubId)) ||
          null
      : null;
  }
  get arret() {
    const d = this.decisionBloquante;
    if (d) return { type: 'decision', id: d.id };
    if (this.matchDuJour) return { type: 'match', id: this.matchDuJour.id };
    if (this.matchs.every((m) => m.score)) return { type: 'saison' };
    return null;
  }

  parcours(comp) {
    if (this.competition(comp)?.type !== 'coupe') return [];
    return this.tours.map(({ nom, date, n }, t) => ({
      nom,
      date,
      matchs: Array.from(
        { length: n },
        (_, i) => this.matchs.find((m) => m.id === `${comp}-${t + 1}-${i + 1}`) || null,
      ),
    }));
  }
  evolution(id) {
    return vie.evolution(this.joueur(id));
  }

  /* ---------- Actions ---------- */
  refus(action, x = {}) {
    const j = this.joueur(x.joueurId);
    if (['compo', 'tactique', 'lire', 'message'].includes(action)) return null;
    if (!this.clubId) return 'Vous n’avez pas de club.';
    const mercato = Object.values(this.competition(this.monClub.comp).marche).some(
      ([a, b]) => this.date >= a && this.date <= b,
    );
    if (action === 'offre') {
      if (!j || j.clubId === this.clubId) return 'Ce joueur est déjà dans votre club.';
      if (!mercato) return 'Le marché des transferts est fermé.';
      const o = this.offres.find(
        (y) => y.joueurId === j.id && y.sens === 'envoyee' && ['attente', 'contre', 'acceptee'].includes(y.statut),
      );
      return o ? 'Une offre est déjà en cours pour ce joueur.' : null;
    }
    if (action === 'liste' || action === 'contrat') {
      if (action === 'contrat' && x.offreId) return null;
      return j?.clubId === this.clubId
        ? j.jeune
          ? 'L’académie est gérée par le club.'
          : null
        : 'Ce joueur n’est pas dans votre club.';
    }
    if (action === 'repondreOffre') {
      const o = this.offres.find((y) => y.id === x.id);
      if (!o) return 'Cette offre n’existe plus.';
      if (o.echeance < this.date || o.statut === 'expiree') return 'Cette offre a expiré.';
      return ['attente', 'contre'].includes(o.statut) ? null : 'Cette offre est close.';
    }
    return null;
  }
  async agir(action, x = {}) {
    const r = this.refus(action, x);
    if (r) throw new Error(r);
    if (['offre', 'repondreOffre', 'contrat', 'avancer'].includes(action)) await attendre(350);
    const retour = this[`faire_${action}`]?.(x) ?? null;
    this.change();
    return retour;
  }
  faire_compo(c) {
    this.compo = c;
  }
  faire_tactique(t) {
    this.tactiques = t;
  }
  faire_lire({ id }) {
    for (const m of this.messages) if (!id || m.id === id) m.lu = true;
  }
  faire_liste({ joueurId }) {
    const j = this.joueur(joueurId);
    j.surListe = !j.surListe;
  }
  faire_message({ id, reponse }) {
    const m = this.messages.find((x) => x.id === id);
    if (!m?.decision || m.decision.reponse) return;
    if (m.decision.offreId) this.faire_repondreOffre({ id: m.decision.offreId, choix: reponse });
    m.decision.reponse = reponse;
    m.lu = true;
  }
  poster(m) {
    this.messages.unshift({ id: `msg${++this.nMsg}`, date: this.date, lu: false, ...m });
  }
  faire_offre({ joueurId, montant, bonus = 0, type = 'Achat' }) {
    const j = this.joueur(joueurId),
      o = {
        id: `o${++this.nOffre}`,
        sens: 'envoyee',
        joueurId,
        clubId: j.clubId,
        type,
        montant,
        bonus,
        date: this.date,
        echeance: ajouterJours(this.date, 5),
        statut: 'attente',
        historique: [{ date: this.date, par: 'nous', montant, bonus }],
      };
    this.offres.unshift(o);
    return o.id;
  }
  faire_repondreOffre({ id, choix, montant, bonus }) {
    const o = this.offres.find((y) => y.id === id),
      j = this.joueur(o.joueurId);
    if (choix === 'modifier') {
      Object.assign(o, { montant, bonus: bonus ?? o.bonus, statut: 'attente' });
      o.historique.push({ date: this.date, par: 'nous', montant, bonus: o.bonus });
    } else if (choix === 'refuser' || choix === 'retirer') {
      o.statut = choix === 'refuser' ? 'refusee' : 'retiree';
      o.historique.push({
        date: this.date,
        par: 'nous',
        texte: choix === 'refuser' ? 'Offre refusée' : 'Retrait de la négociation',
      });
    } else if (choix === 'accepter') {
      o.historique.push({ date: this.date, par: 'nous', texte: 'Accord donné' });
      if (o.sens === 'envoyee') {
        o.montant = o.contre ?? o.montant;
        o.statut = 'acceptee';
      } else this.transferer(o, j, o.clubId);
    }
    for (const m of this.messages) if (m.decision?.offreId === id && choix !== 'modifier') m.decision.reponse ||= choix;
  }
  transferer(o, j, vers) {
    const de = j.clubId;
    o.statut = 'terminee';
    this.parClub.get(de).splice(this.parClub.get(de).indexOf(j), 1);
    j.clubId = vers;
    this.parClub.get(vers).push(j);
    j.surListe = false;
    if (vers === this.clubId) {
      const pris = new Set(
        this.effectif()
          .filter((x) => x !== j)
          .map((x) => x.numero),
      );
      while (pris.has(j.numero)) j.numero = (j.numero % 98) + 1;
    }
    this.transferts.unshift({
      id: `t${o.id}`,
      joueurId: j.id,
      de,
      vers,
      montant: o.montant,
      date: this.date,
      type: o.type,
      saison: this.saison,
    });
    if (this.finances) {
      if (vers === this.clubId) this.finances.transferts.utilise += o.montant;
      else this.finances.transferts.initial += Math.round(o.montant * 0.6);
      this.finances.salaires.utilise = this.effectif().reduce((s, x) => s + (x.contrat?.salaire ?? 0), 0);
    }
    this.change();
    this.compo = normaliser(this.compo, this.effectif());
  }
  faire_contrat({ joueurId, salaire, duree, prime, offreId }) {
    const j = this.joueur(joueurId),
      attendu = vie.salaireAttendu(j);
    if (salaire < attendu * 0.92) return { accord: false, contre: { salaire: attendu, duree, prime } };
    j.contrat = { ...j.contrat, salaire, prime, debut: this.date, fin: `${2027 + duree - 1}-06-30` };
    if (offreId) {
      const o = this.offres.find((y) => y.id === offreId);
      this.transferer(o, j, this.clubId);
    } else if (this.finances)
      this.finances.salaires.utilise = this.effectif().reduce((s, x) => s + (x.contrat?.salaire ?? 0), 0);
    return { accord: true };
  }
  faire_resultat({ id, cr }) {
    const m = this.match(id);
    if (m.score) return;
    const f = m.dom === this.clubId ? [this.compo.formation, ORGANISATION] : [ORGANISATION, this.compo.formation];
    if (m.comp === COUPE && cr.score[0] === cr.score[1])
      cr.tab = hasard(grain(id + 'tab')).chance(0.5) ? [4, 3] : [2, 4];
    this.enregistrer(m, { ...cr, formations: f });
    this.change();
    vie.messageMatch(this, m);
  }
  faire_avancer() {
    this.jourSuivant(false);
    for (const o of this.offres) {
      if (['attente', 'contre'].includes(o.statut) && o.echeance < this.date) o.statut = 'expiree';
      else if (o.sens === 'envoyee' && o.statut === 'attente') vie.reponseClub(this, o);
    }
    vie.actualiser(this);
  }
}
