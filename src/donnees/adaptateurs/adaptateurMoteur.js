/**
 * Seul point de passage entre la base (notes sur 100) et le moteur de match (notes sur 20).
 * Quand le moteur passera sur 100, il suffira de changer ce fichier.
 *
 * Conversion : note du moteur = note sur 100 / 5, sans arrondi. Les réglages du moteur (seuils à 12, 14, 15, 17…)
 * ont été établis avec la France et le Brésil, dont les points forts valent 16 à 19, soit 80 à 95 sur 100.
 */
import { CLES_ATTRIBUTS, replier } from '../configuration/attributs.js';
import { ROLE_OFFENSIF } from '../configuration/references.js';
import {
  EMPLACEMENTS_MOTEUR,
  MAITRISE_GARDIEN,
  MAITRISE_PLANCHER,
  VERS_MOTEUR,
  maitrises,
} from '../configuration/postes.js';
import { qualitePoste } from '../services/calculNiveau.js';
import { effetsDe, habitudesDe } from '../../tactique/traits.js';

export const DIVISEUR = 5;
export const vers20 = (note) => Math.round((note / DIVISEUR) * 100) / 100;
export const vers100 = (note) => Math.round(note * DIVISEUR);

/** Ancienne caractéristique du moteur → attributs de la base et leurs poids. */
export const CORRESPONDANCE = {
  vit: { vitesse: 1 },
  acc: { acceleration: 0.7, explosivite: 0.3 },
  end: { endurance: 1 },
  pas: { passesCourtes: 0.6, passesLongues: 0.4 },
  vis: { vision: 0.6, decision: 0.2, anticipation: 0.2 },
  tec: { technique: 0.5, controle: 0.5 },
  dri: { dribble: 0.8, agilite: 0.2 },
  tir: { finition: 0.75, sangFroid: 0.15, puissanceFrappe: 0.1 },
  loin: { tirsLoin: 0.7, puissanceFrappe: 0.3 },
  tete: { tete: 0.7, detente: 0.3 },
  def: { taclesDebout: 0.3, marquage: 0.25, interceptions: 0.25, placementDefensif: 0.2 },
};
export const CORRESPONDANCE_GARDIEN = {
  reflexes: { reflexes: 0.45, placement: 0.3, plongeon: 0.25 },
  sorties: { sortiesAeriennes: 0.5, unContreUn: 0.3, sortiesHorsSurface: 0.2 },
  pied: { jeuPied: 0.6, degagement: 0.4 },
};
const RANG = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));
const combiner = (notes, poids) => Object.entries(poids).reduce((s, [c, w]) => s + notes[RANG[c]] * w, 0);

/** Notes du moteur, au format de src/donnees/joueur.js. */
export function notesMoteur(notes, poste, pied) {
  const table = poste === 'GK' ? CORRESPONDANCE_GARDIEN : CORRESPONDANCE,
    v = Object.values(table).map((poids) => vers20(combiner(notes, poids)));
  return poste === 'GK' ? ['GK', ...v, pied] : [...v, pied];
}

/** Qualités d'un geste précis, sur 20 : frappes de volée, effet, coups de pied arrêtés, centres, détente. */
export const gestesPrecis = (notes) =>
  Object.fromEntries(
    Object.entries({
      volee: { volees: 1 },
      effet: { effet: 1 },
      cf: { coupsFrancs: 0.75, effet: 0.25 },
      pen: { penaltys: 0.75, sangFroid: 0.25 },
      corner: { corners: 0.7, centres: 0.3 },
      centre: { centres: 1 },
      detente: { detente: 1 },
    }).map(([k, poids]) => [k, vers20(combiner(notes, poids))]),
  );

/**
 * Petites habitudes du moteur, déduites des points forts. Aucun nom, aucun club : seulement les notes. `profil` :
 * { poste, annee, acquis } ajoute les caractéristiques de jeu du joueur (src/tactique/traits.js) ; `secondaires` place un
 * avant-centre qui vient d'une aile un peu de ce côté.
 */
