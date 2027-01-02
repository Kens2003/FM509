/**
 * Le monde vivant d'une carrière : joueurs, clubs, entraîneurs, épreuves, marché et temps qui passe. La base de données
 * donne le point de départ et n'est jamais modifiée. Tout le hasard vient de la graine : même carrière, mêmes décisions,
 * même suite. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { CLES_ATTRIBUTS } from '../donnees/configuration/attributs.js';
import { RETOUCHES } from '../donnees/configuration/references.js';
import { rivauxDe } from '../donnees/configuration/rivalites.js';
import { VERSION_CALIBRAGE } from '../donnees/configuration/calibrage.js';
import { moyennes } from '../donnees/services/calculMoyenne.js';
import { generateur } from '../donnees/services/hasard.js';
import { espacer } from '../competitions/espacement.js';
import { EXTERNES, effectifExterne, ficheClub } from '../competitions/externes.js';
import { etape as etapeEpreuve, regleDe } from '../competitions/epreuves.js';
import { TREVES_HIVER, semainesPrises } from '../competitions/formats.js';
import { appelerJeune, ouvrirPhase, terminerCarrieres } from './saisons.js';
import { Saison } from '../saison/saison.js';
import { formationActuelle } from '../tactique/formations.js';
import { creerCoach, preparer } from '../tactique/coach.js';
import { forceClub } from './force.js';
import {
  cloturerMois,
  creerFinances,
  echeancesDuJour,
  liberer,
  mouvement,
  payer,
  recetteDuMatch,
  reserver,
  anniversaire,
  verifierFinances,
} from './finances.js';
import { plafondAutorise } from './budgets.js';
import * as clauses from './clauses.js';
import * as demographie from './demographie.js';
import * as J from './joueurs.js';
import { statutPour } from './marche.js';
import * as mercato from './mercato.js';
import { prendreClub } from './defis.js';
import { fixerObjectifs } from './objectifs.js';
import { controler, horizon, peutEnregistrer } from './regles.js';
import * as europe from './europe.js';
import * as chronique from './chronique.js';
import * as analyste from './analyste.js';
import * as medical from './medical.js';
import * as projet from './projet.js';
import * as reports from '../competitions/reports.js';
import * as selections from '../selections/index.js';
import * as climat from './climat.js';
import * as reglement from './reglement.js';
import * as negociations from './negociations.js';
import * as contrats from './contrats.js';
import * as valeurs from './valeurs.js';
import * as vie from './vie.js';
import * as ballonOr from './recompenses/ballonOr.js';
import { banc, posteNeuf, verifierContrat } from './banc.js';
import * as carriere from './manager/index.js';
import * as entrainement from './entrainement.js';
import * as habitudes from './habitudes.js';
import * as personnel from './personnel.js';
import * as staffClubs from './staffClubs.js';
import * as presse from './presse/entretien.js';
import * as formation from './formation.js';
import * as tempsDeJeu from './tempsDeJeu.js';
import * as transit from './transit.js';
import * as prets from './prets.js';
import * as mandats from './mandats.js';
import * as direction from './direction.js';
import * as suites from './suites.js';
import * as annonces from './annonces.js';
import * as courrier from './courrier.js';
import * as nouvelles from './nouvelles.js';
import { ambianceDuMatch, ecartSupporters, presseNeuve } from './presse/relations.js';

export const VERSION_MONDE = 1;
const parId = (a, b) => (a.id < b.id ? -1 : 1),
  parCle = ([a], [b]) => (a < b ? -1 : 1);
const QUALITES = new WeakMap();
const qualites = (j) => {
  if (!QUALITES.has(j.notes)) {
    const m = moyennes(j.notes, j.poste);
    QUALITES.set(j.notes, { defense: m.DEF, vitesse: m.VIT });
  }
  return QUALITES.get(j.notes);
};
/**
 * La réussite d'une saison devant le but : un milieu peut se découvrir buteur, un avant-centre connaître une année sans.
 * Tirée une fois par joueur et par saison, elle ne change ni ses notes ni la force de son équipe.
 */
const FLAIRS = new WeakMap();
const flair = (m, j) => {
  const connu = FLAIRS.get(j);
  if (connu?.annee === m.annee) return connu.v;
  const R = generateur(m.graine, j.id, m.annee, 'flair'),
    large = ['ST', 'SS'].includes(j.poste) ? 0.42 : 0.7,
    v = Math.exp((R() + R() + R() - 1.5) * large);
  FLAIRS.set(j, { annee: m.annee, v });
  return v;
};
const jourSemaine = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
/**
 * Date d'un calendrier sportif `n` ans plus tard : le même jour de semaine, au plus près de la date anniversaire
 * (jamais à plus de trois jours, quel que soit `n`). Les contrats et échéances civiles utilisent `anniversaire`.
 * Une date connue au mois près le reste.
 */
export function deplacerAnnee(d, n) {
  if (!d || !n) return d;
  if (/^\d{4}-\d{2}$/.test(d)) return `${+d.slice(0, 4) + n}${d.slice(4)}`;
  const c = anniversaire(d, n);
  return ajouterJours(c, ((jourSemaine(d) - jourSemaine(c) + 10) % 7) - 3);
}

