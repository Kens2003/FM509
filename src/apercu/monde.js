/**
 * Monde fictif de l'aperçu. Il vit en mémoire : aucune lecture ni écriture de sauvegarde.
 * Les résultats sont joués jour après jour, donc classements, statistiques et articles concordent.
 */
import { Source } from '../interface/sources/source.js';
import { ajouterJours } from '../interface/noyau/format.js';
import { normaliser, vierge } from '../interface/tactique/composition.js';
import { hasard, grain } from './hasard.js';
import { PAYS, CLUBS, COMPETITIONS } from './clubs.js';
import { creerEffectif, niveauDe } from './joueurs.js';
import { calendrier, formationClub, jouerRapide, onze } from './rencontres.js';
import * as vie from './vie.js';

export const SCENARIOS = {
  saison: { nom: 'Milieu de saison', date: '2027-01-21' },
  debut: { nom: 'Saison non commencée', date: '2026-08-03' },
  fin: { nom: 'Saison terminée', date: '2027-06-02' },
  sansclub: { nom: 'Manager sans club', date: '2027-01-21' },
};
export const MON_CLUB = 'OVA';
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

export class SourceApercu extends Source {
  constructor(scenario = 'saison') {
    super();
    this.mode = 'apercu';
    this.scenario = SCENARIOS[scenario] ? scenario : 'saison';
    this.saison = '2026-2027';
    this.date = '2026-07-01';
    this.H = hasard(509);
    this.batir();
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
  batir() {
    this.pays = PAYS;
    this.clubId = MON_CLUB;
    const n = { n: 1, noms: new Set() };
    for (const [comp, liste] of Object.entries(CLUBS)) {
      const p = PAYS.find((x) => x.id === comp.slice(0, 3));
      for (const [nom, court, code, ville, stade, a, b, motif, forme, partition, niveau] of liste) {
        const H = hasard(grain(nom));
        const club = {
          id: code,
          nom,
          court,
          code,
          ville,
          pays: p.id,
          comp,
          niveau,
          stade: { nom: stade, capacite: H.entre(8, 46) * 1000 + niveau * 50 },
          fondation: H.entre(1896, 1968),
          tenue: { principale: a, seconde: b, motif },
          exterieur: { principale: b, seconde: a, motif: 'uni' },
          ecusson: { forme, partition, sigle: code.slice(0, 2) },
          entraineur: null,
          eligible: comp === 'FRA1' || comp === 'FRA2' || niveau < 78,
        };
        this.clubs.push(club);
        this.joueurs.push(...creerEffectif(club, p.noms, n));
        if (code === MON_CLUB) this.academie = creerEffectif(club, p.noms, n, { jeunes: true });
      }
    }
    this.joueurs.push(...this.academie);
    this.competitions = COMPETITIONS.map((c) => ({
      ...c,
      saison: this.saison,
      clubs: c.type === 'coupe' ? [] : this.clubs.filter((x) => x.comp === c.id).map((x) => x.id),
    }));
    const coupe = this.competitions.find((c) => c.type === 'coupe');
    const tri = (id) =>
      this.clubs
        .filter((c) => c.comp === id)
        .sort((a, b) => b.niveau - a.niveau)
        .map((c) => c.id);
    coupe.clubs = [...tri('FRA1').slice(0, 10), ...tri('FRA2').slice(0, 6)];
    for (const c of this.competitions)
      if (c.type === 'championnat')
        this.matchs.push(
          ...calendrier(
            c.id,
            c.clubs,
            c.id === 'FRA1' ? '2026-08-15' : '2026-08-22',
            hasard(grain(c.id)),
            c.id === 'FRA1' ? 7 : 14,
          ),
        );
    this.tirage(0, coupe.clubs);
  }
  tirage(tour, qualifies) {
    const [nom, date] = TOURS[tour],
      H = hasard(77 + tour),
      l = [...qualifies].sort(() => H.R() - 0.5);
    for (let i = 0; i < l.length; i += 2)
      this.matchs.push({
        id: `FRAC-${tour + 1}-${i / 2 + 1}`,
        comp: 'FRAC',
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
    this.change();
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
    if (m.comp === 'FRAC') {
      const t = this.matchs.filter((x) => x.comp === 'FRAC' && x.journee === m.journee);
      if (t.every((x) => x.score) && t.length > 1)
        this.tirage(
          m.journee,
          t.map((x) => (this.issue(x, x.dom) === 'V' ? x.dom : x.ext)),
        );
    }
    this.change();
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
        banc: ef
          .filter((j) => !o.xi.includes(j.id) && !j.blessure && !j.suspendu)
          .sort((a, b) => niveauDe(b) - niveauDe(a)),
      };
    };
    for (const m of this.matchs.filter((x) => x.date === this.date && !x.score && x.statut !== 'reporte'))
      if (tout || (m.dom !== this.clubId && m.ext !== this.clubId))
        this.enregistrer(
          m,
          jouerRapide(m, [this.club(m.dom), this.club(m.ext)], [compos(m.dom), compos(m.ext)], m.comp === 'FRAC'),
        );
    this.date = ajouterJours(this.date, 1);
    for (const j of this.joueurs) {
      if (j.condition < 100) j.condition = Math.min(100, j.condition + (j.blessure ? 1 : 4));
      if (j.blessure && j.blessure.fin <= this.date) j.blessure = null;
    }
    this.version++;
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
    if (this.date >= '2027-06-01') return { type: 'saison' };
    return null;
  }

  /* ---------- Statistiques ---------- */
  memo(cle, f) {
    if (!this.index.has(cle)) this.index.set(cle, f());
    return this.index.get(cle);
  }
  lignesJoueurs() {
    return this.memo('lignes', () => {
      const r = new Map();
      for (const m of this.matchs)
        if (m.cr)
          m.cr.equipes.forEach((e, camp) =>
            e.joueurs.forEach((x) => {
              if (!r.has(x.id)) r.set(x.id, []);
              r.get(x.id).push({ m, x, camp });
            }),
          );
      return r;
    });
  }
  matchsJoueur(id) {
    return (this.lignesJoueurs().get(id) || []).sort((a, b) => (a.m.date < b.m.date ? -1 : 1));
  }
  statsJoueur(id, { comp } = {}) {
    const l = this.matchsJoueur(id).filter((y) => !comp || y.m.comp === comp);
    if (!l.length) return null;
    const s = { matchs: l.length, titulaire: 0, minutes: 0, buts: 0, passes: 0, jaunes: 0, rouges: 0, note: 0 };
    for (const { x } of l) {
      s.titulaire += x.debut ? 0 : 1;
      s.minutes += Math.max(0, (x.fin ?? 90) - x.debut);
      s.buts += x.buts;
      s.passes += x.passesD;
      s.jaunes += x.jaunes;
      s.rouges += x.rouge ? 1 : 0;
      s.note += x.note;
    }
    s.note = Math.round((s.note / l.length) * 100) / 100;
    return s;
  }
  classement(comp, { journee, lieu } = {}) {
    return this.memo(`cl${comp}|${journee}|${lieu}`, () => {
      const c = this.competition(comp);
      if (!c || c.type !== 'championnat') return null;
      const r = new Map(
        c.clubs.map((id) => [id, { clubId: id, mj: 0, v: 0, n: 0, d: 0, bp: 0, bc: 0, pts: 0, forme: [] }]),
      );
      const l = this.matchs.filter((m) => m.comp === comp && m.score && (!journee || m.journee <= journee));
      l.sort((a, b) => (a.date < b.date ? -1 : 1));
      for (const m of l)
        [m.dom, m.ext].forEach((id, i) => {
          if ((lieu === 'dom' && i) || (lieu === 'ext' && !i)) return;
          const x = r.get(id),
            k = this.issue(m, id);
          x.mj++;
          x[k.toLowerCase()]++;
          x.bp += m.score[i];
          x.bc += m.score[1 - i];
          x.pts += k === 'V' ? 3 : k === 'N' ? 1 : 0;
          x.forme.push(k);
        });
      return [...r.values()]
        .map((x) => ({ ...x, diff: x.bp - x.bc, forme: x.forme.slice(-5) }))
        .sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.bp - a.bp || (a.clubId < b.clubId ? -1 : 1))
        .map((x, i) => ({ ...x, place: i + 1 }));
    });
  }
  statsClub(clubId, { comp, lieu, debut, fin } = {}) {
    const l = this.resultats(clubId).filter(
      (m) =>
        (!comp || m.comp === comp) &&
        (!lieu || (m.dom === clubId) === (lieu === 'dom')) &&
        (!debut || m.date >= debut) &&
        (!fin || m.date <= fin),
    );
    if (!l.length) return null;
    const s = {
      mj: l.length,
      v: 0,
      n: 0,
      d: 0,
      bp: 0,
      bc: 0,
      inviole: 0,
      possession: 0,
      tirs: 0,
      cadres: 0,
      passes: 0,
      reussies: 0,
      formations: {},
    };
    for (const m of l) {
      const i = m.dom === clubId ? 0 : 1,
        e = m.cr.equipes[i].stats;
      s[this.issue(m, clubId).toLowerCase()]++;
      s.bp += m.score[i];
      s.bc += m.score[1 - i];
      if (!m.score[1 - i]) s.inviole++;
      for (const k of ['possession', 'tirs', 'cadres', 'passes', 'reussies']) s[k] += e[k];
      const f = m.cr.formations?.[i];
      if (f) s.formations[f] = (s.formations[f] || 0) + 1;
    }
    s.possession = Math.round(s.possession / l.length);
    return s;
  }
  /** cle : buts, passes, note ou minutes. La note demande un tiers des matchs joués au moins. */
  meilleurs(cle, { comp, clubId, pays, niveau, n = 5 } = {}) {
    const comps = new Set(
        this.competitions
          .filter(
            (c) => (!comp || c.id === comp) && (!pays || c.pays === pays) && (!niveau || c.niveau === Number(niveau)),
          )
          .map((c) => c.id),
      ),
      r = [];
    for (const j of this.joueurs) {
      if (clubId && j.clubId !== clubId) continue;
      const l = (this.lignesJoueurs().get(j.id) || []).filter((y) => comps.has(y.m.comp));
      if (!l.length) continue;
      const v = l.reduce(
        (s, { x }) =>
          s +
          (cle === 'buts' ? x.buts : cle === 'passes' ? x.passesD : cle === 'note' ? x.note : (x.fin ?? 90) - x.debut),
        0,
      );
      r.push({ j, matchs: l.length, v: cle === 'note' ? Math.round((v / l.length) * 100) / 100 : v });
    }
    const max = Math.max(1, ...r.map((x) => x.matchs));
    return r
      .filter((x) => x.v > 0 && (cle !== 'note' || x.matchs >= max / 3))
      .sort((a, b) => b.v - a.v || a.matchs - b.matchs || (a.j.id < b.j.id ? -1 : 1))
      .slice(0, n);
  }
  parcours(comp) {
    if (this.competition(comp)?.type !== 'coupe') return [];
    return TOURS.map(([nom, date, n], t) => ({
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
  saisonsJoueur(id) {
    return vie.saisonsPassees(this, this.joueur(id));
  }

  /* ---------- Actions ---------- */
  refus(action, x = {}) {
    const j = this.joueur(x.joueurId);
    if (['compo', 'tactique', 'lire', 'message'].includes(action)) return null;
    if (!this.clubId) return 'Vous n’avez pas de club.';
    const mercato = this.date >= '2027-01-01' && this.date <= '2027-01-31';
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
    j.clubId = vers;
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
      this.finances.salaires.utilise = this.effectif().reduce((s, x) => s + x.contrat.salaire, 0);
    }
    this.change();
    this.compo = normaliser(this.compo, this.effectif());
  }
  faire_contrat({ joueurId, salaire, duree, prime, offreId }) {
    const j = this.joueur(joueurId),
      attendu = vie.salaireAttendu(j);
    if (salaire < attendu * 0.92) return { accord: false, contre: { salaire: attendu, duree, prime } };
    Object.assign(j.contrat, { salaire, prime, debut: this.date, fin: `${2027 + duree - 1}-06-30` });
    if (offreId) {
      const o = this.offres.find((y) => y.id === offreId);
      this.transferer(o, j, this.clubId);
    } else if (this.finances)
      this.finances.salaires.utilise = this.effectif().reduce((s, x) => s + x.contrat.salaire, 0);
    return { accord: true };
  }
  faire_resultat({ id, cr }) {
    const m = this.match(id);
    if (m.score) return;
    const f =
      m.dom === this.clubId
        ? [this.compo.formation, formationClub(this.club(m.ext))]
        : [formationClub(this.club(m.dom)), this.compo.formation];
    if (m.comp === 'FRAC' && cr.score[0] === cr.score[1])
      cr.tab = hasard(grain(id + 'tab')).chance(0.5) ? [4, 3] : [2, 4];
    this.enregistrer(m, { ...cr, formations: f });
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
  /** Équipe adverse prête pour le moteur. */
  compoAdverse(clubId) {
    const ef = this.effectif(clubId),
      o = onze(this.club(clubId), ef, this.date);
    return normaliser({ ...vierge(o.formation), xi: o.xi }, ef);
  }
}