export function traits(notes, emplacement, id, profil = null) {
  const n = (c) => notes[RANG[c]],
    fort = (c, seuil, pente) => Math.max(0, (n(c) - seuil) * pente),
    t = { cle: id, n: {}, k: {} };
  if (n('vitesse') >= 95 && n('acceleration') >= 92) t.turbo = 1;
  if (n('effet') >= 86) t.curl = 1;
  /* un vrai dribbleur va chercher son vis-à-vis */
  if (n('dribble') >= 84 && emplacement !== 'GK')
    t.prov = Math.round(Math.min(1.25, 0.95 + fort('dribble', 84, 0.02)) * 100) / 100;
  if (emplacement === 'RB' || emplacement === 'LB')
    t.k.overlap = Math.round(Math.min(1.8, 0.3 + fort('centres', 66, 0.05) + fort('endurance', 74, 0.03)) * 100) / 100;
  if (emplacement === 'RW' || emplacement === 'LW') {
    t.k.depth = Math.round(Math.min(2, 0.9 + fort('vitesse', 80, 0.06)) * 100) / 100;
    if (n('dribble') >= 80) t.n.dribble = Math.round(Math.min(1.2, 1 + fort('dribble', 78, 0.015)) * 100) / 100;
  }
  if (emplacement === 'AM') t.k.drop = 1.2;
  if (emplacement === 'CM' || emplacement === 'AM')
    t.k.box = Math.round(Math.min(1.3, 0.75 + fort('appels', 60, 0.015) + fort('finition', 64, 0.012)) * 100) / 100;
  if (emplacement === 'DM' && n('appels') >= 72) t.k.box = 0.7;
  /* même rôle que dans le calcul rapide : il entre plus ou moins souvent dans la surface */
  if (t.k.box && ROLE_OFFENSIF[id]) t.k.box = Math.round(t.k.box * ROLE_OFFENSIF[id].but * 100) / 100;
  if (emplacement === 'ST') {
    t.k.depth = Math.round(Math.min(1.8, 0.5 + fort('vitesse', 72, 0.06)) * 100) / 100;
    if (n('tete') >= 82) t.near = 1;
    const cote = coteNaturel(profil);
    if (cote) t.pl = { off: [0, 3.5 * cote] };
  }
  if (n('tirsLoin') >= 74) t.n.long = Math.round(Math.min(0.014, fort('tirsLoin', 70, 0.0006)) * 1e4) / 1e4;
  if (n('passesCourtes') >= 84) t.n.short = 1.1;
  if (n('passesLongues') >= 85) t.n.switch = 1.15;
  const e = profil && effetsDe(habitudesDe(notes, profil.poste, id, profil));
  if (e) t.e = e;
  return t;
}

/** Avant-centre venu d'une seule aile : -1 à gauche, 1 à droite, 0 s'il est axial ou à l'aise des deux côtés. */
function coteNaturel(profil) {
  const l = [profil?.poste, ...(profil?.secondaires ?? [])],
    [g, d] = [['LW', 'LM'].some((p) => l.includes(p)), ['RW', 'RM'].some((p) => l.includes(p))];
  return g === d ? 0 : g ? -1 : 1;
}

/** Placement de référence : moyenne symétrique des plans France et Brésil. */
const PLAN = {
  off: {
    GK: [0, 34],
    RB: [9, 57],
    RCB: [0, 41],
    LCB: [0, 27],
    LB: [9, 11],
    DM: [10, 36],
    CM: [16, 30],
    RW: [31, 59],
    AM: [24, 36],
    LW: [31, 9.5],
    ST: [36, 34],
  },
  def: {
    GK: [0, 34],
    RB: [0, 48.5],
    RCB: [0, 39.5],
    LCB: [0, 28.5],
    LB: [0, 19.5],
    DM: [9, 38],
    CM: [9.5, 28],
    RW: [13, 52],
    AM: [18, 34],
    LW: [13, 16],
    ST: [25.5, 34],
  },
};
export const STYLES = {
  equilibre: { counterPress: 0, pressH: 62, maxLine: 43, defShift: 0, vertical: 1.08, keep: 0.0205 },
  possession: { counterPress: 3, pressH: 68, maxLine: 46, defShift: 1, vertical: 1, keep: 0.022 },
  pressing: { counterPress: 4, pressH: 72, maxLine: 46, defShift: 1, vertical: 1.1, keep: 0.0205 },
  contre: { counterPress: 0, pressH: 55, maxLine: 40, defShift: -1, vertical: 1.2, keep: 0.019 },
  direct: { counterPress: 0, pressH: 60, maxLine: 42, defShift: 0, vertical: 1.18, keep: 0.019 },
};