export class Monde {
  /**
   * `base` : base de données dont les dix championnats sont chargés. `contrats` : Map joueur → contrat de la base.
   * `ancienne` : saison d'une sauvegarde d'avant les coupes ; ses résultats sont gardés, voir `rattraper`.
   * `personne` : fiche du manager remplie à la création, ou null ; voir manager/personne.js.
   * `selections` : contenu de selections.json ; sans lui, aucune équipe nationale n'existe et le reste ne change pas.
   * `profils` : catalogue des entraîneurs. `etat` : ce que donnait `enregistrer()`, ou null pour un monde neuf.
   */
  constructor({
    base,
    contrats,
    profils = [],
    graine,
    date,
    moi = null,
    manager = 'Manager',
    personne = null,
    etat = null,
    ancienne = null,
    selections: international = null,
  }) {
    Object.assign(this, { base, profils: new Map(profils.map((p) => [p.id, p])), graine: etat?.graine ?? graine });
    this.date = etat?.date ?? date;
    this.annee = etat?.annee ?? (+date.slice(5, 7) >= 7 ? +date.slice(0, 4) : +date.slice(0, 4) - 1);
    this.moi = etat ? etat.moi : moi;
    this.manager = etat?.manager ?? manager;
    this.compteur = etat?.compteur ?? 0;
    this.operations = new Set(etat?.operations ?? []);
    for (const k of ['dossiers', 'transferts', 'futurs', 'messages', 'articles', 'journal', 'archives'])
      this[k] = structuredClone(etat?.[k] ?? []);
    this.incidents = [];
    this.epreuves = structuredClone(etat?.epreuves ?? {});
    this.troisieme = structuredClone(etat?.troisieme ?? {});
    this.defi = structuredClone(etat?.defi ?? null);
    /* joueurs observés par nos recruteurs : { id: date du début } ; absent des anciennes sauvegardes */
    this.suivis = structuredClone(etat?.suivis ?? {});
    this.jeunes = structuredClone(etat?.jeunes ?? []);
    this.objectifs = structuredClone(etat?.objectifs ?? null);
    /* programme choisi, travail de la saison et staff : absents des anciennes sauvegardes */
    this.programme = structuredClone(etat?.programme ?? null);
    this.travail = structuredClone(etat?.travail ?? entrainement.travailNeuf());
    this.staff = structuredClone(etat?.staff ?? null);
    /* bonus promis, souvenirs des négociations et discussions de contrat : absents des anciennes sauvegardes */
    this.clauses = structuredClone(etat?.clauses ?? []);
    this.memoires = structuredClone(etat?.memoires ?? {});
    this.pourparlers = structuredClone(etat?.pourparlers ?? {});
    /* éditions du Ballon d'or : une ancienne sauvegarde commence à la prochaine saison achevée */
    this.recompenses = ballonOr.lirePrix(etat?.recompenses);
    /* médias, supporters, déclarations retenues et entretiens : une ancienne sauvegarde part d'une page blanche */
    this.presse = { ...presseNeuve(), ...structuredClone(etat?.presse ?? {}) };
    /* mémoire du monde : trajectoires, rivalités, grands faits */
    this.chronique = chronique.neuve(etat?.chronique);
    /* observations des entraîneurs, matchs reportés et plan à trois saisons : vides dans une ancienne sauvegarde */
    this.memoireTactique = structuredClone(etat?.memoireTactique ?? {});
    this.reports = structuredClone(etat?.reports ?? {});
    this.projet = structuredClone(etat?.projet ?? null);
    /* entraîneurs venus de notre staff */
    this.nomsCoachs = new Map(etat?.nomsCoachs ?? []);
    /* contrat, parcours et candidatures du manager : complétés tout seuls dans une ancienne sauvegarde */
    this.poste = { ...posteNeuf(), ...structuredClone(etat?.poste ?? {}) };
    /* réputation, compétences, argent, emplois et parcours : ouverts une fois dans une ancienne sauvegarde */
    this.carriere = carriere.lireCarriere(etat?.carriere);
    /* centre de formation, mandats du directeur sportif et demandes à la direction : ouverts à la première lecture */
    this.formation = structuredClone(etat?.formation ?? null);
    this.mandats = structuredClone(etat?.mandats ?? []);
    this.demandes = structuredClone(etat?.demandes ?? []);
    /* décisions du marché, regroupées par période, et heure du dernier jour : absents des anciennes sauvegardes */
    this.mercato = structuredClone(etat?.mercato ?? null);
    this.heure = etat?.heure ?? null;
    /* qualité d'accueil des clubs où nos joueurs ont été prêtés */
    this.accueils = structuredClone(etat?.accueils ?? {});
    this.vusRecruteur = structuredClone(etat?.vusRecruteur ?? []);
    /* faits déjà signalés par le directeur sportif : { 'joueur|fait': date } */
    this.courrier = { ...(etat?.courrier ?? {}) };
    this.ancienne = ancienne;
    this.fiches = new Map();
    this.peupler(contrats, etat);
    this.installerClubs(etat);
    /* une carrière d'avant les sélections les découvre aujourd'hui, sans passé inventé */
    this.internationalSauve = international ? null : (etat?.selections ?? null);
    selections.ouvrir(this, international, etat?.selections ?? null);
    if (etat) this.saison = this.creerSaison(etat.saison);
    else ouvrirPhase(this);
    for (const [id, c] of this.clubs) {
      /* une partie relue garde les dernières mesures connues du monde ; une ancienne sauvegarde les refait */
      if (c.mesure) [c.niveau, c.force] = c.mesure;
      else this.mesurer(id);
      delete c.mesure;
    }
    personnel.equipe(this);
    staffClubs.ouvrir(this, etat?.staffMonde);
    if (etat) {
      verifierContrat(this);
      carriere.ouvrir(this, personne, true);
      formation.ouvrir(this);
      return demographie.ouvrir(this, etat.population);
    }
    this.attribuerStatuts();
    climat.ouvrir(this);
    carriere.ouvrir(this, personne, false);
    if (this.moi) prendreClub(this, this.moi);
    fixerObjectifs(this);
    formation.ouvrir(this);
    demographie.ouvrir(this);
  }

