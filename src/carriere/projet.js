/**
 * Plan à trois saisons du directeur sportif. Il observe l'effectif et propose ; rien ne s'achète ni ne se vend sans un
 * ordre du manager. Aucun accès à la page.
 */
import { ageDe } from './joueurs.js';
import * as vie from './vie.js';

export const SCENARIOS = {
  conserver: {
    nom: 'Conserver',
    detail: 'Garder le groupe, prolonger les cadres.',
    cout: 0.35,
    risque: 'vieillissement',
  },
  reconstruire: {
    nom: 'Reconstruire',
    detail: 'Rajeunir et vendre les fins de cycle.',
    cout: 0.5,
    risque: 'résultats',
  },
  accelerer: { nom: 'Accélérer', detail: 'Renforcer tout de suite les postes faibles.', cout: 0.9, risque: 'finances' },
};
/** Constats tirés de l'effectif réel. */
export function constats(m) {
  const l = m.effectif(m.moi).filter((j) => !j.pret),
    limite = `${m.annee + 1}-06-30`,
    cadres = [...l].sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1)).slice(0, 14),
    doublures = ['GK', 'CB', 'CM', 'ST'].filter((p) => l.filter((j) => j.poste === p).length < 2);
  return {
    agees: cadres.filter((j) => ageDe(j, m.date) >= 32).map((j) => j.id),
    fins: cadres.filter((j) => j.contrat?.fin <= limite).map((j) => j.id),
    jeunes: l.filter((j) => ageDe(j, m.date) <= 21).length,
    doublures,
    effectif: l.length,
  };
}
const conseil = (x) => (x.agees.length >= 4 ? 'reconstruire' : x.doublures.length >= 2 ? 'accelerer' : 'conserver');
export function proposer(m, raison = 'Début de saison') {
  if (!m.moi) return null;
  const x = constats(m),
    c = m.clubs.get(m.moi),
    budget = Math.max(0, c.fin.budget - c.fin.engage),
    saison = `${m.annee}-${m.annee + 1}`;
  if (m.projet?.saison === saison && m.projet.clubId === m.moi) return m.projet;
  /* un ancien plan reste dans l'histoire */
  const anciens = [...(m.projet?.anciens ?? []), ...(m.projet ? [resume(m.projet)] : [])].slice(-6);
  m.projet = {
    ...{ clubId: m.moi, saison, le: m.date, raison, etat: 'attente', choix: conseil(x), constats: x, anciens },
    couts: Object.fromEntries(Object.entries(SCENARIOS).map(([k, s]) => [k, Math.round(budget * s.cout)])),
  };
  vie.poster(m, {
    ...{ type: 'club', de: 'Directeur sportif', lien: 'transferts?onglet=mandats' },
    cle: `projet-${m.moi}-${saison}`,
    objet: `Notre plan sur trois saisons (${saison})`,
    corps: [
      `Je conseille de ${SCENARIOS[m.projet.choix].nom.toLowerCase()} : ${SCENARIOS[m.projet.choix].detail}`,
      `${x.agees.length} cadre(s) de 32 ans ou plus, ${x.fins.length} contrat(s) à échéance, ${x.doublures.length} poste(s) sans doublure.`,
    ],
    decision: {
      ...{ projet: saison, bloquante: false, reponse: null, echeance: `${m.annee}-09-15` },
      options: [
        { id: 'accepter', nom: 'Accepter les priorités' },
        { id: 'modifier', nom: 'Modifier le plan' },
        { id: 'rejeter', nom: 'Rejeter' },
        { id: 'reporter', nom: 'Reporter' },
      ],
    },
  });
  return m.projet;
}
const resume = (p) => ({ saison: p.saison, choix: p.choix, etat: p.etat, clubId: p.clubId });
export function refusProjet(m, { reponse, choix }) {
  const p = m.projet;
  if (!p || p.clubId !== m.moi) return 'Aucun plan en cours pour ce club.';
  if (choix !== undefined && !SCENARIOS[choix]) return 'Ce scénario n’existe pas.';
  if (reponse !== undefined && !['accepter', 'modifier', 'rejeter', 'reporter'].includes(reponse))
    return 'Cette réponse n’existe pas.';
  return null;
}
/** Enregistre la réponse. Aucune opération de marché n'est lancée. */
export function repondre(m, x) {
  const non = refusProjet(m, x);
  if (non) throw new Error(non);
  const p = m.projet;
  if (x.choix) p.choix = x.choix;
  p.etat = { accepter: 'accepte', rejeter: 'rejete', reporter: 'reporte' }[x.reponse] ?? (x.choix ? 'accepte' : p.etat);
}