const EMPLACEMENTS = Object.keys(EMPLACEMENTS_MOTEUR);
/** Valeur d'un joueur à un emplacement : ses qualités pour ce poste, réduites s'il n'y est pas habitué. */
function valeurEmplacement(j, emplacement) {
  const gardien = emplacement === 'GK';
  let v = 0;
  for (const [i, poste] of EMPLACEMENTS_MOTEUR[emplacement].entries()) {
    const m = j.maitrises[poste];
    if (gardien !== (j.poste === 'GK') || m <= MAITRISE_GARDIEN) continue;
    v = Math.max(
      v,
      qualitePoste(j.notes, poste) * (0.55 + 0.45 * ((m - MAITRISE_PLANCHER * 0.5) / (100 - MAITRISE_PLANCHER * 0.5))) -
        i * 0.5,
    );
  }
  return v;
}
/** Affectation optimale (algorithme hongrois) : onze emplacements, n joueurs, somme des valeurs maximale. */
export function affecter(valeurs) {
  const n = valeurs.length,
    m = valeurs[0].length,
    u = Array(n + 1).fill(0),
    v = Array(m + 1).fill(0),
    p = Array(m + 1).fill(0),
    way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = Array(m + 1).fill(Infinity),
      vu = Array(m + 1).fill(false);
    do {
      vu[j0] = true;
      let d = Infinity,
        j1 = 0;
      for (let j = 1; j <= m; j++)
        if (!vu[j]) {
          const c = -valeurs[p[j0] - 1][j - 1] - u[p[j0]] - v[j];
          if (c < min[j]) {
            min[j] = c;
            way[j] = j0;
          }
          if (min[j] < d) {
            d = min[j];
            j1 = j;
          }
        }
      for (let j = 0; j <= m; j++)
        if (vu[j]) {
          u[p[j]] += d;
          v[j] -= d;
        } else min[j] -= d;
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const r = Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1;
  return r;
}

/** Année de naissance, ou null. */
export const anneeDe = (naissance) => +(naissance ?? '').slice(0, 4) || null;

/** Accepte une fiche de la base (joueur complet) ou une fiche de carrière (notes compactes). */
function lisible(j) {
  const p = j.profilSportif,
    poste = p?.postePrincipal ?? j.postePrincipal,
    secondaires = p?.postesSecondaires ?? j.postesSecondaires ?? [],
    notes = j.notes ?? replier(j.caracteristiques);
  return {
    id: j.id,
    nom: j.identite.nomUsuel,
    court: j.identite.nom ?? null,
    numero: p ? p.numero : j.numero,
    pied: j.identite.piedFort,
    faible: p?.mauvaisPied ?? j.mauvaisPied ?? undefined,
    annee: anneeDe(j.identite.dateNaissance),
    poste,
    secondaires,
    notes,
    maitrises: maitrises(poste, secondaires),
    pret: poste && notes.every(Number.isFinite) && (j.etat?.disponible ?? true),
  };
}
/** Pied inconnu : supposé d'après le côté du poste, sans l'écrire dans la base. */
const piedSuppose = (j) => j.pied ?? (['LB', 'LWB', 'LM'].includes(j.poste) ? 'G' : 'D');

export class EffectifIncomplet extends Error {
  name = 'EffectifIncomplet';
}

/** Choisit le onze et douze remplaçants. */
export function composer(joueurs) {
  const dispo = joueurs.map(lisible).filter((j) => j.pret);
  const gardiens = dispo.filter((j) => j.poste === 'GK').length;
  if (dispo.length < 11 || !gardiens || dispo.length - gardiens < 10)
    throw new EffectifIncomplet(
      `Effectif incomplet : ${dispo.length} joueurs utilisables, dont ${gardiens} gardien(s)`,
    );
  const choix = affecter(EMPLACEMENTS.map((e) => dispo.map((j) => valeurEmplacement(j, e)))),
    onze = EMPLACEMENTS.map((emplacement, i) => ({ emplacement, joueur: dispo[choix[i]] })),
    pris = new Set(onze.map((x) => x.joueur.id)),
    reste = dispo
      .filter((j) => !pris.has(j.id))
      .sort((a, b) => qualitePoste(b.notes, b.poste) - qualitePoste(a.notes, a.poste) || (a.id < b.id ? -1 : 1));
  /* banc : deux gardiens au plus, puis un remplaçant par emplacement avant les meilleurs restants */
  const banc = reste.filter((j) => j.poste === 'GK').slice(0, 2);
  for (const e of EMPLACEMENTS.slice(1)) {
    const j = reste.find(
      (x) => !banc.includes(x) && [x.poste, ...x.secondaires].some((p) => VERS_MOTEUR[p]?.includes(e)),
    );
    if (j && !banc.some((x) => VERS_MOTEUR[x.poste].includes(e))) banc.push(j);
  }
  for (const j of reste) if (banc.length < 12 && j.poste !== 'GK' && !banc.includes(j)) banc.push(j);
  return { onze, banc };
}

const clair = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b;
};
export const ecartCouleur = (a, b) =>
  Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));
