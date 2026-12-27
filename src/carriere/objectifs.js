/** Attentes de la direction, déduites de la situation réelle du club. Aucun accès à la page. */
import { classementDe } from './saisons.js';
import { rangAttendu } from './banc.js';

const ORDINAL = (n) => (n === 1 ? 'première place' : `${n}e place ou mieux`);
/** Objectifs fixés au 1er juillet, gardés tels quels toute la saison. */
export function fixerObjectifs(m) {
  const c = m.clubs.get(m.moi);
  if (!c?.ligue) return (m.objectifs = null);
  const n = m.divisions[c.ligue].length,
    attendu = rangAttendu(m, c.id),
    vise = attendu <= 2 ? attendu : Math.min(n - 3, attendu + 2),
    europe = m.europeDe(c.id);
  m.objectifs = { annee: m.annee, clubId: c.id, ligue: c.ligue, vise, europe, coupe: `K-${c.pays}` };
}
export function lireObjectifs(m) {
  const o = m.objectifs;
  if (!o || o.annee !== m.annee || o.clubId !== m.moi) return [];
  const cl = classementDe(m, o.ligue),
    x = cl.find((y) => y.clubId === m.moi),
    fini = m.saison.championnats.get(o.ligue).matchs.every((y) => y.score),
    r = [
      {
        ...{ id: 'ob1', nom: `Championnat : ${ORDINAL(o.vise)}`, importance: 'Essentiel', comp: o.ligue },
        echeance: m.saison.championnats.get(o.ligue).matchs.reduce((d, y) => (y.date > d ? y.date : d), ''),
        statut: !x.mj ? null : x.place <= o.vise ? (fini ? 'atteint' : 'bonnevoie') : fini ? 'manque' : 'surveiller',
        detail: x.mj ? `Place actuelle : ${x.place} sur ${cl.length}.` : 'Le championnat n’a pas commencé.',
      },
    ];
  const parcours = (id, nom, tours) => {
    const e = m.epreuves[id];
    if (!e?.clubs.includes(m.moi)) return;
    const l = m.saison.autres.filter((y) => y.comp === id && (y.dom === m.moi || y.ext === m.moi)),
      atteint = l.some((y) => y.tour && tours.some((t) => y.tour.startsWith(t))),
      /* éliminé : plus aucun match à venir alors que l'épreuve continue sans nous */
      dehors =
        l.length > 0 &&
        l.every((y) => y.score) &&
        m.saison.autres.some((y) => y.comp === id && y.journee > l.at(-1).journee);
    r.push({
      ...{ id: `ob-${id}`, nom, importance: 'Important', echeance: `${m.annee + 1}-05-31`, comp: id },
      statut: atteint ? 'atteint' : dehors || e.vainqueur ? 'manque' : l.some((y) => y.score) ? 'bonnevoie' : null,
      detail: l.length
        ? `Dernier tour : ${(l.at(-1).tour ?? 'phase de ligue').toLowerCase()}.`
        : 'Pas encore commencé.',
    });
  };
  if (o.europe)
    parcours(o.europe, 'Atteindre les huitièmes de finale européens', ['Huitièmes', 'Quarts', 'Demi', 'Finale']);
  parcours(o.coupe, 'Atteindre les quarts de finale de la coupe', ['Quarts', 'Demi', 'Finale']);
  const f = m.clubs.get(m.moi).fin,
    masse = m.masse(m.moi);
  r.push({
    ...{ id: 'ob9', nom: 'Respecter le plafond de masse salariale', importance: 'Important', comp: null },
    ...{ echeance: m.finSaison(), statut: masse <= f.plafond ? 'bonnevoie' : 'surveiller' },
    detail: `Nous utilisons ${Math.round((100 * masse) / f.plafond)} % du plafond.`,
  });
  return r;
}