  /* ---------- Installation ---------- */
  peupler(contrats, etat) {
    this.depart = new Map();
    this.joueurs = new Map();
    this.debutMonde = etat?.debutMonde ?? this.date;
    /* les notes et salaires de départ d'une carrière ne changent plus : une sauvegarde garde son calage */
    this.calibrage = etat ? (etat.calibrage ?? 2) : VERSION_CALIBRAGE;
    const ancien = this.calibrage < VERSION_CALIBRAGE;
    for (const id of this.base.editions.keys())
      for (const f of this.base.index.duChampionnat(id)) {
        if (!f.profilSportif.postePrincipal || !f.profilSportif.moyenne) continue;
        this.fiches.set(f.id, f);
        const c = contrats.get(f.contratActuelId);
        if (!ancien) this.depart.set(f.id, J.depuisBase(f, c, this.debutMonde));
        else {
          const { fiche, salaire } = this.base.ficheAncienne(f.id, this.calibrage);
          this.depart.set(
            f.id,
            J.depuisBase(fiche, c && { ...c, salaireHebdoEstime: salaire }, this.debutMonde, false),
          );
        }
      }
    /* effectifs fictifs des clubs extérieurs déjà rencontrés */
    this.externes = new Map(Object.entries(etat?.externes ?? {}));
    for (const [club, annee] of this.externes) this.chargerExterne(club, annee);
    for (const [id, j] of this.depart) {
      const r = etat?.joueurs?.[id];
      this.joueurs.set(id, r ? J.lire(id, r, structuredClone(j)) : { ...structuredClone(j), notes: j.notes });
    }
    for (const [id, r] of Object.entries(etat?.joueurs ?? {}))
      if (!this.depart.has(id)) this.joueurs.set(id, J.lire(id, r, null));
    this.retoucher(etat);
    this.reindexer();
  }
  retoucher(etat) {
    this.retouches = RETOUCHES.map((r) => r.id);
    if (!etat) return;
    for (const { id, joueur, plafonds } of RETOUCHES) {
      const j = this.joueurs.get(joueur);
      if (!j || etat.retouches?.includes(id)) continue;
      const notes = [...j.notes];
      for (const [cle, max] of Object.entries(plafonds)) {
        const i = CLES_ATTRIBUTS.indexOf(cle);
        notes[i] = Math.min(notes[i], max);
      }
      j.notes = notes;
    }
  }
  chargerExterne(club, annee) {
    this.externes.set(club, annee);
    for (const x of effectifExterne(club, annee, `${annee}-07-01`)) {
      const { nomUsuel, nom, ageRetraite, ageMaturite, ageDeclin, potentielMin, potentielMax, ...j } = x,
        R = generateur(j.id, annee, 'etat');
      void [ageMaturite, ageDeclin, potentielMin, potentielMax];
      this.depart.set(j.id, {
        ...{
          ...j,
          nom: nomUsuel,
          court: nom,
          retraiteVers: ageRetraite,
          niveau: j.moy,
          proprietaireId: club,
          pret: null,
        },
        ...{ perso: { ambition: 55, attachementClub: 50 } },
        contrat: {
          debut: null,
          fin: `${annee + 1 + Math.floor(R() * 4)}-06-30`,
          salaire: 50_000_000,
          clause: null,
          statut: null,
          prime: 0,
        },
        ...J.etatNeuf(R),
      });
    }
  }
  /** Ajoute au monde les joueurs d'un club extérieur, une seule fois. */
  inviter(club) {
    if (this.externes.has(club) || !EXTERNES.has(club)) return;
    this.chargerExterne(club, this.annee);
    for (const [id, j] of this.depart)
      if (j.clubId === club && !this.joueurs.has(id)) this.joueurs.set(id, { ...structuredClone(j), notes: j.notes });
    this.reindexer();
  }
  installerClubs(etat) {
    this.clubs = new Map();
    this.divisions =
      structuredClone(etat?.divisions) ??
      Object.fromEntries([...this.base.editions].map(([id, e]) => [id, [...e.clubs]]));
    const ajouter = (id) => {
      if (!this.clubs.has(id)) this.ajouterClub(id, etat?.clubs?.[id]);
    };
    for (const l of Object.values(this.divisions)) l.forEach(ajouter);
    for (const l of Object.values(this.troisieme)) l.forEach(ajouter);
    for (const id of this.externes.keys()) ajouter(id);
    for (const id of Object.keys(etat?.clubs ?? {})) ajouter(id);
  }
  /** Rivaux de la base et derbys historiques, sans doublon. */
  rivauxDe(f) {
    this.parNom ??= new Map([...this.base.clubs.values()].map((c) => [c.identite.nomCourt, c.id]));
    const l = rivauxDe(f.identite.nomCourt).map((n) => this.parNom.get(n));
    return [...new Set([...(f.rivalites ?? []), ...l])].filter(Boolean);
  }
  ajouterClub(id, sauve = null) {
    const f = this.base.club(id) ?? ficheClub(id),
      ligue = Object.keys(this.divisions).find((l) => this.divisions[l].includes(id)) ?? null,
      entraineur = f.sportif?.entraineurId ?? `X${id}`;
    const c = {
      ...{ id, nom: f.identite.nomCourt, pays: f.identite.pays, rivaux: this.rivauxDe(f), ligue },
      division: ligue
        ? (this.base.championnats.get(ligue)?.niveau ?? 1)
        : EXTERNES.get(id)?.troisieme || this.base.club(id)
          ? 3
          : 1,
      jeunes: f.sportif?.importanceJeunes ?? 50,
      stade: f.stadeId ?? null,
      niveau: 65,
      force: 65,
      fiche: f,
      ...(sauve ?? {
        coach: creerCoach(entraineur, this.profils.get(entraineur) ?? null, {
          formation: f.sportif?.formation,
          style: f.sportif?.style,
        }),
        culture: null,
        interim: null,
      }),
    };
    /* une formation retirée du jeu laisse sa place à sa voisine */
    for (const k of ['formation', 'variante']) c.coach[k] = formationActuelle(c.coach[k]) ?? '4-2-3-1';
    if (sauve?.fin) verifierFinances(sauve.fin, f.identite.nomCourt);
    c.fin ??= creerFinances(id, f.financesSimulees, this.masse(id), EXTERNES.get(id)?.niveau);
    c.culture ??= { attaque: c.coach.attaque, defense: c.coach.defense, attache: 60 };
    this.clubs.set(id, c);
    this.clubs = new Map([...this.clubs].sort(parCle));
    return c;
  }
  /** Temps de jeu promis au départ : la place que chacun occupe déjà. */
  attribuerStatuts() {
    for (const j of this.joueurs.values())
      if (j.clubId && j.contrat) j.contrat.statut ??= statutPour(this, j, j.clubId);
  }

  /* ---------- Lecture ---------- */
  /** Clubs déjà rencontrés cette saison par le club dirigé. */
  adversaires() {
    return new Set(
      this.saison.matchs
        .filter((x) => x.score && (x.dom === this.moi || x.ext === this.moi))
        .map((x) => (x.dom === this.moi ? x.ext : x.dom)),
    );
  }
  reindexer() {
    this.joueurs = new Map([...this.joueurs].sort(parCle));
    this.listePrets = null;
    this.desordre = false;
    this.parClub = new Map();
    this.parJeunes = new Map();
    this.postes = new Map();
    for (const j of this.joueurs.values()) {
      if (j.retraite) continue;
      if (j.clubId) {
        const l = j.equipe === 'jeunes' ? this.parJeunes : this.parClub;
        if (!l.has(j.clubId)) l.set(j.clubId, []);
        l.get(j.clubId).push(j);
      }
      if (!this.postes.has(j.poste)) this.postes.set(j.poste, []);
      this.postes.get(j.poste).push(j);
    }
    /* un ordre fixe : une carrière rechargée prend exactement les mêmes décisions */
    for (const l of [...this.parClub.values(), ...this.parJeunes.values(), ...this.postes.values()]) l.sort(parId);
  }
  /** Groupe professionnel d'un club. Les jeunes du centre et les écartés sont dans `jeunesDe`. */
  effectif(id) {
    return this.parClub.get(id) ?? [];
  }
  jeunesDe(id) {
    return this.parJeunes.get(id) ?? [];
  }
  parPoste(p) {
    return this.postes.get(p) ?? [];
  }
  /** Masse salariale annuelle, prêts partagés compris. */
  masse(id) {
    let s = 0;
    for (const j of this.jeunesDe(id)) s += j.contrat?.salaire ?? 0;
    for (const j of this.effectif(id)) s += (j.contrat?.salaire ?? 0) * (j.pret ? 1 - (j.pret.part ?? 50) / 100 : 1);
    for (const j of this.pretes?.(id) ?? []) s += (j.contrat?.salaire ?? 0) * ((j.pret.part ?? 50) / 100);
    return Math.round(s);
  }
  pretes(id) {
    this.listePrets ??= [...this.joueurs.values()].filter((j) => j.pret);
    return this.listePrets.filter((j) => j.proprietaireId === id && j.clubId !== id);
  }
  edition(ligue) {
    return this.base.editions.get(ligue) ?? null;
  }
  paysDuClub(id) {
    return this.clubs.get(id)?.pays ?? null;
  }
  marcheDe(club) {
    const c = this.clubs.get(club),
      e = this.edition(c?.ligue ?? [...this.base.championnats.values()].find((l) => l.pays === c?.pays)?.id);
    /* un club extérieur suit la période la plus courante */
    return e?.transferts ?? { ete: ['2026-07-01', '2026-09-01'], hiver: ['2027-01-01', '2027-02-01'] };
  }
  inscription(club) {
    return this.edition(this.clubs.get(club)?.ligue)?.inscription ?? null;
  }
  horizon(club) {
    /* même réponse pour tous les clubs d'un championnat, un jour donné */
    const k = this.clubs.get(club)?.ligue ?? club;
    if (this.horizons?.date !== this.date) this.horizons = { date: this.date, l: new Map() };
    if (!this.horizons.l.has(k)) this.horizons.l.set(k, horizon(this.date, this.marcheDe(club)));
    return this.horizons.l.get(k);
  }
  europeDe(club) {
    for (const id of ['UCL', 'UEL', 'UECL']) if (this.epreuves[id]?.clubs.includes(club)) return id;
    return null;
  }
  finSaison() {
    return `${this.annee + 1}-06-30`;
  }
  competitionsDe(club) {
    const c = this.clubs.get(club);
    return [
      ...(c?.ligue ? [c.ligue] : []),
      ...Object.values(this.epreuves)
        .filter((e) => e.clubs.includes(club))
        .map((e) => e.id),
    ];
  }
  resteAlignable(club, sans) {
    const l = this.effectif(club).filter((j) => j.id !== sans && J.disponible(j));
    return l.filter((j) => j.poste !== 'GK').length >= 13 && l.some((j) => j.poste === 'GK');
  }
  /** Note du onze et force, recalculées après tout mouvement. */
  mesurer(id) {
    const c = this.clubs.get(id),
      l = this.effectif(id);
    /* un effectif sans gardien garde sa dernière mesure : un jeune sera appelé au prochain match */
    if (l.filter((j) => j.poste !== 'GK').length < 10 || !l.some((j) => j.poste === 'GK')) return;
    const f = forceClub(l, c.coach.formation, c.coach.maitrise);
    c.niveau = Math.round(f.moyOnze * 10) / 10;
    c.force = Math.round(f.force * 100) / 100;
  }

