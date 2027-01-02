/**
 * Soins et retour des blessés. Le manager choisit le protocole et une reprise limitée ; le choix change la date de
 * retour, le risque de rechute et ce que l'entraîneur peut faire du joueur. Les clubs du jeu suivent les mêmes règles.
 * Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { ageDe, charge } from './joueurs.js';
import { effet } from './personnel.js';
import * as vie from './vie.js';

export const PROTOCOLES = { normal: 'Normal', prudent: 'Prudent', anticipe: 'Retour anticipé' };
export const LIMITES_REPRISE = [15, 30];
/** Étape du suivi, d'après la part de l'absence déjà passée. */
export function phaseDe(j, date) {
  const b = j.blessure;
  if (!b) return j.reprise ? 'Reprise en compétition' : null;
  const part = joursEntre(b.debut, date) / Math.max(1, joursEntre(b.debut, b.fin));
  return part < 0.4 ? 'Repos et soins' : part < 0.75 ? 'Rééducation' : 'Reprise individuelle';
}
/** Risque de rechute en mots : gravité, âge, charge, qualité des soins et protocole. */
export function risqueEnMots(m, j, protocole = j.blessure?.protocole ?? 'normal') {
  const gravite = j.blessure?.gravite ?? 30,
    note =
      gravite / 2 +
      Math.max(0, ageDe(j, m.date) - 29) * 4 +
      charge(j, m.date, 21) / 20 -
      effet(m, 'medecin', j.clubId) * 60 +
      ({ prudent: -20, anticipe: 30 }[protocole] ?? 0);
  return note < 25 ? 'faible' : note < 50 ? 'modéré' : 'élevé';
}
export const peutAnticiper = (m, j) =>
  Boolean(j.blessure) && (j.blessure.finPrevue ?? j.blessure.fin) > j.blessure.retourMin && m.date < j.blessure.fin;

export function refusSoin(m, { joueurId, protocole, limite }) {
  const j = m.joueurs.get(joueurId);
  if (!j || j.clubId !== m.moi) return 'Ce joueur n’est pas dans votre effectif.';
  if (!j.blessure && !j.reprise) return 'Ce joueur n’est pas en soins.';
  if (protocole !== undefined) {
    if (!PROTOCOLES[protocole]) return 'Ce protocole n’existe pas.';
    if (!j.blessure) return 'Le joueur a déjà repris.';
    if (protocole === 'anticipe' && !peutAnticiper(m, j)) return 'Le médecin ne permet pas un retour plus tôt.';
  }
  if (limite !== undefined && limite !== null && !LIMITES_REPRISE.includes(limite)) return 'Cette limite n’existe pas.';
  return null;
}
/** Applique un choix ; le même choix répété ne change rien. */
export function appliquerSoin(m, j, { protocole, limite }) {
  const b = j.blessure;
  if (protocole !== undefined && b) {
    b.finPrevue ??= b.fin;
    const duree = joursEntre(b.debut, b.finPrevue);
    b.protocole = protocole;
    b.fin =
      protocole === 'prudent'
        ? ajouterJours(b.finPrevue, Math.max(2, Math.round(duree * 0.2)))
        : protocole === 'anticipe'
          ? [b.retourMin, ajouterJours(m.date, 1)].sort().at(-1)
          : b.finPrevue;
    if (b.fin <= m.date) b.fin = ajouterJours(m.date, 1);
  }
  if (limite !== undefined) {
    if (b) b.limite = limite;
    else if (j.reprise) j.reprise.limite = limite;
  }
}
export function soigner(m, op) {
  const non = refusSoin(m, op);
  if (non) return [non];
  appliquerSoin(m, m.joueurs.get(op.joueurId), op);
  return [];
}
/** Chaque jour : les clubs du jeu choisissent une fois ; le manager est prévenu d'une reprise limitée. */
export function jour(m) {
  for (const j of m.joueurs.values()) {
    if (j.blessure && !j.blessure.protocole && j.clubId && j.clubId !== m.moi) {
      const c = m.clubs.get(j.clubId);
      if (!c?.coach) continue;
      const cadre = j.moy >= c.niveau,
        protocole =
          c.coach.audace > 65 && cadre && peutAnticiper(m, j)
            ? 'anticipe'
            : c.coach.patience > 60
              ? 'prudent'
              : 'normal';
      appliquerSoin(m, j, { protocole, limite: j.blessure.gravite >= 45 ? 30 : null });
    } else if (j.reprise?.debut === m.date && j.reprise.limite && j.clubId === m.moi && m.moi)
      vie.poster(m, {
        ...{ type: 'blessure', de: 'Service médical', lien: 'preparation?onglet=medical' },
        cle: `reprise-${j.id}-${m.date}`,
        objet: `${j.nom} reprend la compétition`,
        corps: [`[[j:${j.id}]] est apte pour ${j.reprise.limite} minutes, pas comme titulaire.`],
      });
  }
}
