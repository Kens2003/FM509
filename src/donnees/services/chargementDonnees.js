/**
 * Accès à la base de référence, en lecture seule et au fur et à mesure des besoins.
 * `lire(chemin)` est fourni par l'appelant (fichiers sous Node, requêtes locales dans le navigateur) : ce module
 * fonctionne donc partout. Toutes les fiches rendues sont figées.
 */
import {
  CLES_ATTRIBUTS,
  CLES_ENTRAINEUR,
  CLES_PERSONNALITE,
  deplier,
  deplierListe,
} from '../configuration/attributs.js';
import { maitrises } from '../configuration/postes.js';
import { POSTE_PRINCIPAL_REFERENCE, postesJouables } from '../configuration/postesProches.js';
import { SCHEMAS } from '../schemas/index.js';
import { completer } from '../schemas/commun.js';
import { calibrer, calibrerProfil, moyenne } from './calculMoyenne.js';
import { niveauAuPoste, niveauxParPoste } from './calculNiveau.js';
import { calculerAge } from './calculAge.js';
import { dureeRestante, estimerValeur } from './calculValeur.js';
import {
  MOY_VOULUE,
  MOY_VOULUE_V2,
  NOMS_USAGE,
  PLAFOND_FINITION,
  VERSION_CALIBRAGE,
} from '../configuration/calibrage.js';
import {
  FINITION_REFERENCE,
  PENALTYS_REFERENCE,
  RESSERRER,
  SALAIRE_REFERENCE,
  VALEUR_REFERENCE,
  DRIBBLE_REFERENCE,
  VITESSE_REFERENCE,
} from '../configuration/references.js';
import { normaliser, numeroId } from './gestionIdentifiants.js';
import { IndexJoueurs } from './rechercheJoueurs.js';

/** Historiques, statistiques et transferts sont rangés par blocs d'identifiants, indépendants du club. */
export const TAILLE_BLOC = 250;
export const blocDe = (joueurId) => String(Math.floor(numeroId(joueurId) / TAILLE_BLOC)).padStart(4, '0');
export const HORS_PERIMETRE = 'hors-perimetre';

export function figer(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) figer(v);
  }
  return o;
}

/**
 * Sur le disque, la provenance est rangée par code ({ wp: "champ1 champ2" }) ; en mémoire, elle l'est par champ
 * ({ champ1: "wp" }).
 */
export function deplierProvenance(fiche) {
  const p = fiche?.metadonnees?.provenance;
  if (p)
    fiche.metadonnees.provenance = Object.fromEntries(
      Object.entries(p).flatMap(([code, l]) => l.split(' ').map((c) => [c, code])),
    );
  return fiche;
}
/** Fiche lue sur le disque → fiche complète et figée. */
const ouvrirFiche = (schema, f) => figer(completer(schema, deplierProvenance(structuredClone(f))));

const FINITION = CLES_ATTRIBUTS.indexOf('finition'),
  VITESSE = CLES_ATTRIBUTS.indexOf('vitesse');
const resserrer = (v, { seuil, part }) => (v > seuil ? Math.round(seuil + (v - seuil) * part) : v);
/** Millions d'euros → centimes entiers. */
export const enCentimesM = (millions) => Math.round(millions * 1e8);

/** Notes de départ d'un joueur : références, puis repères de MOY. */
function notesDeDepart(id, notes, poste) {
  const cible = MOY_VOULUE[id],
    r = [...notes],
    fixes = {};
  r[FINITION] = resserrer(r[FINITION], RESSERRER.finition);
  r[VITESSE] = resserrer(r[VITESSE], RESSERRER.vitesse);
  if (id in FINITION_REFERENCE) fixes.finition = FINITION_REFERENCE[id];
  if (id in PENALTYS_REFERENCE) fixes.penaltys = PENALTYS_REFERENCE[id];
  if (id in DRIBBLE_REFERENCE) fixes.dribble = DRIBBLE_REFERENCE[id];
  if (id in VITESSE_REFERENCE) fixes.vitesse = VITESSE_REFERENCE[id];
  if (!cible && !Object.keys(fixes).length) return r;
  const l = calibrerProfil(r, poste, cible ?? moyenne(notes, poste), fixes);
  if (!('finition' in fixes)) l[FINITION] = Math.min(l[FINITION], Math.max(r[FINITION], 87));
  return l;
}
/**
 * Applique les références et les repères de MOY du jeu : les fichiers de la base ne changent pas, l'estimation oui.
 * `version` 2 : calage d'origine des carrières commencées avant les références.
 */