  /* ---------- La saison ---------- */
  creerSaison(etat = null) {
    const n = this.annee - 2026,
      competitions = Object.entries(this.divisions).map(([id, clubs]) => {
        const e = this.edition(id),
          championnat = this.base.championnats.get(id);
        return {
          ...{ id, clubs, debut: deplacerAnnee(e.dateDebut, n), fin: deplacerAnnee(e.dateFin, n) },
          journees: e.nombreJournees,
          repos: TREVES_HIVER[`${championnat.pays}-${championnat.niveau}`] ?? null,
        };
      });
    const s = new Saison({
      ...{ competitions, etat, debut: `${this.annee}-07-01` },
      graine: n ? (this.graine ^ (this.annee * 2654435761)) >>> 0 : this.graine,
      stadeDe: (id) => this.clubs.get(id)?.stade ?? null,
      prisesDe: (id) => {
        const l = this.base.championnats.get(id);
        return semainesPrises(this.annee, l.pays, l.niveau);
      },
    });
    /* la dernière journée d'un championnat se joue en même temps partout */
    for (const c of competitions)
      for (const m of s.championnats.get(c.id).matchs) if (m.journee === c.journees) m.fixe = true;
    return s;
  }
  /** Vrai pour une rencontre de sélections : mêmes appels, autres règles. */
  international(m) {
    return Boolean(this.sel?.saison.parId.has(m.id));
  }
  matchDe(id) {
    return this.saison.parId.get(id) ?? this.sel?.saison.parId.get(id);
  }
  regleDe(m) {
    if (this.international(m)) return selections.editions.regleDe(this, m);
    return regleDe(this.epreuves[m.comp], m, (id) => this.matchDe(id));
  }
  /** Fait avancer toutes les épreuves qui le peuvent, puis vérifie les repos. */
  tirages() {
    const neuves = [];
    for (const e of Object.values(this.epreuves)) {
      const fini = e.vainqueur,
        l = etapeEpreuve(e, {
          ...{ graine: this.graine, saison: this.saison },
          paysDe: (id) => this.paysDuClub(id),
        });
      if (l) neuves.push(...this.saison.ajouter(l));
      if (l) europe.tourTire(this, e, l);
      if (!fini && e.vainqueur) {
        vie.sacre(this, e);
        nouvelles.sacre(this, e);
        europe.titre(this, e);
        if (e.type !== 'barrage') for (const c of clauses.titre(this, e.vainqueur)) vie.clausePayee(this, c);
      }
    }
    if (neuves.length) this.espacer();
    return neuves;
  }
  espacer() {
    this.serres = espacer(this.saison.matchs, {
      depuis: this.date,
      priorite: (m) => (m.comp[0] === 'L' ? 0 : m.comp[0] === 'U' ? 2 : 1),
      stadeDe: (id) => this.clubs.get(id)?.stade ?? null,
      deplacer: (m, date, heure) => this.saison.deplacer(m, date, heure),
    });
  }

  annoncerReport(x) {
    const r = this.reports[x.id];
    chronique.noter(this, {
      ...{
        cle: `report-${x.id}-${this.annee}`,
        genre: 'report',
        clubs: [x.dom, x.ext],
        motif: r.motif,
        poids: 1,
        nonResolu: Boolean(r.nonResolu),
      },
    });
    if (x.dom === this.moi || x.ext === this.moi)
      vie.poster(this, {
        ...{ type: 'club', de: 'Organisation des compétitions', lien: 'calendrier' },
        cle: `report-${x.id}-${this.annee}`,
        objet: r.nonResolu ? 'Report non résolu' : 'Match reporté',
        corps: [
          r.nonResolu
            ? `Aucun autre créneau : [[c:${x.dom}]] – [[c:${x.ext}]] reste fixé au ${r.date} (${r.motif}).`
            : `[[c:${x.dom}]] – [[c:${x.ext}]] est reporté au ${r.date} (${r.motif}).`,
        ],
      });
  }

