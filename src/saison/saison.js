/**
 * La saison d'une carrière : rencontres de tous les championnats, résultats, et leur écriture dans la sauvegarde.
 * Tout ce qui a été joué est enregistré : une mise à jour de la base ou du calcul ne change jamais un résultat passé.
 * Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { creerCalendrier } from './calendrier.js';
import {
  TAILLE_RENCONTRE,
  ecrireMatch,
  ecrireRencontre,
  lireMatch,
  lireRencontre,
  lireScore,
  lireTab,
} from './codage.js';
import { jouerRapide } from './matchRapide.js';

/** Organisation des équipes dans les matchs enregistrés avant l'arrivée des formations réelles. */
export const ORGANISATION = '4-2-3-1';
const numero = (id) => parseInt(id.slice(1), 10).toString(36),
  identifiant = (t) => `P${String(parseInt(t, 36)).padStart(8, '0')}`;
const memesClubs = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

/** Champs d'une rencontre hors championnat, dans l'ordre de la sauvegarde. */
const CHAMPS = ['id', 'comp', 'journee', 'tour', 'manche', 'date', 'heure', 'dom', 'ext', 'neutre', 'aller', 'fixe'];

export class Saison {
  /**
   * `competitions` : { id, clubs, debut, fin, journees }. `etat` : ce que donnait `enregistrer()`, ou null pour une
   * saison neuve, entièrement fixée par `graine`.
   */
  constructor({ competitions, stadeDe, graine, debut, etat = null, prisesDe = () => undefined }) {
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
      const l = e ? this.relire(c.id, e) : creerCalendrier(c, this.graine, stadeDe, prisesDe(c.id));
      this.championnats.set(c.id, { clubs: e?.clubs ?? [...c.clubs], matchs: l });
      for (const m of l)
        this.matchs.push(
          Object.assign(m, { tour: null, score: m.score ?? null, tab: null, statut: m.score ? 'termine' : 'prevu' }),
        );
    }
    this.parId = new Map();
    this.parDate = new Map();
    for (const m of this.matchs) this.indexer(m);
    /* coupes, matchs européens et barrages : ajoutés au fil des tirages */
    this.autres = [];
    this.ajouter(
      (etat?.autres ?? []).map(([brut, ...v]) => ({
        ...Object.fromEntries(CHAMPS.map((c, i) => [c, v[i] ?? null])),
        brut,
        score: brut && (typeof brut === 'string' ? lireScore(brut) : brut.score),
        tab: brut && (typeof brut === 'string' ? lireTab(brut) : (brut.tab ?? null)),
      })),
    );
  }
  indexer(m) {
    this.parId.set(m.id, m);
    if (!this.parDate.has(m.date)) this.parDate.set(m.date, []);
    this.parDate.get(m.date).push(m);
  }
  /** Ajoute des rencontres hors championnat ; un identifiant déjà présent n'est jamais ajouté deux fois. */
  ajouter(l) {
    const neuves = l.filter((m) => !this.parId.has(m.id));
    for (const x of neuves) {
      const m = Object.assign(x, { brut: x.brut ?? null, score: x.score ?? null, tab: x.tab ?? null });
      m.statut = m.score ? 'termine' : 'prevu';
      this.matchs.push(m);
      this.autres.push(m);
      this.indexer(m);
    }
    return neuves;
  }
  /** Déplace une rencontre à venir. */
  deplacer(m, date, heure) {
    if (m.score) throw new Error('Un match joué ne se déplace pas.');
    const l = this.parDate.get(m.date);
    l.splice(l.indexOf(m), 1);
    Object.assign(m, { date, heure });
    if (!this.parDate.has(date)) this.parDate.set(date, []);
    this.parDate.get(date).push(m);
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
      autres: this.autres.map((m) => [m.brut, ...CHAMPS.map((c) => m[c] ?? null)]),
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
  /**
   * Résultat rapide d'une rencontre ; un match déjà joué n'est jamais rejoué. `equipeDe` : plan d'un entraîneur, ou
   * simple effectif. Rend le résultat détaillé, pour la fatigue, les cartons et les blessures.
   */
  simuler(m, equipeDe, regle) {
    if (m.score) return null;
    const r = jouerRapide([this.graine, m.id], [equipeDe(m.dom), equipeDe(m.ext)], regle);
    m.brut = ecrireMatch(r, (camp, id) => this.rang(camp ? m.ext : m.dom, id));
    m.score = r.score;
    m.tab = r.tab;
    m.statut = 'termine';
    return r;
  }
  /** Compte rendu d'un match dirigé par le joueur, gardé tel quel. */
  noter(id, cr) {
    const m = this.parId.get(id);
    if (!m || m.score) return false;
    m.brut = cr;
    m.score = [...cr.score];
    m.tab = cr.tab ? [...cr.tab] : null;
    m.statut = 'termine';
    return true;
  }

  /* ---------- Relire ---------- */
  /** `decrire(joueurId)` : { nom, num }. */
  compteRendu(m, decrire, nomDuClub) {
    /* d'un match ancien, il ne reste que le score */
    if (!m.brut || m.brut.resume) return null;
    if (typeof m.brut !== 'string') return m.brut;
    const { score, stats, feuilles, faits, formations, prolongation, tab } = lireMatch(m.brut),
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
        goal: (f) => f.x.nom + (f.pen ? ' (pen.)' : f.genre === 'csc' ? ' (c.s.c.)' : ''),
        yellow: (f) => f.x.nom,
        red: (f) => f.x.nom,
        sub: (f) => `${f.x.nom} remplace ${f.sort.nom}`,
        forme: (f) => `${nomDuClub(clubs[f.camp])} passe en ${f.formation}`,
      };
    const lignes = faits.map((f) => ({ min: f.min, type: f.type, camp: f.camp, texte: texte[f.type](f) })),
      moitie = lignes.findIndex((f) => f.min > 45);
    lignes.splice(moitie < 0 ? lignes.length : moitie, 0, { min: 45, type: 'half', camp: -1, texte: 'Mi-temps' });
    lignes.push({
      min: prolongation ? 120 : 90,
      type: 'end',
      camp: -1,
      texte: tab ? `Tirs au but : ${tab.join(' – ')}` : prolongation ? 'Fin de la prolongation' : 'Fin du match',
    });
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
          ...(f.passeur ? { passeur: { nom: f.passeur.nom, id: f.passeur.id } } : {}),
          ...(f.avant ? { avant: { nom: f.avant.nom, id: f.avant.id } } : {}),
          ...(f.genre ? { type: f.genre, origine: f.origine } : {}),
          ...(f.min > 90 ? { prolongation: true } : {}),
          pen: f.pen,
          csc: f.genre === 'csc',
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
      prolongation,
      tab,
      formations: formations ?? [ORGANISATION, ORGANISATION],
      /* les systèmes successifs de chaque équipe, minute par minute */
      systemes: [0, 1].map((camp) => [
        { min: 0, formation: formations?.[camp] ?? ORGANISATION },
        ...faits
          .filter((f) => f.type === 'forme' && f.camp === camp)
          .map((f) => ({ min: f.min, formation: f.formation })),
      ]),
    };
  }
}
