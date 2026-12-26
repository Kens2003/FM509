/** Prépare un club de l'interface pour le moteur de match, sans rien changer au moteur. */
import { FRANCE } from '../../donnees/equipes/france.js';
import { FORMATIONS } from '../tactique/formations.js';
import { affecter, CONSIGNES } from '../tactique/composition.js';

/** Places du moteur et postes équivalents dans l'interface. */
const PLACES = [
  ['GK', 'G'],
  ['RB', 'DD'],
  ['RCB', 'DC'],
  ['LCB', 'DC'],
  ['LB', 'DG'],
  ['DM', 'MDC'],
  ['CM', 'MC'],
  ['RW', 'AD'],
  ['AM', 'MOC'],
  ['LW', 'AG'],
  ['ST', 'BU'],
];
const REMPLACE = {
  G: 'GK',
  DD: 'RB',
  DC: 'RCB LCB',
  DG: 'LB',
  MDC: 'DM CM',
  MC: 'CM DM',
  MD: 'RW',
  MG: 'LW',
  MOC: 'AM CM',
  AD: 'RW LW',
  AG: 'LW RW',
  BU: 'ST',
};
const entre = (v, a, b) => a + ((b - a) * v) / 100;
/** Les consignes reprennent les réglages d'équipe que le moteur connaît déjà. */
export function planDepuis(consignes = CONSIGNES) {
  const c = { ...CONSIGNES, ...consignes },
    p = structuredClone(FRANCE.plan),
    l = entre(c.largeur, 0.86, 1.14);
  p.vertical = entre(c.rythme, 0.95, 1.23);
  p.counterPress = entre(c.pressing, 0, 4);
  p.pressH = entre(c.hauteur, 50, 72);
  p.maxLine = entre(c.hauteur, 37, 47);
  p.keep = entre(c.risque, 0.023, 0.017);
  for (const poste of Object.values(p.off)) poste[1] = Math.max(6, Math.min(62, 34 + (poste[1] - 34) * l));
  return p;
}
const sur20 = (v) => String(Math.max(5, Math.min(20, Math.round(v / 5))));
function fiche(j, slot) {
  const a = j.attributs,
    v = (g, k) => sur20(a[g][k]);
  const pied = { Droit: 'D', Gauche: 'G', 'Les deux': 'B' }[j.pied] || 'D';
  const t =
    j.poste === 'G'
      ? ['GK', v('technique', 'Réflexes'), v('mental', 'Placement'), v('technique', 'Passe'), pied]
      : [
          v('physique', 'Vitesse'),
          v('physique', 'Accélération'),
          v('physique', 'Endurance'),
          v('technique', 'Passe'),
          v('mental', 'Vision'),
          v('technique', 'Contrôle'),
          v('technique', 'Dribble'),
          v('technique', 'Finition'),
          v('technique', 'Tir de loin'),
          v('technique', 'Tête'),
          v('technique', 'Tacle'),
          pied,
        ];
  return { slot, num: j.numero, name: j.court, a: t, tr: {}, ref: j.id };
}
export function versMoteur(club, compo, joueurDe, consignes, tenue) {
  const tit = compo.xi.map(joueurDe),
    places = PLACES.map(([, poste]) => ({ poste }));
  if (tit.some((j) => !j) || tit.length !== 11) throw new Error('La composition est incomplète.');
  const parPlace = affecter(tit, places).map(joueurDe);
  const banc = compo.banc
    .map(joueurDe)
    .filter((j) => j && !j.blessure && !j.suspendu)
    .slice(0, 12);
  const tireur = joueurDe(compo.tireurs?.penalties?.[0]);
  const t = tenue || club.tenue;
  const libre = [...tit]
    .filter((j) => j.poste !== 'G')
    .sort((a, b) => b.attributs.technique.Finition - a.attributs.technique.Finition)[0];
  return {
    name: club.nom,
    code: club.code,
    article: club.nom,
    tireur: (tireur && tit.includes(tireur) ? tireur : libre || tit[0]).court,
    couleurs: {
      maillot: t.principale,
      numero: t.numero || (t.principale === '#ffffff' ? '#111111' : '#ffffff'),
      gardien: '#3f4a5a',
      numeroGardien: '#ffffff',
    },
    plan: planDepuis(consignes),
    xi: parPlace.map((j, i) => fiche(j, PLACES[i][0])),
    bench: banc.map((j) => fiche(j, REMPLACE[j.poste])),
  };
}
export const formationConnue = (f) => Boolean(FORMATIONS[f]);

/** Compte rendu lisible par les écrans, tiré du bilan du moteur sans recalcul. */
export function compteRendu(m, equipes) {
  const s = m.summary(),
    refs = equipes.map((e) => new Map([...e.xi, ...e.bench].map((f) => [f.name, f.ref ?? null])));
  return {
    score: [...s.score],
    homme: s.best
      ? { camp: s.best.team, nom: s.best.name, id: refs[s.best.team].get(s.best.name) ?? null, note: s.best.rating }
      : null,
    buts: s.goals.map((g) => ({
      min: g.min,
      camp: g.team,
      nom: g.name,
      id: refs[g.own ? 1 - g.team : g.team].get(g.name) ?? null,
      pen: Boolean(g.pen),
      csc: Boolean(g.own),
    })),
    faits: m.events.map((e) => ({ min: e.min, type: e.type, camp: e.team, texte: e.text })),
    equipes: s.teams.map((t, i) => ({
      nom: t.name,
      stats: {
        possession: t.stats.possPct,
        tirs: t.stats.shot,
        cadres: t.stats.on,
        xg: t.stats.xg,
        passes: t.stats.pass,
        reussies: t.stats.ok,
        corners: t.stats.corner,
        horsJeu: t.stats.off,
        fautes: t.stats.foul,
        jaunes: t.stats.yellow,
        rouges: t.stats.red,
      },
      joueurs: t.players.map((p) => ({
        id: refs[i].get(p.name) ?? null,
        nom: p.name,
        num: p.num,
        note: p.rating,
        debut: p.s.min0,
        fin: p.s.min1,
        buts: p.s.goal,
        passesD: p.s.assist,
        tirs: p.s.shot,
        passes: p.s.pass,
        reussies: p.s.ok,
        jaunes: p.yellow,
        rouge: Boolean(p.red),
      })),
    })),
  };
}