export function calibrerEstimation(fiche, est, date, version = VERSION_CALIBRAGE) {
  const v2 = version < 3,
    cible = (v2 ? MOY_VOULUE_V2 : MOY_VOULUE)[fiche.id],
    poste = fiche.profilSportif?.postePrincipal;
  if (!est?.notes || !poste || (v2 && !cible)) return est;
  const notes = v2
    ? calibrer(est.notes, poste, cible, { finition: PLAFOND_FINITION })
    : notesDeDepart(fiche.id, est.notes, poste);
  if (!cible && notes.every((v, i) => v === est.notes[i])) return est;
  const niveauGeneral = niveauAuPoste(notes, poste),
    potentiel = Math.max(est.profil.potentiel ?? 0, niveauGeneral),
    fixee = v2 ? null : VALEUR_REFERENCE[fiche.id];
  return {
    ...est,
    notes,
    profil: {
      ...est.profil,
      niveauGeneral,
      potentiel,
      potentielMin: Math.max(est.profil.potentielMin ?? 0, niveauGeneral),
      potentielMax: Math.max(est.profil.potentielMax ?? 0, potentiel),
    },
    valeur: fixee
      ? enCentimesM(fixee)
      : estimerValeur({
          niveau: niveauGeneral,
          potentiel,
          age: calculerAge(fiche.identite.dateNaissance, date),
          poste,
          anneesContrat: dureeRestante(null, date),
        }),
  };
}
/** Poste principal corrigé avant tout calcul : les notes se calent ensuite sur ce poste. */
const placer = (f) =>
  f.id in POSTE_PRINCIPAL_REFERENCE
    ? { ...f, profilSportif: { ...f.profilSportif, postePrincipal: POSTE_PRINCIPAL_REFERENCE[f.id] } }
    : f;
/** Assemble la fiche complète d'un joueur : faits (fiche) et estimations (est), séparés sur le disque. */
export function assemblerJoueur(fiche, est, club = null) {
  const j = deplierProvenance(structuredClone(fiche)),
    p = (j.profilSportif ??= {});
  if (NOMS_USAGE[j.id]) j.identite.nom = NOMS_USAGE[j.id];
  if (est) {
    Object.assign(p, est.profil);
    j.caracteristiques = deplier(est.notes);
    j.personnaliteSimulee = deplierListe(CLES_PERSONNALITE, est.personnalite);
    j.valeur = { ...j.valeur, estimeeMoteur: est.valeur };
    if (p.niveauGeneral != null && p.potentiel != null) p.margeProgression = p.potentiel - p.niveauGeneral;
  }
  if (p.postePrincipal) {
    p.postesSecondaires = postesJouables(j.id, p.postePrincipal, p.postesSecondaires ?? [], est?.notes);
    p.maitrisePostes = maitrises(p.postePrincipal, p.postesSecondaires ?? []);
    if (est?.notes) p.moyenne = moyenne(est.notes, p.postePrincipal);
    if (est?.notes) p.niveauxParPoste = niveauxParPoste(est.notes, p.postePrincipal, p.postesSecondaires ?? []);
  }
  if (club) {
    j.championnatActuelId = club.championnatActuelId;
    j.division = club.division;
  }
  return completer(SCHEMAS.joueur, j);
}

const MARCHE = {
  cadre: 'non transferable',
  titulaire: 'non transferable',
  rotation: 'a l ecoute',
  remplacant: 'transferable',
  espoir: 'pretable',
};
/** Contrat réel, complété par les montants simulés du jeu dans des champs séparés. */
export function assemblerContrat(contrat, est) {
  return ouvrirFiche(SCHEMAS.contrat, {
    ...contrat,
    salaireHebdoEstime:
      contrat.joueurId in SALAIRE_REFERENCE
        ? Math.round(enCentimesM(SALAIRE_REFERENCE[contrat.joueurId]) / 52)
        : (est?.salaire ?? null),
    statutMarche: contrat.type === 'pret' ? 'non transferable' : (MARCHE[est?.profil.statutEffectif] ?? null),
  });
}

