/** Mesures de couverture et de qualité d'une base relue. Aucune écriture. */
import {
  HORS_PERIMETRE,
  assemblerContrat,
  assemblerJoueur,
  deplierProvenance,
} from '../../src/donnees/services/chargementDonnees.js';
import { CLES_ENTRAINEUR, deplierListe } from '../../src/donnees/configuration/attributs.js';
import { SCHEMAS } from '../../src/donnees/schemas/index.js';
import { lire } from '../../src/donnees/schemas/commun.js';
import { PROVENANCES } from '../importation/provenances.js';

/**
 * Complétude : part des informations réelles essentielles effectivement connues. Aucune estimation n'y compte,
 * ni un poste supposé d'après la ligne de l'effectif.
 */
export const ESSENTIELS = {
  joueur: {
    'Date de naissance complète': (j) => /^\d{4}-\d\d-\d\d$/.test(j.identite.dateNaissance ?? ''),
    Nationalité: (j) => !!j.identite.nationalites?.length,
    'Lieu de naissance': (j) => !!j.identite.villeNaissance,
    Taille: (j) => !!j.identite.tailleCm,
    'Pied fort': (j) => !!j.identite.piedFort,
    Numéro: (j) => !!j.profilSportif.numero,
    'Poste précis': (j) =>
      !!j.profilSportif.postePrincipal && !j.metadonnees.provenance.lig?.includes('postePrincipal'),
    Parcours: (j, b) => !!b.historique[j.id]?.clubs?.length,
    'Statistiques par saison': (j, b) => !!b.statistiques[j.id]?.length,
    'Fin de contrat': (j, b) => !!b.contratParId.get(j.contratActuelId)?.dateExpiration,
  },
  club: {
    'Nom officiel': (c) => !!c.identite.nomOfficiel,
    Ville: (c) => !!c.identite.ville,
    Fondation: (c) => !!c.identite.dateFondation,
    Couleurs: (c) => !!c.couleurs?.domicile,
    Stade: (c, b) => !!b.stadeParId.get(c.stadeId)?.capacite,
    Entraîneur: (c) => !!c.sportif?.entraineurId,
    Palmarès: (c) => !!c.palmares,
    'Saisons passées': (c) => !!c.historiqueDivisions,
  },
  entraineur: {
    'Date de naissance': (e) => !!e.identite.dateNaissance,
    Nationalité: (e) => !!e.identite.nationalites?.length,
    'Prise de fonction': (e) => !!e.dateDebutContrat,
    Parcours: (e) => !!e.historique?.clubs?.length,
  },
};
/** Poids de chaque type d'entité dans la complétude d'un championnat. */
export const POIDS_COMPLETUDE = { joueur: 0.8, club: 0.1, entraineur: 0.1 };

function couverture(type, liste, b) {
  return Object.fromEntries(
    Object.entries(ESSENTIELS[type]).map(([nom, f]) => [
      nom,
      liste.length ? liste.filter((x) => f(x, b)).length / liste.length : 0,
    ]),
  );
}
const moyenne = (o) => Object.values(o).reduce((s, x) => s + x, 0) / Object.keys(o).length;

