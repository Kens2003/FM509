/**
 * Garder une carrière légère sur vingt saisons : les vieilles archives perdent les lignes que plus aucun écran ne lit, et
 * les joueurs partis à la retraite ne gardent que leur identité. Aucun accès à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { ageDe } from './joueurs.js';

/** Saisons dont toutes les statistiques individuelles restent consultables. */
const COMPLETES = 3,
  JOURNAL = 1500,
  /* saisons de transferts gardées en entier, et prix (en centimes) qui reste dans l'histoire */
  TRANSFERTS = 4,
  MEMORABLE = 6e9;
/** Une fois par an, après le changement de saison. */
export function ranger(m) {
  const nous = new Set(m.archives.map((a) => a.moi).filter(Boolean)),
    chezNous = new Set();
  if (m.moi) nous.add(m.moi);
  for (const a of m.archives)
    for (const [id, l] of Object.entries(a.joueurs)) if (l.some((x) => nous.has(x[0]))) chezNous.add(id);
  for (const a of m.archives.slice(0, -COMPLETES)) {
    if (a.allegee) continue;
    a.allegee = true;
    for (const id of Object.keys(a.joueurs)) {
      const j = m.joueurs.get(id);
      if (!chezNous.has(id) && (!j || j.retraite || j.moy < 80)) delete a.joueurs[id];
    }
  }
  /* les vieux transferts : les nôtres et les plus chers restent dans l'histoire, les autres s'effacent */
  m.transferts = m.transferts.filter(
    (t) => t.annee > m.annee - TRANSFERTS || nous.has(t.de) || nous.has(t.vers) || t.montant >= MEMORABLE,
  );
  /* un joueur inventé, retraité et jamais passé chez nous n'est plus cité nulle part */
  const cites = new Set(m.archives.flatMap((a) => Object.keys(a.joueurs)));
  for (const t of m.transferts) cites.add(t.joueurId);
  for (const [id, j] of m.joueurs)
    if (j.retraite && !m.depart.has(id) && !cites.has(id) && !chezNous.has(id) && !primes(m).has(id))
      m.joueurs.delete(id);
  if (m.journal.length > JOURNAL) m.journal = m.journal.slice(-JOURNAL);
  m.reindexer();
}
/** Joueurs cités par les récompenses : leur nom doit rester. */
let memo = null;
function primes(m) {
  if (memo?.m !== m || memo.annee !== m.annee)
    memo = { m, annee: m.annee, ids: new Set(JSON.stringify(m.recompenses ?? {}).match(/P\d+/g) ?? []) };
  return memo.ids;
}
/** Un joueur modeste resté sans club tout l'été finit par arrêter. */
export const renonce = (m, j) =>
  !j.clubId &&
  !j.fictif &&
  (ageDe(j, m.date) > 30 || (j.moy < 70 && generateur(m.graine, j.id, m.annee, 'sans-club')() < 0.6));
