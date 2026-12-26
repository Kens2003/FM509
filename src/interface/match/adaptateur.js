/** Prépare un club de l'interface pour le moteur de match, sans rien changer au moteur. */
import { FRANCE } from '../../donnees/equipes/france.js';
import { notesMoteur, traits } from '../../donnees/adaptateurs/adaptateurMoteur.js';
import { VERS_MOTEUR } from '../../donnees/configuration/postes.js';
import { replier, CLES_ATTRIBUTS } from '../../donnees/configuration/attributs.js';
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
/** Douze remplaçants : un gardien, un joueur par poste, puis les meilleurs restants. */
export function bancDeMatch(compo, joueurDe, n = 12) {
  const valeur = (j) => j.niveau ?? Math.log10(j.valeur || 1) * 10,
    libres = compo.banc
      .map(joueurDe)
      .filter((j) => j && !j.blessure && !j.suspendu)
      .sort((a, b) => valeur(b) - valeur(a)),
    r = [];
  for (const poste of ['G', 'DC', 'MC', 'BU', 'DD', 'DG', 'MDC', 'MOC', 'AD', 'AG']) {
    const j = libres.find((x) => !r.includes(x) && (x.poste === poste || x.autresPostes?.includes(poste)));
    if (j) r.push(j);
  }
  for (const j of libres) if (r.length < n && j.poste !== 'G' && !r.includes(j)) r.push(j);
  return r.slice(0, n);
}
/**
 * Notre équipe avec les notes de la base : le onze, le banc et les consignes du joueur remplacent le choix automatique.
 * `base` est l'équipe préparée par l'adaptateur de la base ; `origines` : Map identifiant → fiche de la base.
 */
export function equipeChoisie(base, compo, joueurDe, origines) {
  const tit = compo.xi.map(joueurDe);
  if (tit.length !== 11 || tit.some((j) => !j)) throw new Error('La composition est incomplète.');
  const parPlace = affecter(
      tit,
      PLACES.map(([, poste]) => ({ poste })),
    ).map(joueurDe),
    banc = bancDeMatch(compo, joueurDe),
    feuille = [...parPlace, ...banc],
    pris = new Set();
  const nom = (j) => (feuille.filter((x) => x.court === j.court).length === 1 ? j.court : j.nom);
  const numero = (j) => {
    let n = j.numero;
    if (!n || pris.has(n)) for (n = 30; pris.has(n) || feuille.some((x) => x.numero === n);) n++;
    pris.add(n);
    return n;
  };
  const fiche = (j, slot, place, gardien) => {
    const o = origines.get(j.id),
      notes = replier(o.caracteristiques),
      pied = o.identite.piedFort ?? (['DG', 'MG'].includes(j.poste) ? 'G' : 'D');
    return {
      slot,
      num: numero(j),
      name: nom(j),
      a: notesMoteur(notes, gardien ? 'GK' : 'CM', pied),
      tr: traits(notes, place, j.id),
      ref: j.id,
    };
  };
  const tireur = joueurDe(compo.tireurs?.penalties?.[0]),
    penalty = (j) => replier(origines.get(j.id).caracteristiques)[CLES_ATTRIBUTS.indexOf('penaltys')];
  return {
    ...base,
    tireur: nom(
      tireur && tit.includes(tireur) ? tireur : parPlace.slice(1).reduce((a, b) => (penalty(b) > penalty(a) ? b : a)),
    ),
    plan: planDepuis(compo.consignes),
    xi: parPlace.map((j, i) => fiche(j, PLACES[i][0], PLACES[i][0], !i)),
    bench: banc.map((j) => {
      const p = origines.get(j.id).profilSportif,
        slots = [...new Set([p.postePrincipal, ...(p.postesSecondaires ?? [])].flatMap((x) => VERS_MOTEUR[x] ?? []))];
      return fiche(j, slots.join(' '), slots[0], j.poste === 'G');
    }),
  };
}
export function versMoteur(club, compo, joueurDe, consignes, tenue) {
  const tit = compo.xi.map(joueurDe),
    places = PLACES.map(([, poste]) => ({ poste }));
  if (tit.some((j) => !j) || tit.length !== 11) throw new Error('La composition est incomplète.');
  const parPlace = affecter(tit, places).map(joueurDe);
  const banc = bancDeMatch(compo, joueurDe);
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
    refs = equipes.map((e) => new Map([...e.xi, ...e.bench].map((f) => [f.name, f.ref ?? f.tr?.cle ?? null])));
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
