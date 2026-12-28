/**
 * Le staff du club dirigé : onze postes, des candidats renouvelés chaque mois, des contrats et un effet mesuré sur
 * l'équipe. L'effet compare toujours le titulaire du poste à celui trouvé en arrivant : garder son staff ne change rien,
 * recruter mieux aide, laisser un poste vide coûte. Personnes fictives, montants en centimes. Aucun accès à la page.
 */
import { inventer } from '../competitions/externes.js';
import { generateur } from '../donnees/services/hasard.js';
import { mouvement } from './finances.js';
import { peut } from './manager/contrat.js';
import { pertinente } from './manager/reputation.js';
import * as vie from './vie.js';

/** `cout` : salaire du métier par rapport aux autres. `role` : ce que le poste change dans le jeu. */
export const METIERS = {
  adjoint: {
    ...{ groupe: 'adjoints', nom: 'Entraîneur adjoint', cout: 1.6, competences: ['Tactique', 'Animation'] },
    role: 'Accélère la progression des joueurs et la maîtrise du système.',
  },
  gardiens: {
    ...{ groupe: 'adjoints', nom: 'Entraîneur des gardiens', cout: 0.8, competences: ['Technique', 'Placement'] },
    role: 'Fait progresser les gardiens.',
  },
  physique: {
    ...{ groupe: 'preparateurs', nom: 'Préparateur physique', cout: 1, competences: ['Endurance', 'Prévention'] },
    role: 'Améliore la récupération et limite les blessures.',
  },
  analyste: {
    ...{ groupe: 'preparateurs', nom: 'Analyste vidéo', cout: 0.6, competences: ['Analyse', 'Synthèse'] },
    role: 'Aide l’équipe à maîtriser son système après chaque match.',
  },
  medecin: {
    ...{ groupe: 'medical', nom: 'Médecin du club', cout: 1.1, competences: ['Diagnostic', 'Suivi'] },
    role: 'Raccourcit les absences des blessés.',
  },
  kine: {
    ...{ groupe: 'medical', nom: 'Kinésithérapeute', cout: 0.7, competences: ['Rééducation', 'Prévention'] },
    role: 'Raccourcit les absences des blessés.',
  },
  recrutement: {
    ...{ groupe: 'recruteurs', nom: 'Responsable du recrutement', cout: 1.2, competences: ['Évaluation', 'Réseau'] },
    role: 'Complète plus vite les dossiers des joueurs suivis.',
  },
  recruteur: {
    ...{ groupe: 'recruteurs', nom: 'Recruteur', cout: 0.6, competences: ['Évaluation', 'Réseau'], places: 2 },
    role: 'Complète plus vite les dossiers des joueurs suivis.',
  },
  finances: {
    ...{ groupe: 'administratif', nom: 'Responsable financier', cout: 0.9, competences: ['Gestion', 'Négociation'] },
    role: 'Réduit les frais de fonctionnement.',
  },
  academie: {
    ...{ groupe: 'administratif', nom: 'Directeur de l’académie', cout: 0.9, competences: ['Formation', 'Jeunes'] },
    role: 'Forme de meilleurs jeunes à chaque nouvelle saison.',
  },
};
const CANDIDATS = 4,
  /* un poste vide vaut un titulaire bien plus faible */
  VIDE = -25,
  /* la direction accepte cette hausse du coût du staff */
  MARGE_BUDGET = 1.5;
const borner = (v, a, b) => Math.max(a, Math.min(b, v));
export const qualite = (p) => {
  const l = Object.values(p.competences);
  return l.reduce((s, v) => s + v, 0) / l.length;
};
const salaire = (metier, q) =>
  Math.round((6_000_000 * METIERS[metier].cout * Math.exp((q - 60) / 12)) / 100_000) * 100_000;
const annee = (m) => +m.date.slice(0, 4);

function personne(m, R, id, metier, q, pris) {
  const { nomUsuel, nationalite } = inventer(R, m.clubs.get(m.moi).pays, pris, 0.2),
    competences = Object.fromEntries(
      METIERS[metier].competences.map((k) => [k, Math.round(borner(q - 4 + R() * 8, 30, 95))]),
    ),
    an = m.annee;
  return {
    ...{ id, metier, nom: nomUsuel, nationalite, naissance: an - 34 - Math.floor(R() * 26), competences },
    contrat: {
      ...{ debut: `${an - Math.floor(R() * 4)}-07-01`, fin: `${an + 1 + Math.floor(R() * 3)}-06-30` },
      salaire: salaire(metier, qualite({ competences })),
    },
  };
}
/** Staff du club dirigé, créé à l'arrivée et gardé ensuite. Une ancienne sauvegarde le reçoit à l'ouverture. */
export function equipe(m) {
  if (!m.moi) return null;
  if (m.staff?.clubId === m.moi) return m.staff;
  const c = m.clubs.get(m.moi),
    R = generateur(m.graine, m.moi, 'staff'),
    niveau = borner(48 + (c.niveau - 60) * 1.1, 45, 84),
    pris = new Set(m.effectif(m.moi).map((j) => j.nom)),
    membres = [],
    reperes = {};
  for (const [metier, x] of Object.entries(METIERS)) {
    const l = Array.from({ length: x.places ?? 1 }, (_, k) =>
      personne(m, R, `S-${m.moi}-${metier}-${k + 1}`, metier, niveau - 4 + R() * 8, pris),
    );
    membres.push(...l);
    reperes[metier] = l.reduce((s, p) => s + qualite(p), 0) / l.length;
  }
  m.staff = { clubId: m.moi, membres, reperes, reference: 0, pris: [] };
  m.staff.reference = cout(m);
  return m.staff;
}
/** Coût annuel du staff. */
export const cout = (m) => (m.staff?.membres ?? []).reduce((s, p) => s + p.contrat.salaire, 0);
export const plafondStaff = (m) => Math.round(equipe(m).reference * (peut(m, 'staff') ? MARGE_BUDGET : 1.1));
export const places = (m, metier) =>
  (METIERS[metier].places ?? 1) - equipe(m).membres.filter((p) => p.metier === metier).length;
