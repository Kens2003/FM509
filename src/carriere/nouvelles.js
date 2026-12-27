/**
 * Les nouvelles des compétitions : résultats et classement après une journée qui compte, finales et titres. Chaque
 * nouvelle reste dans la messagerie ; l'interface regroupe celles qui se suivent dans une seule fenêtre. Aucun accès à la
 * page.
 */
import * as vie from './vie.js';

/** Notre championnat : une journée sur cinq, puis chacune des trois dernières. */
const RYTHME = 5,
  FIN = 3,
  RENCONTRES = 10;
const poster = (m, comp, { objet, corps, matchs = [], fort = true }) =>
  vie.poster(m, {
    ...{ type: 'match', de: 'Salle de presse', lien: `competition/${comp}`, lu: true, objet, corps },
    ...{ cle: `${objet}-${m.annee}`, nouvelle: { comp, matchs, fort } },
    evenement: { genre: 'competition', niveau: 'lecture' },
  });
const complete = (l) => l.length > 0 && l.every((x) => x.score);
/** Rencontres à montrer : la nôtre d'abord, puis celles des clubs les plus forts. */
const choisir = (m, l) => {
  const force = (x) => (m.clubs.get(x.dom)?.niveau ?? 0) + (m.clubs.get(x.ext)?.niveau ?? 0),
    nous = (x) => ([x.dom, x.ext].includes(m.moi) ? 1 : 0);
  return [...l]
    .sort((a, b) => nous(b) - nous(a) || force(b) - force(a))
    .slice(0, RENCONTRES)
    .map((x) => x.id);
};
/** `joues` : les rencontres du jour, scores connus. */
export function apresJournee(m, joues) {
  const c = m.moi && m.clubs.get(m.moi);
  if (!c?.ligue || !joues.length) return;
  const notre = joues.find((x) => x.comp === c.ligue);
  if (notre) {
    const l = m.saison.championnats.get(c.ligue).matchs,
      jour = l.filter((x) => x.journee === notre.journee),
      total = m.edition(c.ligue).nombreJournees,
      n = notre.journee;
    if (complete(jour) && (n % RYTHME === 0 || n > total - FIN))
      poster(m, c.ligue, {
        objet: `${m.base.championnats.get(c.ligue).nomCourt} : ${n}e journée`,
        corps: [
          n === total
            ? 'Dernière journée : tout est joué.'
            : `Il reste ${total - n} journée${total - n > 1 ? 's' : ''}.`,
        ],
        matchs: choisir(m, jour),
      });
  }
  /* Ligue des champions, et la coupe d'Europe que nous jouons */
  for (const id of ['UCL', 'UEL', 'UECL']) {
    const e = m.epreuves[id];
    if (!e || (id !== 'UCL' && !e.clubs.includes(m.moi))) continue;
    const x = joues.find((y) => y.comp === id);
    if (!x || (x.tour && x.tour.startsWith('Finale'))) continue;
    const l = m.saison.autres.filter((y) => y.comp === id && y.journee === x.journee);
    if (!complete(l)) continue;
    poster(m, id, {
      objet: `${e.nom} : ${x.tour ? x.tour.toLowerCase() : `${x.journee === 1 ? '1re' : `${x.journee}e`} journée`}${x.manche ? `, ${x.manche === 1 ? 'aller' : 'retour'}` : ''}`,
      corps: [x.tour ? 'Les résultats de ce tour.' : 'Les résultats de la phase de ligue et le classement.'],
      matchs: choisir(m, l),
    });
  }
}
/** Une finale vient de se jouer. */
export function sacre(m, e) {
  if (!m.moi || !e.vainqueur || e.vainqueur === m.moi) return;
  const chezNous = e.pays === m.clubs.get(m.moi)?.pays;
  /* coupes d'Europe, coupes de notre pays et grandes coupes nationales ; barrages et supercoupes des autres : non */
  if (e.type !== 'europe' && !chezNous && !/^K-[A-Z]+$/.test(e.id)) return;
  const finale = m.saison.autres.filter((x) => x.comp === e.id && x.score).at(-1);
  poster(m, e.id, {
    objet: `${e.nom} : ${m.clubs.get(e.vainqueur).nom} vainqueur`,
    corps: [`[[c:${e.vainqueur}]] remporte la finale${e.finaliste ? ` face à [[c:${e.finaliste}]]` : ''}.`],
    matchs: finale ? [finale.id] : [],
  });
}
/** Un championnat vient de livrer son champion. */
export function champion(m, ligue, clubId, reste) {
  if (!m.moi) return;
  const { nomCourt, niveau } = m.base.championnats.get(ligue);
  if (niveau !== 1 && ligue !== m.clubs.get(m.moi)?.ligue) return;
  poster(m, ligue, {
    objet: `${nomCourt} : ${m.clubs.get(clubId).nom} champion`,
    corps: [
      `[[c:${clubId}]] ne peut plus être rejoint${reste ? `, à ${reste} match${reste > 1 ? 's' : ''} de la fin` : ''}.`,
    ],
  });
}
