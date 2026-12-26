/**
 * La saison d'une carrière : rencontres de tous les championnats, résultats, et leur écriture dans la sauvegarde.
 * Tout ce qui a été joué est enregistré : une mise à jour de la base ou du calcul ne change jamais un résultat passé.
 * Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { creerCalendrier } from './calendrier.js';
import { TAILLE_RENCONTRE, ecrireMatch, ecrireRencontre, lireMatch, lireRencontre, lireScore } from './codage.js';
import { jouerRapide } from './matchRapide.js';

/** Organisation des équipes dirigées par le jeu, celle du moteur. */
export const ORGANISATION = '4-2-3-1';
const numero = (id) => parseInt(id.slice(1), 10).toString(36),
  identifiant = (t) => `P${String(parseInt(t, 36)).padStart(8, '0')}`;
const memesClubs = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

export class Saison {
  /**
   * `competitions` : { id, clubs, debut, fin, journees }. `etat` : ce que donnait `enregistrer()`, ou null pour une
   * saison neuve, entièrement fixée par `graine`.
   */
  constructor({ competitions, stadeDe, graine, debut, etat = null }) {
    this.graine = etat?.graine ?? graine;
    this.debut = etat?.debut ?? debut;
    this.effectifs = new Map(
      Object.entries(etat?.effectifs ?? {}).map(([club, t]) => [club, t.split(' ').map(identifiant)]),
    );
    this.rangs = new Map();
    this.matchs = [];
    this.championnats = new Map();
    for (const c of competitions) {
      let e = etat?.championnats?.[c.id];
      /* rien n'est joué et la liste des clubs a été corrigée dans la base : on refait ce calendrier */
      if (e && !e.resultats.some(Boolean) && !memesClubs(e.clubs, c.clubs)) e = null;
      const l = e ? this.relire(c.id, e) : creerCalendrier(c, this.graine, stadeDe);
      this.championnats.set(c.id, { clubs: e?.clubs ?? [...c.clubs], matchs: l });
      for (const m of l)
        this.matchs.push(
          Object.assign(m, { tour: null, score: m.score ?? null, tab: null, statut: m.score ? 'termine' : 'prevu' }),
        );
    }
    this.parId = new Map(this.matchs.map((m) => [m.id, m]));
    this.parDate = new Map();
    for (const m of this.matchs) this.parDate.set(m.date, [...(this.parDate.get(m.date) ?? []), m]);
  }
  relire(id, { clubs, rencontres, resultats }) {
    const parJour = clubs.length / 2,
      n = rencontres.length / TAILLE_RENCONTRE;
    if (!Number.isInteger(n) || n !== clubs.length * (clubs.length - 1)) throw new Error('Calendrier illisible.');
    return Array.from({ length: n }, (_, i) => {
      const r = lireRencontre(rencontres.slice(i * TAILLE_RENCONTRE, (i + 1) * TAILLE_RENCONTRE)),
        j = Math.floor(i / parJour),
        brut = resultats[i] ?? null;
      if (!clubs[r.dom] || !clubs[r.ext]) throw new Error('Calendrier illisible.');
      return {
        id: `${id}-${j + 1}-${(i % parJour) + 1}`,
        comp: id,
        journee: j + 1,
        date: ajouterJours(this.debut, r.jour),
        heure: r.heure,
        dom: clubs[r.dom],
        ext: clubs[r.ext],
        brut,
        score: brut && (typeof brut === 'string' ? lireScore(brut) : brut.score),
      };
    });
  }
  /** Objet JSON à placer dans la sauvegarde. */
  enregistrer() {
    return {
      graine: this.graine,
      debut: this.debut,
      effectifs: Object.fromEntries([...this.effectifs].map(([club, l]) => [club, l.map(numero).join(' ')])),
      championnats: Object.fromEntries(
        [...this.championnats].map(([id, { clubs, matchs }]) => [
          id,
          {
            clubs,
            rencontres: matchs
              .map((m) =>
                ecrireRencontre({
                  dom: clubs.indexOf(m.dom),
                  ext: clubs.indexOf(m.ext),
                  jour: joursEntre(this.debut, m.date),
                  heure: m.heure,
                }),
              )
              .join(''),
            resultats: matchs.map((m) => m.brut ?? null),
          },
        ]),
      ),
    };
  }

