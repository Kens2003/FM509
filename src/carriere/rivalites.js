/**
 * Plusieurs clubs sur le même joueur. Pour un achat, un vrai club du jeu peut être plus offrant que nous ; pour une vente,
 * nous pouvons faire connaître à un club l'offre d'un autre. Tous ont un plafond fixé d'avance, jamais montré. Aucun
 * accès à la page.
 */
import { arrondirMontant } from '../donnees/services/calculValeur.js';
import { generateur } from '../donnees/services/hasard.js';
import { disponible } from './finances.js';
import { prixDeVente } from './marche.js';
import { conclureAchat, rivauxPour } from './mercato.js';

/** Fait un pas au-dessus de `montant`, sans dépasser `max`. */
const pas = (montant, max, part) => Math.min(max, arrondirMontant(montant * (1 + part)));

/* ---------- Notre achat : un concurrent se présente ---------- */
/**
 * Cherche une fois par dossier un concurrent réel : besoin, budget et joueur d'accord. Rend { clubId, montant } tant
 * qu'il mène, sinon null. Il peut répondre deux fois, puis il abandonne.
 */
export function concurrent(m, o) {
  const j = m.joueurs.get(o.joueurId),
    cible = prixDeVente(m, j);
  if (o.rival === undefined) {
    const R = generateur(m.graine, o.id, o.joueurId, 'concurrent');
    o.rival = null;
    if (m.horizon(m.moi).ouvert && R() < 0.4) {
      const [x] = rivauxPour(m, j, [], R, { minimum: Math.round(cible * 0.82), n: 10 });
      if (x)
        o.rival = {
          ...{ clubId: x.club.id, max: x.max, tours: 0 },
          montant: Math.min(x.max, arrondirMontant(cible * (0.84 + R() * 0.14))),
        };
    }
  }
  const r = o.rival;
  if (!r || r.abandon) return null;
  const club = m.clubs.get(r.clubId);
  if (r.max > disponible(club.fin) || !m.horizon(club.id).ouvert) return ((r.abandon = true), null);
  if (r.montant >= o.montant) return r;
  if (r.tours < 2 && r.max > o.montant * 1.01) {
    r.tours++;
    r.montant = pas(o.montant, r.max, 0.03);
    return r;
  }
  r.abandon = true;
  return null;
}
/** Nous n'avons pas conclu : le concurrent peut aller au bout. Rend vrai si le joueur a signé chez lui. */
export function concurrentConclut(m, o) {
  const r = o.rival,
    j = m.joueurs.get(o.joueurId);
  if (!r || r.abandon || r.fini || !j?.clubId || j.clubId !== o.clubId || j.pret) return false;
  r.fini = true;
  if (r.montant < prixDeVente(m, j) * 0.9 || !m.horizon(r.clubId).ouvert) return false;
  return conclureAchat(m, m.clubs.get(r.clubId), j, r.montant);
}

/* ---------- Notre vente : faire monter les enchères ---------- */
/** Meilleure offre concurrente pour ce joueur, au-dessus de celle de `o`. */
export function mieuxPlace(m, o) {
  return (
    m.dossiers
      .filter(
        (x) =>
          x !== o &&
          x.sens === 'recue' &&
          x.joueurId === o.joueurId &&
          x.type === 'Achat' &&
          ['attente', 'contre'].includes(x.statut) &&
          x.montant >= o.montant,
      )
      .sort((a, b) => b.montant - a.montant)[0] ?? null
  );
}
/** Le club relancé répond : une offre au-dessus de la concurrence, ou null s'il abandonne. Son plafond monte à peine. */
export function surenchere(m, o, rival) {
  const c = m.clubs.get(o.clubId),
    R = generateur(m.graine, o.id, o.encheres, 'enchere'),
    max = Math.min(
      disponible(c.fin) + (o.reserve ?? 0),
      Math.round((o.max ?? o.montant * 1.15) * (o.encheres === 1 ? 1.03 : 1)),
    );
  if (max <= rival) return null;
  const montant = Math.min(max, Math.max(rival + 1e7, pas(rival, max, 0.015 + R() * 0.045)));
  o.max = max;
  return montant > rival ? montant : null;
}