export function mesurer(base) {
  const b = {
      ...base,
      contratParId: new Map(base.contrats.map((c) => [c.id, c])),
      stadeParId: new Map(base.stades.map((s) => [s.id, s])),
    },
    clubs = new Map(b.clubs.map((c) => [c.id, c])),
    dedans = b.joueurs.filter((j) => j._fichier !== HORS_PERIMETRE);
  const ligne = (joueurs, l, entraineurs) => {
    const c = {
      joueur: couverture('joueur', joueurs, b),
      club: couverture('club', l, b),
      entraineur: couverture('entraineur', entraineurs, b),
    };
    return {
      clubs: l.length,
      joueurs: joueurs.length,
      entraineurs: entraineurs.length,
      couverture: c,
      completude: Object.entries(POIDS_COMPLETUDE).reduce((s, [k, w]) => s + w * moyenne(c[k]), 0),
    };
  };
  const championnats = b.championnats.map((l) => {
    const cs = b.clubs.filter((c) => c.championnatActuelId === l.id);
    return {
      id: l.id,
      nom: l.nomCourt,
      ...ligne(
        dedans.filter((j) => j._fichier === l.id),
        cs,
        b.entraineurs.filter((e) => cs.some((c) => c.id === e.clubActuelId)),
      ),
    };
  });

  /* statut de chaque champ de chaque fiche, comme le jeu les voit */
  const statuts = {};
  const compter = (type, fiche) => {
    const s = (statuts[type] ??= { verified: 0, calculated: 0, estimated: 0, simulated: 0, unknown: 0 });
    for (const [chemin, champ] of Object.entries(SCHEMAS[type].champs)) {
      if (/^metadonnees|^id$/.test(chemin)) continue;
      const v = lire(fiche, chemin);
      s[
        v === null || v === undefined
          ? 'unknown'
          : (PROVENANCES[fiche.metadonnees?.provenance?.[chemin]]?.statut ?? champ.statut)
      ]++;
    }
  };
  const est = b.estimations;
  for (const j of dedans) compter('joueur', assemblerJoueur(j, est.joueurs[j.id], clubs.get(j.clubActuelId)));
  for (const j of dedans)
    if (j.contratActuelId)
      compter('contrat', assemblerContrat(b.contratParId.get(j.contratActuelId), est.joueurs[j.id]));
  for (const c of b.clubs) {
    const f = deplierProvenance(structuredClone(c));
    for (const [k, v] of Object.entries(est.clubs[c.id])) f[k] = { ...f[k], ...v };
    compter('club', f);
  }
  for (const e of b.entraineurs) {
    const { qualites, ...reste } = est.entraineurs[e.id];
    compter('entraineur', {
      ...deplierProvenance(structuredClone(e)),
      ...reste,
      qualites: deplierListe(CLES_ENTRAINEUR, qualites),
    });
  }
  for (const s of b.stades) compter('stade', deplierProvenance(structuredClone(s)));
  const total = {};
  for (const s of Object.values(statuts)) for (const [k, v] of Object.entries(s)) total[k] = (total[k] ?? 0) + v;
  statuts.total = total;

  const part = (f) => dedans.filter(f).length / dedans.length,
    ages = dedans.map((j) => est.joueurs[j.id].profil.niveauGeneral).sort((x, y) => x - y);
  return {
    championnats,
    total: { nom: 'Total', ...ligne(dedans, b.clubs, b.entraineurs) },
    statuts,
    parts: {
      'Dates de naissance (jour exact)': part(ESSENTIELS.joueur['Date de naissance complète']),
      'Contrats (année de fin connue)': part((j) => ESSENTIELS.joueur['Fin de contrat'](j, b)),
      'Contrats (année de début connue)': part((j) => !!b.contratParId.get(j.contratActuelId)?.dateDebut),
      'Parcours en club': part((j) => ESSENTIELS.joueur.Parcours(j, b)),
      'Statistiques par saison': part((j) => ESSENTIELS.joueur['Statistiques par saison'](j, b)),
      'Historique de transferts': part((j) => !!b.transferts[j.id]?.length),
      'Valeurs marchandes publiées': part((j) => !!j.valeur?.marchande),
      'Valeurs estimées par le jeu': part((j) => est.joueurs[j.id].valeur !== null),
      'Salaires publiés': part((j) => !!b.contratParId.get(j.contratActuelId)?.salaireHebdo),
    },
    niveaux: { min: ages[0], mediane: ages[ages.length >> 1], max: ages.at(-1) },
    volumes: {
      transferts: Object.values(b.transferts).reduce((s, l) => s + l.length, 0),
      indemnites: Object.values(b.transferts)
        .flat()
        .filter((t) => t.montant).length,
      lignesStatistiques: Object.values(b.statistiques).reduce((s, l) => s + l.length, 0),
      clubsCites: b.references.length,
      horsPerimetre: b.joueurs.length - dedans.length,
      pretes: b.joueurs.filter((j) => j.enPret).length,
    },
  };
}
