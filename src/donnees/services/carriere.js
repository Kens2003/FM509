/**
 * Carrières (sauvegardes). Une carrière est une copie autonome de tout ce qui peut changer : la base de référence
 * n'est jamais modifiée, et une mise à jour de la base ne touche jamais une carrière existante.
 */
import { CLES_ATTRIBUTS, replier } from '../configuration/attributs.js';
import { ajouterJours, calculerAge, joursEntre, lireDate, saisonDe } from './calculAge.js';
import { estimerValeur, dureeRestante } from './calculValeur.js';
import { faireEvoluer } from './calculPotentiel.js';
import { niveauAuPoste } from './calculNiveau.js';
import { ecrireId } from './gestionIdentifiants.js';
import { empreinte, generateur } from './hasard.js';

export const VERSION_SAUVEGARDE = 1;
/** Les entités créées en jeu ont leur propre plage : aucun conflit avec de futurs ajouts à la base. */
export const PREMIER_NUMERO_CARRIERE = 50000001;

export const etatInitial = () => ({
  condition: 90,
  energie: 100,
  fatigue: 0,
  moral: 65,
  confiance: 60,
  forme: 60,
  rythme: 60,
  satisfactionClub: 65,
  satisfactionSalaire: 60,
  satisfactionTempsJeu: 60,
  relationEntraineur: 60,
  cohesion: 60,
  chargeEntrainement: 50,
  volonteProlonger: 50,
  progression: 0,
  disponible: true,
  blessure: null,
  indisponibleJusquau: null,
  matchsSuspension: 0,
  cartonsJaunes: 0,
  demandeTransfert: false,
});

/** Fiche dynamique d'un joueur : seulement ce dont une carrière a besoin, notes en tableau compact. */
function copierJoueur(j) {
  const { nomUsuel, nom, nomComplet, dateNaissance, nationalites, piedFort, tailleCm } = j.identite,
    p = j.profilSportif;
  return {
    id: j.id,
    identite: structuredClone({ nomUsuel, nom, nomComplet, dateNaissance, nationalites, piedFort, tailleCm }),
    clubActuelId: j.clubActuelId,
    clubProprietaireId: j.clubProprietaireId,
    enPret: j.enPret ?? false,
    numero: p.numero,
    postePrincipal: p.postePrincipal,
    postesSecondaires: [...(p.postesSecondaires ?? [])],
    notes: replier(j.caracteristiques),
    niveau: p.niveauGeneral,
    potentiel: p.potentiel,
    developpement: p.developpement,
    ageRetraite: p.ageRetraite,
    personnalite: { ...j.personnaliteSimulee },
    contrat: null,
    retraite: null,
    etat: etatInitial(),
  };
}

/**
 * Nouvelle carrière. championnats : identifiants à inclure (tous par défaut).
 * La graine et la date de départ rendent la carrière reproductible.
 */
export async function creerCarriere(base, { id, nom, graine, dateDebut = base.manifeste.dateReference, championnats }) {
  if (!lireDate(dateDebut)?.j) throw new TypeError(`Date de départ invalide : ${dateDebut}`);
  const ids = championnats ?? [...base.editions.keys()],
    joueurs = {},
    clubs = {},
    divisions = {};
  for (const l of ids) {
    const contrats = new Map((await base.contratsDe(l)).map((c) => [c.id, c]));
    for (const j of await base.chargerChampionnat(l)) {
      joueurs[j.id] = copierJoueur(j);
      const c = contrats.get(j.contratActuelId);
      if (c) joueurs[j.id].contrat = structuredClone(c);
    }
    divisions[l] = [...base.editions.get(l).clubs];
    for (const c of base.clubsDe(l))
      clubs[c.id] = structuredClone({
        id: c.id,
        identite: c.identite,
        couleurs: c.couleurs,
        championnatActuelId: l,
        finances: c.financesSimulees,
        sportif: c.sportif,
      });
  }
  return {
    versionSauvegarde: VERSION_SAUVEGARDE,
    versionSchema: base.manifeste.versionSchema,
    versionDonnees: base.manifeste.versionDonnees,
    id: id ?? `carriere-${empreinte(`${nom}|${graine}|${dateDebut}`).toString(16)}`,
    nom,
    graine: graine >>> 0,
    dateDebut,
    dateJeu: dateDebut,
    saison: saisonDe(dateDebut),
    compteurs: {
      joueur: PREMIER_NUMERO_CARRIERE,
      transfert: PREMIER_NUMERO_CARRIERE,
      contrat: PREMIER_NUMERO_CARRIERE,
    },
    divisions,
    clubs,
    joueurs,
    transferts: [],
    statistiques: {}, // joueur → lignes simulées, jamais mélangées aux statistiques réelles
    resultats: [],
  };
}

