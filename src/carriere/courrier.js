/**
 * Le courrier du directeur sportif : ce qui bouge chez les joueurs suivis, et les prêts possibles pour nos jeunes qui ne
 * jouent pas. Un seul message regroupe tout ; quand il n'y a rien d'utile, il attend. Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { destinations } from './negociations.js';
import { ageDe, valeurDe } from './joueurs.js';
import { euros, poster } from './vie.js';

/** Un même fait n'est pas répété avant ce délai, en jours. */
const SILENCE = 120,
  LIGNES = 4;
const lundi = (d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 1;

/** Ce qui rend un joueur suivi plus accessible aujourd'hui, ou null. Seulement des faits publics. */
export function occasion(m, j) {
  const club = j.clubId && m.clubs.get(j.clubId);
  if (j.retraite || j.clubId === m.moi || j.pret) return null;
  if (!club) return { fait: 'libre', texte: 'est libre, sans indemnité à payer', action: 'proposez-lui un contrat' };
  if (j.liste)
    return {
      fait: 'liste',
      texte: `est à vendre à [[c:${club.id}]], valeur ${euros(valeurDe(j, m.date))}`,
      action: 'faites une offre',
    };
  const reste = j.contrat ? joursEntre(m.date, j.contrat.fin) : 999;
  if (reste > 0 && reste <= 183)
    return {
      fait: 'contrat',
      texte: `arrive en fin de contrat à [[c:${club.id}]] dans ${Math.max(1, Math.round(reste / 30))} mois`,
      action: 'il peut déjà s’engager pour la saison prochaine',
    };
  if (j.matchsEquipe >= 10 && j.minutes < 90 * j.matchsEquipe * 0.2 && !j.blessure)
    return {
      fait: 'banc',
      texte: `joue peu à [[c:${club.id}]]`,
      action: 'un prêt ou une offre mesurée peut l’intéresser',
    };
  return null;
}
/** Nos jeunes qui gagneraient à jouer ailleurs, avec le club prêt à les accueillir. */
function prets(m) {
  if (!m.horizon(m.moi).ouvert) return [];
  return m
    .effectif(m.moi)
    .filter((j) => !j.pret && !j.blessure && ageDe(j, m.date) <= 22 && j.poste !== 'GK')
    .filter((j) => (j.matchsEquipe >= 8 ? j.minutes < 90 * j.matchsEquipe * 0.25 : j.contrat?.statut === 'espoir'))
    .slice(0, 6)
    .flatMap((j) => {
      const [d] = destinations(m, j.id, 1);
      return d
        ? [
            {
              ...{ joueurId: j.id, clubId: m.moi, fait: 'pret' },
              texte: `[[j:${j.id}]] (accueil possible : [[c:${d.clubId}]])`,
            },
          ]
        : [];
    });
}
export function jour(m) {
  const h = m.moi && m.horizon(m.moi);
  if (!h || !m.clubs.get(m.moi).ligue || (h.ouvert ? !lundi(m.date) : !m.date.endsWith('-20'))) return;
  m.courrier = Object.fromEntries(Object.entries(m.courrier).filter(([, d]) => joursEntre(d, m.date) < SILENCE));
  const neuf = (x) => !m.courrier[`${x.joueurId}|${x.fait}`],
    suivis = Object.keys(m.suivis).flatMap((id) => {
      const j = m.joueurs.get(id),
        o = j && occasion(m, j);
      return o
        ? [
            {
              ...{ joueurId: id, clubId: j.clubId, fait: o.fait },
              texte: `[[j:${id}]] ${o.texte}. À faire : ${o.action}.`,
            },
          ]
        : [];
    }),
    l = [...suivis.filter(neuf), ...prets(m).filter(neuf)].slice(0, LIGNES);
  if (!l.length) return;
  const jeunes = l.filter((x) => x.fait === 'pret');
  for (const x of l) m.courrier[`${x.joueurId}|${x.fait}`] = m.date;
  poster(m, {
    ...{ type: 'staff', de: 'Directeur sportif', lien: 'transferts' },
    objet: l.length > 1 ? `${l.length} dossiers à regarder` : 'Un dossier à regarder',
    corps: [
      ...l.filter((x) => x.fait !== 'pret').map((x) => x.texte),
      ...(jeunes.length
        ? [
            `${jeunes.length > 1 ? 'Ces jeunes jouent peu et ont un club prêt à les accueillir' : 'Ce jeune joue peu et a un club prêt à l’accueillir'} : ${jeunes.map((x) => x.texte).join(', ')}. À faire : ouvrez ${jeunes.length > 1 ? 'leur' : 'sa'} fiche, puis « Prêter ».`,
          ]
        : []),
    ],
    cibles: l.map(({ joueurId, clubId }) => ({ joueurId, clubId })),
  });
}
/** Cibles d'un message qui ne sont plus dans la situation décrite : [{ joueurId, clubId }] avec le club du jour. */
export const perimees = (m, cibles = []) =>
  cibles.flatMap(({ joueurId, clubId }) => {
    const j = m.joueurs.get(joueurId);
    return !j || j.retraite || j.clubId !== clubId ? [{ joueurId, clubId: j?.clubId ?? null }] : [];
  });