  /* ---------- Un match ---------- */
  plan(club, m, forces) {
    const c = this.clubs.get(club),
      /* un appelé en sélection est loin : même en dernier recours, il ne joue pas */
      tous = this.effectif(club).filter((j) => !j.appel),
      vue = (j) => ({
        ...{ id: j.id, poste: j.poste, secondaires: j.secondaires, notes: j.notes, moy: j.moy },
        ...{
          cond: j.cond,
          forme: j.forme,
          age: J.ageDe(j, this.date),
          charge: Math.min(100, J.charge(j, this.date, 14) / 4.2),
        },
        ...qualites(j),
        flair: flair(this, j),
        limite: j.reprise?.limite ?? null,
        priorite: { icone: 1.6, pilier: 1, titulaire: 0.5, espoir: 0.3 }[j.contrat?.statut] ?? 0,
      });
    for (let k = 0; tous.length < 14 && k < 14; k++)
      tous.push(appelerJeune(this, c, ['CB', 'CM', 'ST', 'RB', 'LB'][k % 5], generateur(this.graine, m.id, club, k)));
    let l = tous.filter((j) => J.disponible(j, m.comp));
    if (!l.some((j) => j.poste === 'GK')) {
      /* plus aucun gardien disponible : un jeune du centre est appelé */
      const jeune = appelerJeune(this, c, 'GK', generateur(this.graine, m.id, club, 'gardien'));
      l.push(jeune);
      /* il reste du groupe même si l'effectif doit être repris en entier juste après */
      tous.push(jeune);
      this.incidents.push({ date: this.date, clubId: club, type: 'gardien appelé du centre' });
    }
    if (l.length < 14 || l.filter((j) => j.poste !== 'GK').length < 10) {
      /* recours ultime : les blessés légers reprennent, et l'incident est noté */
      this.incidents.push({ date: this.date, clubId: club, type: 'effectif réduit', disponibles: l.length });
      l = tous.filter((j) => !(j.suspensions[m.comp] > 0));
      if (!l.some((j) => j.poste === 'GK') || l.length < 14) l = tous;
    }
    const e = this.epreuves[m.comp],
      importance = !e ? 0.6 : m.neutre ? 1 : e.type === 'europe' ? 0.85 : (m.journee ?? 1) < 3 ? 0.25 : 0.7;
    const adverse = m.dom === club ? m.ext : m.dom,
      prevu = preparer(c.coach, l.map(vue), { importance, cle: [this.graine, m.id], forces });
    return {
      ...(club === this.moi ? prevu : analyste.ajuster(prevu, analyste.contrePlan(this, c.coach, adverse))),
      coach: c.coach,
      doute: climat.poids(c),
    };
  }
  /** Les deux plans d'une rencontre ; le même objet sert au calcul rapide et au direct. */
  plans(m) {
    if (this.international(m)) return selections.plans(this, m);
    const f = [m.dom, m.ext].map((id) => this.clubs.get(id).force);
    return [this.plan(m.dom, m, { nous: f[0], eux: f[1] }), this.plan(m.ext, m, { nous: f[1], eux: f[0] })];
  }
  simuler(m) {
    if (this.international(m)) return selections.simuler(this, m);
    const [a, b] = this.plans(m),
      r = this.saison.simuler(m, (id) => (id === m.dom ? a : b), this.regleDe(m) ?? {});
    this.apresMatch(
      m,
      r.feuilles.map((l) =>
        l.map((x) => ({
          ...{ id: x.j.id, debut: x.debut, minutes: x.fin - x.debut, note: x.note, jaunes: x.jaunes, rouge: x.rouge },
          ...{ buts: x.buts, passes: x.passesD },
        })),
      ),
    );
    return r;
  }
  /** Résultat d'un match dirigé par l'humain : mêmes conséquences que les autres. */
  noter(m, cr) {
    if (this.international(m)) return selections.noterMatch(this, m, cr);
    const regle = m.score ? null : this.regleDe(m);
    if (regle?.tab && !cr.tab) {
      const [a, b] = regle.cumul ?? [0, 0];
      if (cr.score[0] + a === cr.score[1] + b) throw new Error('Cette rencontre doit désigner un vainqueur.');
    }
    if (!this.saison.noter(m.id, cr)) return false;
    this.apresMatch(
      m,
      cr.equipes.map((e) =>
        e.joueurs.map((x) => ({
          ...{
            id: x.id,
            debut: x.debut,
            minutes: (x.fin ?? 90) - x.debut,
            note: x.note,
            jaunes: x.jaunes,
            rouge: x.rouge,
          },
          ...{ buts: x.buts ?? 0, passes: x.passesD ?? 0 },
        })),
      ),
    );
    return true;
  }
  /** Fatigue, cartons, suspensions et blessures. */
  apresMatch(m, feuilles) {
    const R = generateur(this.graine, m.id, 'suites');
    climat.apresMatch(this, m);
    chronique.apresMatch(this, m);
    analyste.observer(this, m);
    europe.apresMatch(this, m);
    [m.dom, m.ext].forEach((club, camp) => {
      const joue = new Map(feuilles[camp].map((x) => [x.id, x]));
      if (club === this.moi) tempsDeJeu.apresMatch(this, m, joue);
      prets.apresMatch(this, club, m, joue);
      for (const j of this.effectif(club)) {
        j.matchsEquipe++;
        if (j.suspensions[m.comp] > 0 && !joue.has(j.id) && !--j.suspensions[m.comp]) delete j.suspensions[m.comp];
      }
      for (const x of feuilles[camp]) {
        const j = this.joueurs.get(x.id);
        if (!j) continue;
        J.apresMatch(j, m.date, x.minutes, x.note);
        /* les prêts signés avant cette règle comptent toute entrée en jeu */
        if (j.pret && x.minutes >= (j.pret.seuil ?? 1)) j.pret.joues = (j.pret.joues ?? 0) + 1;
        if (!j.comps.includes(m.comp)) j.comps.push(m.comp);
        if (x.jaunes && !x.rouge) this.avertir(j, m.comp);
        if (x.rouge)
          j.suspensions[m.comp] = (j.suspensions[m.comp] ?? 0) + 1 + (R() < 0.35 ? 1 : 0) + (R() < 0.12 ? 1 : 0);
        if (!j.blessure && R() < J.risque(j, m.date, x.minutes) * (1 - personnel.effet(this, 'physique', club))) {
          const b = J.blesser(j, m.date, R, entrainement.soins(this, club));
          if (club === this.moi) vie.blessure(this, j, b);
        }
      }
      for (const c of clauses.apresMatch(this, club, feuilles[camp])) vie.clausePayee(this, c);
      if (club === this.moi)
        this.clubs.get(club).coach.maitrise = Math.min(
          95,
          this.clubs.get(club).coach.maitrise + 0.5 * (1 + personnel.effet(this, 'analyste') * 2),
        );
    });
    if (m.dom === this.moi && m.comp === this.clubs.get(this.moi).ligue && !m.neutre)
      recetteDuMatch(
        this.clubs.get(this.moi).fin,
        /* un public conquis remplit un peu mieux le stade, un public fâché un peu moins */
        (this.edition(m.comp).nombreJournees ?? 38) / 2 / (1 + ecartSupporters(this) / 900),
      );
    if ([m.dom, m.ext].includes(this.moi)) {
      vie.apresMatch(this, m);
      vie.serieRare(this);
      ambianceDuMatch(this, m);
      presse.apresMatch(this, m);
      if (this.carriere) carriere.parcours.apresMatch(this, m, feuilles[m.dom === this.moi ? 0 : 1]);
    }
  }
  avertir(j, comp) {
    const n = (j.jaunes[comp] = (j.jaunes[comp] ?? 0) + 1),
      e = this.edition(comp),
      joues = j.matchsEquipe;
    let duree = 0;
    if (e)
      for (const s of e.discipline?.seuils ?? []) {
        const touche = s.repete ? n % (s.tousLes ?? s.cartons) === 0 && n >= s.cartons : n === s.cartons;
        if (touche && (!s.avantMatch || joues < s.avantMatch)) duree = Math.max(duree, s.matchs);
      }
    /* Europe : un match au troisième carton ; coupes nationales : au deuxième */ else if (
      n % (comp[0] === 'U' ? 3 : 2) ===
      0
    )
      duree = 1;
    if (duree) j.suspensions[comp] = (j.suspensions[comp] ?? 0) + duree;
  }