const NEUTRES = ['#f2f2f2', '#1d2b53', '#c8102e', '#ffd21f'];
const GARDIENS = ['#e8622c', '#7a3fb5', '#2fb37c', '#e2c044'];

function tenue(maillot, eviter = []) {
  return {
    maillot,
    numero: clair(maillot) > 140 ? '#14261c' : '#ffffff',
    gardien: GARDIENS.find((g) => [maillot, ...eviter].every((c) => ecartCouleur(g, c) > 110)) ?? GARDIENS[0],
    numeroGardien: '#ffffff',
  };
}

/** Équipe au format du moteur (celui de src/donnees/equipes/). */
export function equipeMoteur(club, joueurs, { maillot } = {}) {
  const { onze, banc } = composer(joueurs),
    style = STYLES[club.sportif?.style] ?? STYLES.equilibre,
    pris = new Set();
  /* deux joueurs ne portent jamais le même numéro sur le terrain ; un numéro inconnu est comblé sans toucher à la base */
  const numero = (j) => {
    let n = j.numero;
    if (!n || pris.has(n))
      for (n = 30; pris.has(n) || [...onze.map((x) => x.joueur), ...banc].some((x) => x.numero === n);) n++;
    pris.add(n);
    return n;
  };
  const fiche = (j, slot, emplacement) => ({
    slot,
    num: numero(j),
    name: nomCourtDe(j),
    a: notesMoteur(j.notes, j.poste, piedSuppose(j)),
    ...{ q: gestesPrecis(j.notes), faible: j.faible },
    tr: traits(j.notes, emplacement, j.id, { poste: j.poste, annee: j.annee, secondaires: j.secondaires }),
  });
  /* nom de famille sur le terrain ; nom usuel si deux coéquipiers portent le même */
  const feuille = [...onze.map((x) => x.joueur), ...banc],
    nomCourtDe = (j) => (j.court && feuille.filter((x) => x.court === j.court).length === 1 ? j.court : j.nom);
  const xi = onze.map(({ emplacement, joueur }) => fiche(joueur, emplacement, emplacement));
  const bench = banc.map((j) => {
    const slots = [...new Set([j.poste, ...j.secondaires].flatMap((p) => VERS_MOTEUR[p]))];
    return fiche(j, slots.join(' '), slots[0]);
  });
  const c = CLES_ATTRIBUTS,
    frappe = (j) => j.notes[c.indexOf('penaltys')] + j.notes[c.indexOf('coupsFrancs')];
  const { nomCourt, abreviation } = club.identite;
  return {
    clubId: club.id,
    name: nomCourt,
    code: abreviation ?? nomCourt.slice(0, 3).toUpperCase(),
    article: nomCourt,
    tireur: nomCourtDe(onze.slice(1).reduce((a, b) => (frappe(b.joueur) > frappe(a.joueur) ? b : a)).joueur),
    couleurs: tenue(maillot ?? club.couleurs?.domicile?.maillot ?? NEUTRES[0]),
    plan: { ...structuredClone(PLAN), ...style },
    xi,
    bench,
  };
}
/**
 * Deux équipes prêtes pour `new Match(graine, equipes)`, avec des maillots bien distincts.
 * Un côté est `{ club, joueurs }` (base de données) ou `{ origine }` (équipe déjà au format du moteur, comme la
 * France et le Brésil, dont les tenues et les notes ne changent jamais).
 */