export class BaseDonnees {
  constructor(lire) {
    this.source = lire;
    this.cache = new Map();
    this.index = new IndexJoueurs();
    this.championnatsCharges = new Set();
    /* fiche et estimation d'origine, pour relire une ancienne carrière */
    this.brutes = new Map();
  }
  /** Chaque fichier n'est lu qu'une fois ; un échec n'est pas gardé en mémoire. */
  lire(chemin) {
    if (!this.cache.has(chemin)) {
      const p = Promise.resolve(this.source(chemin)).then(figer);
      p.catch(() => this.cache.delete(chemin));
      this.cache.set(chemin, p);
    }
    return this.cache.get(chemin);
  }
  /** Charge le strict nécessaire : manifeste, championnats, clubs. */
  async ouvrir() {
    this.manifeste = await this.lire('manifeste.json');
    const [championnats, edition, clubs, estClubs] = await Promise.all([
      this.lire('championnats.json'),
      this.lire(`saisons/${this.manifeste.saison}.json`),
      this.lire('clubs.json'),
      this.lire('estimations/clubs.json'),
    ]);
    this.championnats = new Map(championnats.map((c) => [c.id, ouvrirFiche(SCHEMAS.championnat, c)]));
    this.editions = new Map(edition.map((e) => [e.championnatId, ouvrirFiche(SCHEMAS.edition, e)]));
    this.clubs = new Map(
      clubs.map((c) => {
        const e = estClubs[c.id] ?? {},
          fusion = structuredClone(c);
        for (const [k, v] of Object.entries(e)) fusion[k] = { ...fusion[k], ...v };
        return [c.id, ouvrirFiche(SCHEMAS.club, fusion)];
      }),
    );
    return this;
  }
  club(id) {
    return this.clubs.get(id) ?? null;
  }
  clubsDe(championnatId) {
    return (this.editions.get(championnatId)?.clubs ?? []).map((id) => this.club(id));
  }
  /** Charge les joueurs d'un championnat (ou « hors-perimetre ») et les indexe. */
  async chargerChampionnat(id) {
    if (this.championnatsCharges.has(id)) return this.index.duChampionnat(id);
    const [fiches, est] = await Promise.all([
      this.lire(`joueurs/${id}.json`),
      this.lire(`estimations/joueurs/${id}.json`),
    ]);
    for (const lue of fiches) {
      const f = placer(lue);
      this.brutes.set(f.id, [f, est[f.id]]);
      const e = calibrerEstimation(f, est[f.id], this.manifeste.dateReference);
      this.index.ajouter(figer(assemblerJoueur(f, e, this.club(f.clubActuelId))));
    }
    this.championnatsCharges.add(id);
    return this.index.duChampionnat(id);
  }
  /** Fiche et salaire hebdomadaire tels qu'ils étaient dans une version antérieure du calage. */
  ficheAncienne(id, version) {
    const [f, est] = this.brutes.get(id);
    return {
      fiche: assemblerJoueur(
        f,
        calibrerEstimation(f, est, this.manifeste.dateReference, version),
        this.club(f.clubActuelId),
      ),
      salaire: est?.salaire ?? null,
    };
  }
  async effectif(clubId) {
    const c = this.club(clubId);
    if (!c) throw new Error(`Club inconnu : ${clubId}`);
    await this.chargerChampionnat(c.championnatActuelId);
    return this.index.duClub(clubId);
  }
  /** Annuaire léger de tous les joueurs : [id, nom usuel, championnat, club, poste, niveau, nationalité]. */
  async annuaire() {
    this.lignes ??= (await this.lire('annuaire.json')).map((l) =>
      l[0] in POSTE_PRINCIPAL_REFERENCE ? l.with(4, POSTE_PRINCIPAL_REFERENCE[l[0]]) : l,
    );
    return this.lignes;
  }
  async joueur(id) {
    if (this.index.parId.has(id)) return this.index.parId.get(id);
    const ligne = (await this.annuaire()).find((l) => l[0] === id);
    if (!ligne) return null;
    await this.chargerChampionnat(ligne[2]);
    return this.index.parId.get(id) ?? null;
  }
  /** Recherche par nom dans toute la base, sans charger les fiches. */
  async rechercher(texte, limite = 20) {
    const mots = normaliser(texte).split(' ').filter(Boolean);
    if (!mots.length) return [];
    this.annuaireNormalise ??= (await this.annuaire()).map((l) => [' ' + normaliser(l[1]), l]);
    return this.annuaireNormalise
      .filter(([n]) => mots.every((m) => n.includes(' ' + m)))
      .map(([, l]) => l)
      .sort((a, b) => (b[5] ?? 0) - (a[5] ?? 0) || (a[0] < b[0] ? -1 : 1))
      .slice(0, limite)
      .map(([id, nom, championnatId, clubId, poste, niveau, nationalite]) => ({
        id,
        nom,
        championnatId,
        clubId,
        poste,
        niveau,
        nationalite,
      }));
  }
  /** Données lourdes, lues seulement quand on ouvre une fiche. */
  async bloc(dossier, joueurId) {
    const chemin = `${dossier}/${blocDe(joueurId)}.json`;
    if (!this.manifeste.fichiers[chemin]) return null;
    return (await this.lire(chemin))[joueurId] ?? null;
  }
  historique(joueurId) {
    return this.bloc('historique', joueurId);
  }
  async statistiques(joueurId) {
    const lignes = await this.bloc('statistiques', joueurId);
    return (lignes ?? []).map(([saison, club, competition, competitionNom, matchs, buts, passesDecisives]) =>
      completer(SCHEMAS.statistique, {
        joueurId,
        origine: 'reelle',
        saison,
        ...(club.startsWith('=') ? { clubNom: club.slice(1) } : { clubId: club }),
        competition,
        competitionNom,
        matchs,
        buts,
        passesDecisives,
      }),
    );
  }
  async transferts(joueurId) {
    return ((await this.bloc('transferts', joueurId)) ?? []).map((t) =>
      completer(SCHEMAS.transfert, { joueurId, ...t }),
    );
  }
  /** Contrats d'un championnat, complétés par le salaire et le statut de marché simulés. */
  async contratsDe(championnatId) {
    const [contrats, est] = await Promise.all([
      this.lire(`contrats/${championnatId}.json`),
      this.lire(`estimations/joueurs/${championnatId}.json`),
    ]);
    return contrats.map((c) => assemblerContrat(c, est[c.joueurId]));
  }
  async contrat(joueur) {
    if (!joueur.contratActuelId) return null;
    const l = await this.contratsDe(joueur.championnatActuelId ?? HORS_PERIMETRE);
    return l.find((x) => x.id === joueur.contratActuelId) ?? null;
  }
  async entraineur(id) {
    const [l, est] = await Promise.all([this.lire('entraineurs.json'), this.lire('estimations/entraineurs.json')]);
    const e = l.find((x) => x.id === id);
    if (!e) return null;
    const { qualites, ...reste } = est[id] ?? {};
    return ouvrirFiche(SCHEMAS.entraineur, { ...e, ...reste, qualites: deplierListe(CLES_ENTRAINEUR, qualites) });
  }
  async stade(id) {
    const s = (await this.lire('stades.json')).find((x) => x.id === id);
    return s ? ouvrirFiche(SCHEMAS.stade, s) : null;
  }
  /** Référence d'un club hors périmètre : { id, nom, pays }. */
  async clubReference(id) {
    const c = this.club(id);
    if (c) return { id, nom: c.identite.nomCourt, pays: c.identite.pays };
    const l = (await this.lire('clubs-references.json')).find((x) => x[0] === id);
    return l ? { id: l[0], nom: l[1], pays: l[2] ?? null } : null;
  }
  /** Statut, source et confiance d'un champ d'une fiche factuelle. */
  provenance(fiche, chemin) {
    const code = fiche.metadonnees?.provenance?.[chemin];
    return code ? { code, ...this.manifeste.provenances[code] } : { code: null, statut: 'unknown' };
  }
}