  /* ---------- Jouer ---------- */
  aJouer(date) {
    return (this.parDate.get(date) ?? []).filter((m) => !m.score);
  }
  get terminee() {
    return this.matchs.every((m) => m.score);
  }
  /** Rang d'un joueur dans la liste enregistrée de son club ; la liste ne fait que s'allonger. */
  rang(club, id) {
    if (!this.rangs.has(club)) {
      if (!this.effectifs.has(club)) this.effectifs.set(club, []);
      this.rangs.set(club, new Map(this.effectifs.get(club).map((x, i) => [x, i])));
    }
    const r = this.rangs.get(club);
    if (!r.has(id)) r.set(id, this.effectifs.get(club).push(id) - 1);
    return r.get(id);
  }
  /** Résultat rapide d'une rencontre ; un match déjà joué n'est jamais rejoué. */
  simuler(m, effectifDe) {
    if (m.score) return;
    const r = jouerRapide([this.graine, m.id], [effectifDe(m.dom), effectifDe(m.ext)]);
    m.brut = ecrireMatch(r, (camp, id) => this.rang(camp ? m.ext : m.dom, id));
    m.score = r.score;
    m.statut = 'termine';
  }
  /** Compte rendu d'un match dirigé par le joueur, gardé tel quel. */
  noter(id, cr) {
    const m = this.parId.get(id);
    if (!m || m.score) return false;
    m.brut = cr;
    m.score = [...cr.score];
    m.statut = 'termine';
    return true;
  }

  /* ---------- Relire ---------- */
  /** `decrire(joueurId)` : { nom, num }. */
  compteRendu(m, decrire, nomDuClub) {
    if (!m.brut) return null;
    if (typeof m.brut !== 'string') return m.brut;
    const { score, stats, feuilles, faits } = lireMatch(m.brut),
      clubs = [m.dom, m.ext];
    feuilles.forEach((l, camp) => {
      for (const x of l)
        Object.assign(
          x,
          { id: this.effectifs.get(clubs[camp])[x.rang] },
          decrire(this.effectifs.get(clubs[camp])[x.rang]),
        );
    });
    const [camp, homme] = feuilles
        .flatMap((l, i) => l.map((x) => [i, x]))
        .reduce((a, b) => (b[1].note > a[1].note ? b : a)),
      texte = {
        goal: (f) => f.x.nom + (f.pen ? ' (pen.)' : ''),
        yellow: (f) => f.x.nom,
        red: (f) => f.x.nom,
        sub: (f) => `${f.x.nom} remplace ${f.sort.nom}`,
      };
    const lignes = faits.map((f) => ({ min: f.min, type: f.type, camp: f.camp, texte: texte[f.type](f) })),
      moitie = lignes.findIndex((f) => f.min > 45);
    lignes.splice(moitie < 0 ? lignes.length : moitie, 0, { min: 45, type: 'half', camp: -1, texte: 'Mi-temps' });
    lignes.push({ min: 90, type: 'end', camp: -1, texte: 'Fin du match' });
    return {
      score,
      homme: { camp, nom: homme.nom, id: homme.id, note: homme.note },
      buts: faits
        .filter((f) => f.type === 'goal')
        .map((f) => ({
          min: f.min,
          camp: f.camp,
          nom: f.x.nom,
          id: f.x.id,
          passeurId: f.passeur?.id ?? null,
          pen: f.pen,
          csc: false,
        })),
      faits: lignes,
      equipes: feuilles.map((l, i) => ({
        nom: nomDuClub(clubs[i]),
        stats: {
          ...stats[i],
          xg: null,
          jaunes: l.reduce((s, x) => s + x.jaunes, 0),
          rouges: l.filter((x) => x.rouge).length,
        },
        joueurs: l.map(({ id, nom, num, note, debut, fin, buts, passesD, jaunes, rouge }) => ({
          ...{ id, nom, num, note, debut, fin, buts, passesD, jaunes, rouge },
          tirs: null,
          passes: null,
          reussies: null,
        })),
      })),
      formations: [ORGANISATION, ORGANISATION],
    };
  }
}