/** Écart avec le staff trouvé en arrivant, de -0,25 à +0,25 ; 0 pour un club dirigé par le jeu. */
export function effet(m, metier, club = m.moi) {
  if (!m.moi || club !== m.moi) return 0;
  const s = equipe(m),
    l = s.membres.filter((p) => p.metier === metier),
    n = METIERS[metier].places ?? 1,
    total = l.reduce((t, p) => t + qualite(p) - s.reperes[metier], 0) + (n - l.length) * VIDE;
  return borner(total / n / 100, -0.25, 0.25);
}
/** Candidats du mois : toujours les mêmes pour une même carrière et un même mois. */
export function candidats(m, metier) {
  const s = equipe(m);
  if (!s || !METIERS[metier]) return [];
  const mois = m.date.slice(0, 7),
    R = generateur(m.graine, m.moi, metier, mois, 'candidats'),
    /* un nom respecté attire un peu mieux */
    renom = m.carriere ? Math.max(0, (pertinente(m, 'staff') - 50) / 12) : 0,
    pris = new Set(s.membres.map((p) => p.nom));
  return Array.from({ length: CANDIDATS }, (_, k) =>
    personne(
      ...[m, R, `S-${m.moi}-${mois}-${metier}-${k + 1}`, metier],
      ...[borner(s.reperes[metier] - 10 + renom + R() * 22, 35, 93), pris],
    ),
  )
    .filter((p) => !s.pris.includes(p.id))
    .map((p) => ({ ...p, contrat: { ...p.contrat, debut: m.date, fin: `${annee(m) + 2}-06-30` } }));
}
const trouver = (m, id) =>
  Object.keys(METIERS)
    .flatMap((k) => (String(id).includes(`-${k}-`) ? candidats(m, k) : []))
    .find((p) => p.id === id);
export function refusEmbauche(m, id) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  const p = trouver(m, id);
  if (!p) return 'Ce candidat n’est plus disponible.';
  if (places(m, p.metier) < 1) return 'Ce poste est déjà occupé. Libérez-le d’abord.';
  return cout(m) + p.contrat.salaire > plafondStaff(m)
    ? `La direction limite le budget du staff à ${vie.euros(plafondStaff(m))} par an.`
    : null;
}
export function embaucher(m, id) {
  const non = refusEmbauche(m, id);
  if (non) throw new Error(non);
  const p = trouver(m, id),
    s = equipe(m);
  s.membres.push(p);
  s.pris.push(id);
  vie.staff(m, p, METIERS[p.metier].nom, true);
}
/** Salaire dû jusqu'à la fin du contrat, six mois au plus. */
export function indemnite(m, p) {
  const mois = (+p.contrat.fin.slice(0, 4) - annee(m)) * 12 + (+p.contrat.fin.slice(5, 7) - +m.date.slice(5, 7)) + 1;
  return Math.round((p.contrat.salaire / 12) * borner(mois, 0, 6));
}
export function refusDepart(m, id) {
  if (!m.moi) return 'Vous n’avez pas de club.';
  const p = equipe(m).membres.find((x) => x.id === id);
  if (!p) return 'Cette personne ne travaille plus au club.';
  return m.clubs.get(m.moi).fin.caisse < indemnite(m, p) ? 'La trésorerie ne permet pas de payer l’indemnité.' : null;
}
export function separer(m, id) {
  const non = refusDepart(m, id);
  if (non) throw new Error(non);
  const s = equipe(m),
    p = s.membres.find((x) => x.id === id);
  mouvement(m.clubs.get(m.moi).fin, -indemnite(m, p), 'Indemnités de départ');
  s.membres = s.membres.filter((x) => x !== p);
  vie.staff(m, p, METIERS[p.metier].nom, false);
}
/** Un contrat arrivé à son terme est reconduit d'un an ; les vieux candidats sont oubliés. */
export function debutDeMois(m) {
  const s = equipe(m);
  if (!s) return;
  for (const p of s.membres)
    if (p.contrat.fin < m.date) p.contrat.fin = `${+p.contrat.fin.slice(0, 4) + 1}${p.contrat.fin.slice(4)}`;
  if (m.date.endsWith('-01')) s.pris = s.pris.filter((id) => id.includes(`-${m.date.slice(0, 7)}-`));
}
