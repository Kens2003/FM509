/**
 * Ce que l'extérieur pense du manager : médias, supporters, image. Valeurs de 0 à 100, qui reviennent lentement vers
 * l'équilibre. La relation avec un joueur va de -20 à 20. Aucun accès à la page.
 */
const borner = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(v * 10) / 10));
export const presseNeuve = () => ({
  ...{ medias: 50, supporters: 55, image: 50 },
  /* joueur → -20 à 20 ; entraîneur piqué → intensité ; joueur blessé → date */
  ...{ joueurs: {}, rivaux: {}, blesses: {} },
  ...{ memoire: [], recents: [], entretiens: [], arrivee: null, dernier: null },
});
export const ecartSupporters = (m) => m.presse.supporters - 55;
export function changer(m, quoi, n) {
  if (!n) return;
  /* plus un avis est tranché, plus il est difficile de le pousser encore dans le même sens */
  const v = m.presse[quoi],
    place = n > 0 ? (100 - v) / 50 : v / 50;
  m.presse[quoi] = borner(v + n * Math.min(1, place) ** 1.5);
}
export function changerJoueur(m, id, n) {
  if (!n || !id) return;
  const v = borner((m.presse.joueurs[id] ?? 0) + n, -20, 20);
  if (Math.abs(v) < 0.5) delete m.presse.joueurs[id];
  else m.presse.joueurs[id] = v;
}
export const relationAvec = (m, id) => m.presse?.joueurs[id] ?? 0;
/** Une fois par mois, chaque avis se rapproche de l'équilibre et les petits souvenirs s'effacent. */
export function oublier(m) {
  const p = m.presse;
  p.medias = borner(p.medias + (50 - p.medias) * 0.2);
  p.image = borner(p.image + (50 - p.image) * 0.12);
  p.supporters = borner(p.supporters + (55 - p.supporters) * 0.18);
  for (const id of Object.keys(p.joueurs)) changerJoueur(m, id, -Math.sign(p.joueurs[id]) * 1.2);
  for (const id of Object.keys(p.rivaux)) if ((p.rivaux[id] -= 0.25) <= 0) delete p.rivaux[id];
  for (const id of Object.keys(p.blesses)) if (m.joueurs.get(id)?.clubId !== m.moi) delete p.blesses[id];
}
/** Un résultat pèse sur les supporters : davantage s'il est large, s'il surprend ou si le rival est en face. */
export function ambianceDuMatch(m, x) {
  const chez = x.dom === m.moi,
    [a, b] = chez ? x.score : [x.score[1], x.score[0]],
    c = m.clubs.get(m.moi),
    adv = m.clubs.get(chez ? x.ext : x.dom),
    ecart = Math.max(-1, Math.min(1, ((adv?.niveau ?? c.niveau) - c.niveau) / 10)),
    derby = c.rivaux.includes(adv?.id) ? 1.8 : 1;
  let n = a > b ? 1.3 + ecart : a < b ? -1.5 + ecart : ecart * 0.8;
  if (Math.abs(a - b) >= 3) n *= 1.5;
  if (x.tour === 'Finale' && x.neutre) n *= 2.5;
  changer(m, 'supporters', n * derby);
}
const MOTS = {
  medias: [
    [70, 'Très bonnes'],
    [56, 'Bonnes'],
    [42, 'Correctes'],
    [28, 'Tendues'],
    [0, 'Mauvaises'],
  ],
  supporters: [
    [78, 'Conquis'],
    [60, 'Derrière vous'],
    [45, 'Partagés'],
    [30, 'Mécontents'],
    [0, 'Hostiles'],
  ],
  image: [
    [70, 'Très respectée'],
    [56, 'Bonne'],
    [42, 'Neutre'],
    [28, 'Discutée'],
    [0, 'Abîmée'],
  ],
};
export const motDe = (quoi, v) => MOTS[quoi].find(([s]) => v >= s)[1];
