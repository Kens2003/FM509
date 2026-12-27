/**
 * Ce qui attend le manager, dans un seul ordre : échéance, importance, puis identifiant. Tant qu'une de ces décisions
 * est ouverte, le calendrier ne bouge pas. Aucun accès à la page.
 */
import { enCours } from './presse/entretien.js';

const PRESSE = { avant: 'Conférence d’avant-match', apres: 'Conférence d’après-match', groupe: 'Présentation' };
/** Une offre reçue attend une réponse tant que le manager ne l'a ni tranchée ni mise en pause. */
const offresRecues = (m) =>
  m.dossiers.filter((o) => o.sens === 'recue' && o.statut === 'attente' && o.etape === 'club' && o.echeance >= m.date);

/** [{ type, id, echeance, importance, raison }], la plus pressante d'abord. Une seule ligne par joueur convoité. */
export function attentes(m) {
  if (!m) return [];
  const l = m.messages
    .filter((x) => x.decision?.bloquante && !x.decision.reponse)
    .map((x) => ({
      ...{ type: 'decision', id: x.id, echeance: x.decision.echeance ?? null, importance: 3 },
      raison: x.objet,
    }));
  if (!m.moi) return l;
  const vus = new Set();
  for (const o of offresRecues(m)) {
    if (vus.has(o.joueurId)) continue;
    vus.add(o.joueurId);
    const n = offresRecues(m).filter((x) => x.joueurId === o.joueurId).length,
      nom = m.joueurs.get(o.joueurId)?.nom ?? 'un joueur';
    l.push({
      ...{ type: 'offre', id: o.id, joueurId: o.joueurId, echeance: o.echeance, importance: 2 },
      raison: n > 1 ? `${n} offres pour ${nom}` : `Offre pour ${nom}`,
    });
  }
  const e = enCours(m);
  if (e) l.push({ type: 'presse', id: e.id, echeance: null, importance: 1, raison: PRESSE[e.genre] ?? 'Point presse' });
  return l.sort(
    (a, b) =>
      (a.echeance ?? '9').localeCompare(b.echeance ?? '9') || b.importance - a.importance || (a.id < b.id ? -1 : 1),
  );
}