/** Migrations successives : MIGRATIONS[n] transforme une sauvegarde de version n en version n + 1. */
export const MIGRATIONS = {};
export function migrer(sauvegarde, migrations = MIGRATIONS, cible = VERSION_SAUVEGARDE) {
  let s = structuredClone(sauvegarde);
  if (!Number.isInteger(s?.versionSauvegarde)) throw new Error('Sauvegarde illisible : version absente');
  if (s.versionSauvegarde > cible) throw new Error('Sauvegarde créée par une version plus récente du jeu');
  while (s.versionSauvegarde < cible) {
    const m = migrations[s.versionSauvegarde];
    if (!m) throw new Error(`Aucune migration depuis la version ${s.versionSauvegarde}`);
    const avant = s.versionSauvegarde;
    s = m(s);
    s.versionSauvegarde = avant + 1;
  }
  return s;
}

export const ageDansCarriere = (carriere, joueurId) =>
  calculerAge(carriere.joueurs[joueurId].identite.dateNaissance, carriere.dateJeu);
export const effectifCarriere = (carriere, clubId) =>
  Object.values(carriere.joueurs).filter((j) => j.clubActuelId === clubId && !j.retraite);

const nouvelId = (carriere, type) => ecrireId(type, carriere.compteurs[type]++);

/** Avance la date interne. Les prêts arrivés à terme se terminent ; les joueurs indisponibles reviennent. */
export function avancerDate(carriere, jours) {
  carriere.dateJeu = ajouterJours(carriere.dateJeu, jours);
  carriere.saison = saisonDe(carriere.dateJeu);
  for (const j of Object.values(carriere.joueurs)) {
    if (j.enPret && j.contrat?.finPret && joursEntre(j.contrat.finPret, carriere.dateJeu) > 0)
      terminerPret(carriere, j.id);
    if (j.etat.indisponibleJusquau && joursEntre(j.etat.indisponibleJusquau, carriere.dateJeu) > 0)
      Object.assign(j.etat, { indisponibleJusquau: null, blessure: null, disponible: j.etat.matchsSuspension === 0 });
  }
  return carriere;
}