export function preparerMatch(domicile, exterieur) {
  if (domicile.origine && exterieur.origine) return [domicile.origine, exterieur.origine];
  const habiller = (cote, adverse) => {
    if (cote.origine) return cote.origine;
    const k = cote.club.couleurs ?? {},
      propositions = [k.domicile?.maillot, k.exterieur?.maillot, k.troisieme?.maillot, ...NEUTRES].filter(Boolean);
    return equipeMoteur(cote.club, cote.joueurs, {
      maillot: adverse ? propositions.find((m) => ecartCouleur(m, adverse) > 120) : undefined,
    });
  };
  /* le club qui reçoit garde sa tenue, sauf face à une équipe d'origine */
  const b0 = exterieur.origine ?? null,
    a = habiller(domicile, b0?.couleurs.maillot),
    b = habiller(exterieur, a.couleurs.maillot);
  if (!domicile.origine)
    a.couleurs = tenue(a.couleurs.maillot, [b.couleurs.maillot, ...(b0 ? [b0.couleurs.gardien] : [])]);
  if (!exterieur.origine) b.couleurs = tenue(b.couleurs.maillot, [a.couleurs.maillot, a.couleurs.gardien]);
  return [a, b];
}

/** Deux nations prêtes à recevoir leur plan : nom, code et maillots bien distincts. `n` : { id, nom, tenue }. */
export function equiperNations(a, b) {
  const un = a.tenue.principale,
    deux =
      [b.tenue.principale, b.tenue.seconde, ...NEUTRES].find((m) => ecartCouleur(m, un) > 120) ?? b.tenue.principale,
    habit = (n, maillot, eviter) => ({
      ...{ clubId: n.id, name: n.nom, code: n.id, article: n.nom, couleurs: tenue(maillot, eviter) },
    }),
    x = habit(a, un, [deux]);
  return [x, habit(b, deux, [un, x.couleurs.gardien])];
}

/** Statistiques individuelles d'un match terminé, rattachées aux identifiants permanents. */
export function statistiquesDuMatch(match) {
  return match.summary().teams.flatMap((t, i) =>
    t.players.map((p) => ({
      joueurId: p.tr.cle ?? null,
      clubId: match.data[i].clubId ?? null,
      note: p.rating,
      compteurs: {
        matchs: 1,
        titularisations: p.s.min0 ? 0 : 1,
        entrees: p.s.min0 ? 1 : 0,
        minutes: Math.max(0, (p.s.min1 ?? 90) - p.s.min0),
        buts: p.s.goal,
        passesDecisives: p.s.assist,
        tirs: p.s.shot,
        tirsCadres: p.s.on,
        xg: Math.round(p.s.xg * 1000) / 1000,
        passes: p.s.pass,
        passesReussies: p.s.ok,
        occasionsCreees: p.s.key,
        tacles: p.s.tack,
        interceptions: p.s.inter,
        fautes: p.s.foul,
        jaunes: p.yellow ? 1 : 0,
        rouges: p.red ? 1 : 0,
        arrets: p.s.save,
        butsEncaisses: p.gk ? p.s.conc : 0,
      },
    })),
  );
}
