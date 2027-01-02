/**
 * Ce que tous les écrans savent lire. Une liste vide ou `null` signifie « donnée absente » :
 * l'écran l'indique et n'invente rien. La carrière et l'aperçu en sont deux versions séparées.
 */
export const NON_INTEGRE = 'Cette action n’est pas encore disponible dans votre carrière.';

export class Source {
  constructor() {
    Object.assign(this, {
      mode: 'carriere',
      version: 0,
      date: null,
      saison: null,
      manager: null,
      clubId: null,
      pays: [],
      competitions: [],
      clubs: [],
      joueurs: [],
      matchs: [],
      evenements: [],
      messages: [],
      conseils: [],
      offres: [],
      rapportsRecrutement: [],
      transferts: [],
      finances: null,
      staff: [],
      academie: [],
      semaine: null,
      programme: null,
      medical: [],
      articles: [],
      palmares: [],
      objectifs: [],
      records: [],
      bilanSaison: null,
      tactiques: [],
      compo: null,
      presse: null,
      direction: null,
      opportunites: [],
    });
    this.index = new Map();
  }
  /** À appeler après toute modification : les écrans relisent les données. */
  change() {
    this.version++;
    this.index.clear();
  }
  chercher(liste, id) {
    if (id === null || id === undefined) return null;
    if (!this.index.has(liste)) this.index.set(liste, new Map(this[liste].map((x) => [String(x.id), x])));
    return this.index.get(liste).get(String(id)) || null;
  }
  club(id) {
    return this.chercher('clubs', id);
  }
  joueur(id) {
    return this.chercher('joueurs', id);
  }
  competition(id) {
    return this.chercher('competitions', id);
  }
  match(id) {
    return this.chercher('matchs', id);
  }
  /** Espace professionnel du manager et dossiers d'emploi : absents tant que la source ne les fournit pas. */
  get pro() {
    return null;
  }
  get dossiers() {
    return [];
  }
  get comparaison() {
    return [];
  }
  avisBudget() {
    return null;
  }
  get monClub() {
    return this.club(this.clubId);
  }
  /** Équipe que l'on dirige, quelle qu'elle soit. Une sélection la remplace dans la carrière. */
  get equipeId() {
    return this.clubId;
  }
  get monEquipe() {
    return this.club(this.equipeId);
  }
  /** Lecture des sélections : absente hors d'une carrière. */
  get international() {
    return null;
  }
  get selection() {
    return this.nation ?? null;
  }
  set selection(x) {
    this.nation = x;
  }
  estNation() {
    return false;
  }
  effectif(clubId = this.clubId) {
    return clubId === null ? [] : this.joueurs.filter((j) => j.clubId === clubId && !j.jeune);
  }
  matchsDe(clubId) {
    return this.matchs.filter((m) => m.dom === clubId || m.ext === clubId).sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  prochains(clubId, n) {
    return this.matchsDe(clubId)
      .filter((m) => !m.score && !['annule', 'reporte', 'aconfirmer'].includes(m.statut) && m.date >= this.date)
      .slice(0, n);
  }
  resultats(clubId, n) {
    const r = this.matchsDe(clubId).filter((m) => m.score);
    return n ? r.slice(-n) : r;
  }
  /** V, N ou D selon le score enregistré ; les tirs au but départagent une coupe. */
  issue(m, clubId) {
    if (!m.score) return null;
    const i = m.dom === clubId ? 0 : 1,
      d = m.score[i] - m.score[1 - i] || (m.tab ? m.tab[i] - m.tab[1 - i] : 0);
    return d > 0 ? 'V' : d < 0 ? 'D' : 'N';
  }
  forme(clubId, n = 5) {
    return this.resultats(clubId, n).map((m) => this.issue(m, clubId));
  }
  competitionsDe(clubId) {
    return this.competitions.filter((c) => c.clubs.includes(clubId));
  }
  /** Vrai si le métier fournit la condition et les blessures. */
  get suitLaSante() {
    return this.joueurs.some((j) => j.condition !== null);
  }
  get nonLus() {
    return this.messages.filter((m) => !m.lu);
  }
  get decisionBloquante() {
    return this.messages.find((m) => m.decision?.bloquante && !m.decision.reponse) || null;
  }

  /* Calculs fournis par le métier : null tant qu'ils n'existent pas. */
  classement() {
    return null;
  }
  statsJoueur() {
    return null;
  }
  statsClub() {
    return null;
  }
  meilleurs() {
    return [];
  }
  parcours() {
    return [];
  }
  evolution() {
    return null;
  }
  saisonsJoueur() {
    return [];
  }

  /** null si l'action est permise, sinon la raison affichée au joueur. */
  refus() {
    return NON_INTEGRE;
  }
  async agir() {
    throw new Error(NON_INTEGRE);
  }
  /** Ce qui empêche « Continuer », ou null. */
  get arret() {
    return { type: 'indisponible', raison: 'Aucune échéance au calendrier.' };
  }
}