/** Transfert définitif, libre ou prêt. Le joueur garde son identifiant : il change de club, rien n'est dupliqué. */
export function transferer(
  carriere,
  { joueurId, versClubId, type = 'transfert', montant = null, finPret = null, contrat = {} },
) {
  const j = carriere.joueurs[joueurId];
  if (!j) throw new Error(`Joueur absent de la carrière : ${joueurId}`);
  if (j.retraite) throw new Error(`${j.identite.nomUsuel} a pris sa retraite`);
  if (versClubId && !carriere.clubs[versClubId]) throw new Error(`Club absent de la carrière : ${versClubId}`);
  if (montant !== null && (!Number.isSafeInteger(montant) || montant < 0))
    throw new TypeError('Montant en centimes entiers');
  if (versClubId === j.clubActuelId && type !== 'transfert') throw new Error('Le joueur est déjà dans ce club');
  if (type === 'pret' && j.enPret) throw new Error('Un joueur prêté ne peut pas être prêté à nouveau');
  const t = {
    id: nouvelId(carriere, 'transfert'),
    joueurId,
    date: carriere.dateJeu,
    saison: carriere.saison,
    deClubId: j.clubActuelId,
    versClubId,
    type,
    montant,
    devise: 'EUR',
  };
  j.clubActuelId = versClubId;
  j.numero = null;
  if (type === 'pret') {
    j.enPret = true;
    if (j.contrat) Object.assign(j.contrat, { clubPretId: versClubId, finPret });
    else
      j.contrat = {
        id: nouvelId(carriere, 'contrat'),
        joueurId,
        clubId: j.clubProprietaireId,
        type: 'pret',
        clubPretId: versClubId,
        finPret,
      };
  } else {
    j.enPret = false;
    j.clubProprietaireId = versClubId;
    j.contrat = versClubId
      ? {
          id: nouvelId(carriere, 'contrat'),
          joueurId,
          clubId: versClubId,
          type: 'professionnel',
          dateDebut: carriere.dateJeu,
          devise: 'EUR',
          ...contrat,
        }
      : null;
  }
  carriere.transferts.push(t);
  return t;
}
export function terminerPret(carriere, joueurId) {
  const j = carriere.joueurs[joueurId];
  if (!j.enPret) throw new Error("Le joueur n'est pas en prêt");
  const t = {
    id: nouvelId(carriere, 'transfert'),
    joueurId,
    date: carriere.dateJeu,
    saison: carriere.saison,
    deClubId: j.clubActuelId,
    versClubId: j.clubProprietaireId,
    type: 'retour de pret',
    montant: null,
    devise: 'EUR',
  };
  j.clubActuelId = j.clubProprietaireId;
  j.enPret = false;
  j.numero = null;
  if (j.contrat) Object.assign(j.contrat, { clubPretId: null, finPret: null });
  carriere.transferts.push(t);
  return t;
}
export function prendreRetraite(carriere, joueurId) {
  const j = carriere.joueurs[joueurId];
  Object.assign(j, {
    retraite: carriere.dateJeu,
    clubActuelId: null,
    clubProprietaireId: null,
    enPret: false,
    contrat: null,
  });
  return j;
}

/** Fait évoluer un joueur sur une durée en années. Même carrière, même joueur, même date : même résultat. */
export function faireProgresser(carriere, joueurId, { duree = 1, facteur = 1 } = {}) {
  const j = carriere.joueurs[joueurId];
  if (j.niveau === null || j.notes.length !== CLES_ATTRIBUTS.length) return j;
  const avant = j.niveau;
  j.notes = faireEvoluer(j.notes, {
    age: ageDansCarriere(carriere, joueurId) ?? 26,
    poste: j.postePrincipal,
    niveau: j.niveau,
    potentiel: j.potentiel,
    developpement: j.developpement,
    duree,
    facteur,
    R: generateur(carriere.graine, joueurId, carriere.dateJeu, 'progression'),
  });
  j.niveau = niveauAuPoste(j.notes, j.postePrincipal);
  j.potentiel = Math.max(j.potentiel, j.niveau);
  j.etat.progression += j.niveau - avant;
  return j;
}
export const valeurDansCarriere = (carriere, joueurId) => {
  const j = carriere.joueurs[joueurId];
  return estimerValeur({
    niveau: j.niveau,
    potentiel: j.potentiel,
    age: ageDansCarriere(carriere, joueurId),
    poste: j.postePrincipal,
    anneesContrat: dureeRestante(j.contrat, carriere.dateJeu),
  });
};

/** Ajoute les statistiques d'un match simulé (voir statistiquesDuMatch dans l'adaptateur du moteur). */
export function enregistrerMatch(carriere, { competition, clubs, score, lignes }) {
  carriere.resultats.push({ date: carriere.dateJeu, saison: carriere.saison, competition, clubs, score });
  for (const l of lignes) {
    const liste = (carriere.statistiques[l.joueurId] ??= []);
    let s = liste.find((x) => x.saison === carriere.saison && x.competition === competition && x.clubId === l.clubId);
    if (!s)
      liste.push(
        (s = {
          joueurId: l.joueurId,
          origine: 'simulee',
          saison: carriere.saison,
          competition,
          clubId: l.clubId,
          noteMoyenne: null,
        }),
      );
    if (l.note !== null)
      s.noteMoyenne =
        ((s.noteMoyenne ?? 0) * (s.matchs ?? 0) + l.note * l.compteurs.matchs) / ((s.matchs ?? 0) + l.compteurs.matchs);
    for (const [k, v] of Object.entries(l.compteurs)) s[k] = (s[k] ?? 0) + v;
  }
}