  /* ---------- Le temps ---------- */
  get matchDuJour() {
    const nation = selections.notreMatch(this);
    if (nation) return nation;
    if (!this.moi) return null;
    return (
      (this.saison.parDate.get(this.date) ?? []).find((m) => !m.score && (m.dom === this.moi || m.ext === this.moi)) ??
      null
    );
  }
  /** Joue la journée, puis passe au lendemain. Un match de l'humain non joué bloque : il ne disparaît jamais. */
  jour() {
    if (this.matchDuJour) throw new Error('Un match vous attend aujourd’hui.');
    const joues = this.saison.aJouer(this.date);
    for (const m of joues) this.simuler(m);
    const internationaux = this.sel ? selections.jouer(this) : [];
    /* notre propre match est déjà joué et n'est pas dans `joues` : une finale seule ce jour-là doit donner un vainqueur */
    const duJour = this.saison.parDate.get(this.date) ?? [];
    if (duJour.length || !this.saison.autres.length) this.tirages();
    ouvrirPhase(this);
    this.date = ajouterJours(this.date, 1);
    if (this.desordre) this.reindexer();
    for (const j of this.joueurs.values()) J.repos(j, this.date);
    entrainement.jour(this);
    habitudes.jour(this);
    this.administrer();
    nouvelles.apresJournee(this, duJour);
    return [...joues, ...internationaux];
  }
  administrer() {
    this.finirPrets();
    this.finirContrats();
    this.arrivees();
    const installes = transit.jour(this);
    for (const c of this.clubs.values()) echeancesDuJour(c.fin, this.date);
    if (this.date.endsWith('-01')) {
      const mois = ajouterJours(this.date, -1).slice(0, 7);
      for (const c of this.clubs.values())
        if (c.ligue)
          try {
            this.cloturer(c, mois);
          } catch (e) {
            /* l'erreur d'un club ne prive pas les autres de leur clôture */
            this.incidents.push({ date: this.date, type: 'clôture refusée', clubId: c.id, raisons: [e.message] });
          }
      this.prolonger();
      valeurs.reviser(this);
      for (const c of this.clubs.values()) if (c.ligue) this.mesurer(c.id);
    }
    mercato.jour(this);
    reglement.jour(this);
    europe.jour(this);
    negociations.jour(this);
    mandats.jour(this);
    contrats.jour(this);
    direction.jour(this);
    if (new Date(`${this.date}T00:00:00Z`).getUTCDay() === 1) tempsDeJeu.semaine(this);
    banc(this);
    medical.jour(this);
    const deplaces = reports.jour(this);
    for (const x of deplaces) this.annoncerReport(x);
    /* un nouveau club a droit à son propre plan ; l'ancien reste dans l'histoire */
    if (this.date.endsWith('-07-10')) projet.proposer(this);
    else if (this.moi && this.projet && this.projet.clubId !== this.moi) projet.proposer(this, 'Nouveau club');
    carriere.jour(this);
    formation.jour(this);
    suites.jour(this);
    selections.jour(this);
    terminerCarrieres(this);
    ballonOr.jour(this);
    vie.jour(this);
    annonces.jour(this);
    courrier.jour(this);
    presse.presenter(this, installes);
    presse.jour(this);
  }
  /** Clôture du mois. Le club dirigé garde le détail, avec son staff et sa billetterie match par match. */
  cloturer(c, mois) {
    if (c.id !== this.moi) return cloturerMois(c.fin, mois, this.masse(c.id));
    personnel.debutDeMois(this);
    return cloturerMois(c.fin, mois, this.masse(c.id), {
      staff: personnel.cout(this),
      reference: personnel.equipe(this).reference,
      economie: personnel.effet(this, 'finances') * 0.05,
    });
  }
  /** Reprend une carrière d'avant les coupes : les résultats connus restent, le reste du monde rejoint la date. */
  rattraper(date) {
    while (this.date < date) {
      if (this.matchDuJour) this.simuler(this.matchDuJour);
      this.jour();
    }
    this.ancienne = null;
  }
  finirPrets() {
    for (const j of this.pretsEnCours()) {
      if (j.pret.fin >= this.date) continue;
      const { option, obligation } = j.pret,
        chez = j.clubId;
      prets.bilan(this, j, chez);
      /* une obligation conditionnelle ne vaut que si le joueur a assez joué */
      if (obligation && option && (j.pret.joues ?? 0) >= (j.pret.condition ?? 0)) {
        const p = j.proprietaireId;
        this.rendre(j);
        const refus = this.appliquer({
          ...{ id: `op-${this.date}-${chez}-${j.id}-obligation`, type: 'achat', joueurId: j.id, de: p, vers: chez },
          ...{ montant: option, salaire: j.contrat?.salaire ?? 0, duree: 3, fin: true, horsPeriode: true },
        });
        if (!refus.length) continue;
        this.incidents.push({ date: this.date, type: 'obligation refusée', joueurId: j.id, raisons: refus });
      } else this.rendre(j);
    }
  }
  pretsEnCours() {
    this.listePrets ??= [...this.joueurs.values()].filter((j) => j.pret);
    return this.listePrets.filter((j) => j.pret);
  }
  rendre(j) {
    const de = j.clubId,
      chez = j.proprietaireId;
    /* un propriétaire hors des dix championnats existe dans la base : il rejoint le monde sans y jouer */
    if (chez && !this.clubs.has(chez) && (this.base.club(chez) || EXTERNES.has(chez))) this.ajouterClub(chez);
    if (!this.clubs.has(chez)) return this.liberer(j);
    this.deplacer(j, chez);
    j.pret = null;
    this.listePrets = null;
    this.consigner({ joueurId: j.id, de, vers: j.clubId, type: 'Retour de prêt', montant: 0 });
  }
  finirContrats() {
    if (!/-(06-30|07-01|01-01|12-31)$/.test(this.date) && !this.date.endsWith('-01')) return;
    for (const j of this.joueurs.values()) {
      if (!j.clubId || !j.contrat || j.contrat.fin >= this.date || j.retraite) continue;
      const de = j.clubId;
      /* un mineur reste au centre ; à 18 ans, chez nous, un contrat non renouvelé s'arrête vraiment */
      const libre = j.clubId === this.moi && J.ageDe(j, this.date) >= 18;
      if (j.equipe === 'jeunes' && !j.sanction && !libre) {
        j.contrat.fin = `${this.annee + 3}-06-30`;
        continue;
      }
      if (this.futurs.some((f) => f.joueurId === j.id)) continue;
      /* un club extérieur garde son effectif fictif */
      if (j.fictif) {
        j.contrat.fin = `${this.annee + 3}-06-30`;
        continue;
      }
      if (de === this.moi) {
        vie.depart(this, j);
        /* une proposition refusée ouvre droit à l'indemnité de formation */
        reglement.retenirSortie(this, j, de, this.pourparlers[j.id]);
      }
      this.liberer(j);
      this.consigner({ joueurId: j.id, de, vers: null, type: 'Fin de contrat', montant: 0 });
    }
  }
  liberer(j) {
    const de = j.clubId;
    this.deplacer(j, null);
    j.sansClub = this.date;
    Object.assign(j, { contrat: null, pret: null, proprietaireId: null, liste: false, prixListe: null });
    return de;
  }
  /** Prolongations décidées par les clubs du jeu, au début de chaque mois. */
  prolonger() {
    for (const j of this.joueurs.values()) {
      if (!j.clubId || j.clubId === this.moi || j.pret || !j.contrat || j.fictif) continue;
      const reste = joursEntre(this.date, j.contrat.fin);
      if (reste > 330 || reste < 0) continue;
      const R = generateur(this.graine, j.id, this.date, 'prolongation'),
        s = statutPour(this, j, j.clubId),
        envie =
          { icone: 0.3, pilier: 0.28, titulaire: 0.26, rotation: 0.2, joker: 0.12, espoir: 0.25, pari: 0.1 }[s] ?? 0.05;
      if (R() > envie || J.ageDe(j, this.date) > (j.retraiteVers ?? 36)) continue;
      const c = this.clubs.get(j.clubId),
        salaire = Math.round(
          Math.max(j.contrat.salaire * 0.9, Math.min(J.salaireDe(j, this.date, c.ligue), j.contrat.salaire * 1.4)),
        );
      this.appliquer({
        ...{
          id: `op-${this.date}-${j.id}-prolongation`,
          type: 'prolongation',
          joueurId: j.id,
          de: j.clubId,
          vers: j.clubId,
        },
        ...{ montant: 0, salaire, statut: s, duree: J.ageDe(j, this.date) > 31 ? 1 : 2 + Math.floor(R() * 3) },
      });
    }
  }

