/**
 * Les nouvelles du football qui nous entoure, une seule fois chacune : titres acquis, tour des championnats au fil du
 * mois, rapport de nos recruteurs. Aucun accès à la page.
 */
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { titreAcquis } from './pronostics.js';
import { classementDe } from './saisons.js';
import { rapport } from './recruteur.js';
import * as nouvelles from './nouvelles.js';
import * as vie from './vie.js';

const lundi = (d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 1;
/** Un titre s'annonce le jour où plus aucun calcul ne peut l'empêcher, jamais deux fois. */
function titres(m) {
  const mois = m.date.slice(5, 7);
  if (!['03', '04', '05', '06'].includes(mois)) return;
  for (const ligue of Object.keys(m.divisions)) {
    if (m.journal.some((x) => x.type === 'titre' && x.ligue === ligue && x.annee === m.annee)) continue;
    const id = titreAcquis(m, ligue);
    if (!id) continue;
    m.journal.push({ date: m.date, type: 'titre', ligue, annee: m.annee, clubId: id });
    const { nomCourt: nom } = m.base.championnats.get(ligue),
      c = m.clubs.get(id),
      reste = m.saison.championnats.get(ligue).matchs.filter((x) => !x.score && [x.dom, x.ext].includes(id)).length;
    vie.publier(m, {
      ...{ categorie: 'Championnat', clubs: [id] },
      titre: `${c.nom} est champion : ${nom}`,
      resume: reste
        ? `Le titre est acquis à ${reste} match${reste > 1 ? 's' : ''} de la fin.`
        : 'Le titre s’est joué jusqu’au bout.',
      corps: [`[[c:${id}]] ne peut plus être rejoint et remporte la compétition.`],
    });
    nouvelles.champion(m, ligue, id, reste);
  }
}
/** Meilleurs buteurs et passeurs d'un championnat sur une période. */
function meilleurs(m, ligue, depuis) {
  const buts = new Map(),
    passes = new Map(),
    plus = (t, id) => id && t.set(id, (t.get(id) ?? 0) + 1);
  for (const x of m.saison.championnats.get(ligue).matchs) {
    if (!x.score || x.date < depuis || x.date >= m.date) continue;
    for (const g of m.saison.compteRendu(
      x,
      () => ({ nom: '', num: 0 }),
      () => '',
    ).buts) {
      if (g.csc) continue;
      plus(buts, g.id);
      plus(passes, g.passeurId);
    }
  }
  const un = (t) => [...t].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? null;
  return { buteur: un(buts), passeur: un(passes) };
}
/** Un championnat étranger tous les trois jours : chacun a sa date dans le mois, aucun n'arrive en paquet. */
function tourDesChampionnats(m) {
  const jour = +m.date.slice(8),
    ligues = Object.keys(m.divisions).filter((l) => m.base.championnats.get(l).niveau === 1),
    mienne = m.clubs.get(m.moi).ligue,
    ligue = jour === 1 ? mienne : ligues.filter((l) => l !== mienne)[(jour - 4) / 4];
  if (!ligue || (jour !== 1 && jour % 4)) return;
  const cl = classementDe(m, ligue);
  if (!cl[0].mj || cl.every((x) => x.mj >= m.edition(ligue).nombreJournees)) return;
  const { buteur, passeur } = meilleurs(m, ligue, ajouterJours(m.date, -30));
  if (!buteur) return;
  vie.poster(m, {
    ...{
      type: 'staff',
      de: 'Analyste',
      lien: `competition/${ligue}`,
      cle: `tour-${ligue}-${m.date.slice(0, 7)}`,
      lu: ligue !== mienne,
      nouvelle: { comp: ligue, matchs: [], fort: false },
      evenement: { genre: 'competition', niveau: 'lecture' },
    },
    objet: `Le mois en ${m.base.championnats.get(ligue).nomCourt}`,
    corps: [
      `En tête : ${cl
        .slice(0, 3)
        .map((x) => `[[c:${x.clubId}]] (${x.pts})`)
        .join(', ')}.`,
      `Buteur du mois : [[j:${buteur[0]}]], ${buteur[1]} but${buteur[1] > 1 ? 's' : ''}.${passeur ? ` Passeur du mois : [[j:${passeur[0]}]], ${passeur[1]} passe${passeur[1] > 1 ? 's' : ''} décisive${passeur[1] > 1 ? 's' : ''}.` : ''}`,
    ],
  });
}
/** Chaque semaine quand le marché est ouvert, chaque mois sinon ; aucun message quand il n'y a rien à dire. */
function recruteurs(m) {
  const h = m.horizon(m.moi);
  if (h.ouvert ? !lundi(m.date) : !m.date.endsWith('-15')) return;
  const deja = (m.vusRecruteur ?? []).filter((x) => joursEntre(x.date, m.date) < 60),
    l = rapport(m, new Set(deja.map((x) => x.id))).slice(0, 5);
  if (l.length < 3) return;
  m.vusRecruteur = [...deja, ...l.map((x) => ({ id: x.joueurId, date: m.date }))];
  vie.poster(m, {
    ...{
      type: 'staff',
      de: 'Recruteur en chef',
      lien: 'transferts?onglet=rapports',
      objet: `${l.length} joueurs à regarder`,
    },
    corps: l.map((x) => `[[j:${x.joueurId}]] : ${x.raison}.`),
  });
}
export function jour(m) {
  titres(m);
  if (!m.moi) return;
  tourDesChampionnats(m);
  recruteurs(m);
}