  /* ---------- Opérations ---------- */
  deplacer(j, vers) {
    if (vers !== j.clubId) Object.assign(j, { transit: null, sanction: null, intransferable: false, suivi: null });
    this.placer(j, vers, j.clubId ? null : (j.equipe ?? null));
  }
  /** Change un joueur d'équipe dans son club : `jeunes`, ou null pour le groupe professionnel. */
  affecter(j, equipe) {
    this.placer(j, j.clubId, equipe);
    this.mesurer(j.clubId);
  }
  placer(j, vers, equipe) {
    const l = (j.equipe === 'jeunes' ? this.parJeunes : this.parClub).get(j.clubId),
      i = l?.indexOf(j) ?? -1;
    if (i >= 0) l.splice(i, 1);
    Object.assign(j, { clubId: vers, equipe });
    if (vers) {
      const listes = equipe === 'jeunes' ? this.parJeunes : this.parClub;
      if (!listes.has(vers)) listes.set(vers, []);
      const pris = new Set(listes.get(vers).map((x) => x.numero));
      let n = j.numero;
      if (!n || pris.has(n)) for (n = j.poste === 'GK' ? 1 : 2; pris.has(n);) n++;
      j.numero = n;
      listes.get(vers).push(j);
      listes.get(vers).sort(parId);
    }
    this.mouvements = (this.mouvements ?? 0) + 1;
  }
  consigner(t) {
    this.transferts.push({ id: `T${++this.compteur}`, date: this.date, annee: this.annee, ...t });
  }
  /** Contrôle puis applique une opération en une fois. Rend les raisons du refus, ou une liste vide. */
  appliquer(op) {
    if (op.type === 'soin') return medical.soigner(this, op);
    /* `signe` : contrat déjà signé, le salaire a été contrôlé ce jour-là */
    const refus = controler(op, this).filter(
      (r) => !(op.horsPeriode && ['ferme', 'periode'].includes(r)) && !(op.signe && r === 'salaire'),
    );
    if (refus.length) {
      if (op.vers === this.moi || op.de === this.moi)
        this.journal.push({ date: this.date, op: op.id, etat: 'refuse', refus });
      return refus;
    }
    const j = this.joueurs.get(op.joueurId),
      de = j.clubId,
      a = this.clubs.get(op.vers),
      v = de ? this.clubs.get(de) : null,
      an = +this.date.slice(0, 4) + (this.date.slice(5) >= '02-02' ? 1 : 0);
    this.operations.add(op.id);
    if (op.reserve) liberer(a.fin, op.reserve);
    if (op.type === 'prolongation') {
      Object.assign(j.contrat, { salaire: op.salaire, fin: `${an + op.duree - 1}-06-30`, debut: this.date });
      Object.assign(j.contrat, { prime: op.prime ?? j.contrat.prime ?? 0, statut: op.statut ?? j.contrat.statut });
      if (op.primes) j.contrat.primes = op.primes;
      if (op.clause !== undefined) j.contrat.clause = op.clause;
      this.signer(a, op);
      return [];
    }
    if (de)
      for (const c of clauses.departDuJoueur(this, j.id, de, op.type === 'pret' ? -1 : (op.montant ?? 0)))
        vie.clausePayee(this, c);
    /* rôle perdu par le vendeur, lu avant le départ */
    const role = j.contrat?.statut ?? null;
    if (op.montant) payer(a.fin, v?.fin, op.montant, this.date, op.versements ?? 1, op.tranches ?? null);
    this.deplacer(j, op.vers);
    j.sansClub = null;
    j.apprend = null;
    Object.assign(j, { liste: false, prixListe: null, releve: null });
    j.recrute = this.date;
    j.minutes = 0;
    j.matchsEquipe = 0;
    if (op.type === 'pret') {
      j.pret = {
        ...{ fin: op.finPret ?? this.finSaison(), part: prets.partProprietaire(op.part) },
        ...{ option: op.option ?? null, obligation: Boolean(op.obligation), rappel: Boolean(op.rappel) },
        ...(op.condition ? { condition: op.condition, joues: 0, seuil: 45 } : {}),
      };
      if (j.contrat) j.contrat.statut = op.statut ?? j.contrat.statut;
      this.listePrets = null;
    } else {
      j.proprietaireId = op.vers;
      j.contrat = {
        ...{ debut: this.date, fin: `${an + (op.duree ?? 3) - 1}-06-30`, salaire: op.salaire, prime: op.prime ?? 0 },
        ...{ clause: op.clause ?? null, statut: op.statut ?? statutPour(this, j, op.vers) },
        ...(op.primes && Object.keys(op.primes).length ? { primes: op.primes } : {}),
      };
      this.signer(a, op);
      clauses.inscrire(this, op, de);
    }
    /* un joueur acheté au terme de son prêt est déjà sur place */
    if (!op.fin) transit.partir(this, j, de);
    this.consigner({
      ...{ joueurId: j.id, de, vers: op.vers, montant: op.montant ?? 0 },
      type: op.type === 'pret' ? 'Prêt' : de ? 'Transfert' : 'Libre',
      ...(op.suite ? { suite: op.suite } : {}),
      ...(de && op.type !== 'pret' ? { role: J.statut(role).part } : {}),
    });
    if (!de) reglement.indemniteFormation(this, j, op);
    j.sortie = null;
    if (de && op.type !== 'pret') mercato.depart(this, j, de, role);
    this.mesurer(op.vers);
    if (de) this.mesurer(de);
    vie.transfert(this, j, de, op);
    return [];
  }
  /** Prime de signature : prise sur le budget de transfert et payée tout de suite. */
  signer(club, op) {
    const v = op.primes?.signature;
    if (!v) return;
    club.fin.budget -= v;
    club.fin.depense += v;
    mouvement(club.fin, -v, 'Primes des joueurs');
  }
  /** Accord signé hors période : l'arrivée attend l'ouverture, et l'argent reste réservé. */
  differer(op, date) {
    if (this.futurs.some((f) => f.joueurId === op.joueurId)) return ['periode'];
    if (op.contrepartie) {
      const bloque = controler(op.contrepartie, this).filter((r) => !['ferme', 'periode'].includes(r));
      if (bloque.length) return bloque;
    }
    if (this.masseLe(op.vers, date) + (op.salaire ?? 0) > plafondAutorise(this, op.vers)) return ['salaire'];
    const reserve = (op.montant ?? 0) + (op.primes?.signature ?? 0);
    if (reserve && !reserver(this.clubs.get(op.vers).fin, reserve)) return ['budget'];
    this.futurs.push({ ...op, reserve, arrivee: date });
    return [];
  }
  /** Masse salariale prévue à une date : contrats encore valables et arrivées déjà signées. */
  masseLe(club, date) {
    return (
      this.effectif(club).reduce(
        (s, j) => (j.contrat?.fin < date ? s - (j.contrat.salaire ?? 0) : s),
        this.masse(club),
      ) + this.futurs.reduce((s, f) => (f.vers === club ? s + (f.salaire ?? 0) : s), 0)
    );
  }
  arrivees() {
    for (const f of this.futurs.filter((x) => x.arrivee <= this.date)) {
      const j = this.joueurs.get(f.joueurId);
      if (!peutEnregistrer(this.date, this.marcheDe(f.vers), !j.clubId || f.libre)) continue;
      const { arrivee, libre, contrepartie, ...op } = f;
      void arrivee;
      if (libre && j.clubId) this.liberer(j);
      /* retiré avant le contrôle : la contrepartie promise ne doit pas se bloquer elle-même */
      this.futurs.splice(this.futurs.indexOf(f), 1);
      const retour = contrepartie && { ...contrepartie, signe: true },
        bloque = retour ? controler(retour, this).filter((r) => r !== 'salaire') : [],
        refus = bloque.length ? bloque : this.appliquer({ ...op, de: j.clubId, signe: true });
      if (retour && !refus.length) this.appliquer(retour);
      if (refus.length) {
        liberer(this.clubs.get(f.vers).fin, f.reserve);
        this.incidents.push({ date: this.date, type: 'arrivée annulée', joueurId: f.joueurId, raisons: refus });
        if (f.vers === this.moi) vie.annulation(this, j, refus);
      }
    }
  }
  recevoirOffre(j, club, montant) {
    return negociations.recevoir(this, j, club, montant);
  }

  /* ---------- Sauvegarde ---------- */
  enregistrer() {
    const clubs = {};
    for (const [id, c] of this.clubs)
      clubs[id] = {
        ...{ coach: c.coach, culture: c.culture, interim: c.interim, fin: c.fin, bilan: c.bilan ?? null },
        /* absents tant que rien ne s'est passé, et dans les anciennes sauvegardes */
        mesure: [c.niveau, c.force],
        ...(c.siege ? { siege: c.siege } : {}),
        ...(c.niveauDepart ? { niveauDepart: c.niveauDepart } : {}),
        ...(c.bancs ? { bancs: c.bancs } : {}),
        ...(c.elan ? { elan: c.elan } : {}),
        ...(c.doute === undefined ? {} : { doute: c.doute }),
        ...(c.contratCoach ? { contratCoach: c.contratCoach } : {}),
        ...(c.aRemplacer?.length ? { aRemplacer: c.aRemplacer } : {}),
        ...(c.surveillance ? { surveillance: c.surveillance } : {}),
      };
    const joueurs = {};
    for (const [id, j] of this.joueurs) {
      const r = J.ecrire(j, this.depart.get(id));
      if (Object.keys(r).length) joueurs[id] = r;
    }
    return structuredClone({
      ...{ version: VERSION_MONDE, graine: this.graine, date: this.date, annee: this.annee, moi: this.moi },
      ...{
        manager: this.manager,
        compteur: this.compteur,
        debutMonde: this.debutMonde,
        calibrage: this.calibrage,
        retouches: this.retouches,
        operations: [...this.operations],
      },
      ...{ dossiers: this.dossiers, transferts: this.transferts, futurs: this.futurs, messages: this.messages },
      ...{ articles: this.articles, journal: this.journal, archives: this.archives, epreuves: this.epreuves },
      ...{
        troisieme: this.troisieme,
        defi: this.defi,
        suivis: this.suivis,
        objectifs: this.objectifs,
        jeunes: this.jeunes,
        programme: this.programme,
        travail: this.travail,
        staff: this.staff,
        staffMonde: this.staffMonde,
        clauses: this.clauses,
        memoires: this.memoires,
        pourparlers: this.pourparlers,
        recompenses: this.recompenses,
        presse: this.presse,
        chronique: this.chronique,
        memoireTactique: this.memoireTactique,
        reports: this.reports,
        projet: this.projet,
        nomsCoachs: [...this.nomsCoachs],
        poste: this.poste,
        carriere: this.carriere,
        formation: this.formation,
        mandats: this.mandats,
        demandes: this.demandes,
        accueils: this.accueils,
        mercato: this.mercato,
        heure: this.heure,
        vusRecruteur: this.vusRecruteur,
        courrier: this.courrier,
        population: this.population,
        divisions: this.divisions,
        clubs,
        joueurs,
      },
      ...{ externes: Object.fromEntries(this.externes), saison: this.saison.enregistrer() },
      /* des sélections non chargées ne se perdent jamais */
      ...(this.sel || this.internationalSauve
        ? { selections: selections.enregistrer(this) ?? this.internationalSauve }
        : {}),
    });
  }
}
