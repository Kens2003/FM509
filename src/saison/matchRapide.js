/**
 * Calcul rapide des matchs que le joueur ne dirige pas. Le moteur complet demande plus de deux secondes par match : il
 * reste réservé au match du joueur. Les deux partent du même plan : formation, onze, banc et consignes, décidés par le
 * même entraîneur (src/tactique/coach.js). Le match se joue par périodes ; à chaque arrêt, les entraîneurs relisent la
 * situation. Même formule pour tous les clubs, même graine, même match. Aucun accès à la page.
 */
import { CLES_ATTRIBUTS, replier } from '../donnees/configuration/attributs.js';
import { ROLE_OFFENSIF } from '../donnees/configuration/references.js';
import { EffectifIncomplet } from '../donnees/adaptateurs/adaptateurMoteur.js';
import { qualitePoste } from '../donnees/services/calculNiveau.js';
import { moyenne } from '../donnees/services/calculMoyenne.js';
import { generateur, normale } from '../donnees/services/hasard.js';
import { OnzeImpossible, aptitudeAu, redistribuer } from '../tactique/onze.js';
import { REMPLACEMENTS, appliquerDelta, creerCoach, preparer, relire, remplacements } from '../tactique/coach.js';
import { FORMATIONS } from '../tactique/formations.js';
import { seance } from './tirsAuBut.js';

export const REGLAGES = {
  butsDomicile: 1.575,
  butsExterieur: 1.245,
  /** effet d'un point d'écart entre l'attaque de l'un et la défense de l'autre sur les buts attendus */
  ecart: 0.058,
  jaunes: 1.9,
  rouges: 0.06,
  /** Mêmes repères que le moteur complet : environ 26 tirs par match, dont un tiers cadrés. */
  tirsRates: 4.5,
  tirsParBut: 4.6,
  cadresRates: 0.24,
  corners: 2.9,
};
/** Poids de chaque poste pour marquer, faire marquer, attaquer et défendre. */
const MARQUE = {
  G: 0,
  DD: 0.3,
  DC: 0.55,
  DG: 0.3,
  MDC: 0.6,
  MC: 1.05,
  MD: 1.4,
  MG: 1.4,
  MOC: 1.85,
  AD: 2.45,
  AG: 2.45,
  BU: 2.6,
};
const PASSE = {
  G: 0.05,
  DD: 1.1,
  DC: 0.25,
  DG: 1.1,
  MDC: 0.6,
  MC: 1.3,
  MD: 1.8,
  MG: 1.8,
  MOC: 2.3,
  AD: 2,
  AG: 2,
  BU: 1,
};
const ATTAQUE = {
  G: 0,
  DD: 0.5,
  DC: 0.1,
  DG: 0.5,
  MDC: 0.4,
  MC: 0.9,
  MD: 1.1,
  MG: 1.1,
  MOC: 1.5,
  AD: 1.6,
  AG: 1.6,
  BU: 1.9,
};
const DEFENSE = {
  G: 2.2,
  DD: 1.3,
  DC: 1.7,
  DG: 1.3,
  MDC: 1.3,
  MC: 0.8,
  MD: 0.6,
  MG: 0.6,
  MOC: 0.3,
  AD: 0.25,
  AG: 0.25,
  BU: 0.1,
};
/** Avant-dernière passe : elle vient surtout du milieu. */
const AVANT = { G: 0.15, DC: 0.9, MDC: 1.6, MC: 1.8, MOC: 1.4, BU: 0.6 };
/** Façon de marquer, d'après le poste et les qualités du buteur. */
function natureDuBut(x, passeur, R) {
  const n = (c) => x.j.notes[RANG[c]] ?? 60,
    choix = (l) => {
      let v = R() * l.reduce((s, y) => s + y[1], 0);
      for (const [k, w] of l) if ((v -= w) < 0) return k;
      return l[0][0];
    },
    derriere = x.poste === 'DC';
  if (!passeur && n('coupsFrancs') >= 76 && R() < 0.14) return ['coupFranc', 'freekick'];
  const loin = { MC: 0.34, MDC: 0.4, MOC: 0.2, AD: 0.12, AG: 0.12, MD: 0.15, MG: 0.15, BU: 0.05 }[x.poste] ?? 0.08,
    type = choix([
      ['tir', 0.42],
      ['tete', (derriere ? 1.6 : x.poste === 'BU' ? 0.2 : 0.07) * (n('tete') / 70) ** 2],
      ['reprise', passeur ? 0.22 : 0],
      ['loin', loin * (n('tirsLoin') / 70) ** 2],
      ['enroule', ['AD', 'AG', 'MOC'].includes(x.poste) ? 0.14 * (n('effet') / 70) ** 2 : 0.02],
      ['volee', 0.04 * (n('volees') / 70) ** 2],
      ['pichenette', 0.02],
    ]),
    origine = choix(
      derriere
        ? [
            ['corner', 6],
            ['freekick', 2],
            ['construit', 1.5],
          ]
        : [
            ['construit', 5.5],
            ['contre', 1.7],
            ['pressing', 1.3],
            ['corner', type === 'tete' ? 2 : 0.5],
            ['freekick', 0.4],
            ['throw', 0.3],
          ],
    );
  return [type, origine];
}
/**
 * Un gardien ne marque que dans deux situations : il monte sur un dernier corner quand son équipe perd d'un but, ou il
 * lobe son homologue d'un dégagement. Le second cas est presque une légende.
 */
export const GARDIEN_BUTEUR = { corner: 0.0016, degagement: 0.00003 };
/** Sommes de référence, celles du 4-2-3-1. */
const REF_ATTAQUE = 8.8,
  REF_DEFENSE = 12.1;
const DERRIERE = new Set(['G', 'DD', 'DC', 'DG', 'MDC']);
const RANG = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));
const borner = (v, a, b) => Math.max(a, Math.min(b, v));
const entre2 = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const PERIODES = [0, 15, 30, 45, 60, 70, 80, 90],
  PROLONGATION = [90, 105, 120];

/**
 * Entre deux équipes très inégales, le plus fort lève le pied et l'autre se regroupe : au-delà de 2,2 buts attendus,
 * chaque point d'écart compte de moins en moins. Un géant contre une nation minuscule gagne par cinq ou six buts, pas dix.
 */
export const plafonner = (v) => (v <= 2.2 ? v : 2.2 + 3.6 * (1 - Math.exp((2.2 - v) / 7)));
/** Joueurs qui manquent derrière le ballon quand ce système attaque : 0 pour cinq, 1 pour quatre, -1 pour six. */
const exposition = (f) => {
  const [a, b] = FORMATIONS[f].formes[0].split('-').map(Number);
  return 5 - a - b;
};
/** Réglages fins qui amènent plus de monde devant, comptés autour de zéro ; absents, ils ne changent rien. */
const finition = (c) => (c.appels ?? 50) + (c.surface ?? 50) + (c.risque ?? 50) - (c.repli ?? 50) - 100;

/** Fiche de la base → joueur du choix d'équipe. */
const leger = (j) => {
  const p = j.profilSportif,
    poste = p?.postePrincipal ?? j.postePrincipal,
    notes = j.notes ?? replier(j.caracteristiques);
  return {
    id: j.id,
    poste,
    secondaires: p?.postesSecondaires ?? j.postesSecondaires ?? [],
    notes,
    moy: p?.moyenne ?? moyenne(notes, poste),
  };
};
const NEUTRE = creerCoach('neutre', { attaque: 'equilibre', defense: 'blocMedian', formation: '4-2-3-1' });
/** Une équipe est soit un plan déjà décidé, soit une simple liste de fiches confiée à un entraîneur neutre. */
function plan(e, cle, camp) {
  if (!Array.isArray(e)) return { ...e, coach: e.coach ?? NEUTRE };
  const l = e.map(leger).filter((j) => j.poste && j.notes.every(Number.isFinite));
  try {
    return { ...preparer(NEUTRE, l, { cle: [...cle, camp] }), coach: NEUTRE };
  } catch (x) {
    if (x instanceof OnzeImpossible) throw new EffectifIncomplet(x.message);
    throw x;
  }
}

/**
 * `equipes` : domicile d'abord. `regle` : { prolongation, tab, cumul: [buts déjà marqués par le club qui reçoit, par
 * l'autre] } pour un match à élimination ; rien pour un match de championnat.
 */
/** Un joueur averti se retient : poids de son second avertissement dans le tirage. */
const PRUDENCE_AVERTI = 0.25;
export function jouerRapide(cle, equipes, regle = {}) {
  const R = generateur(...cle, 'rapide'),
    entre = (a, b) => a + Math.floor(R() * (b - a + 1)),
    poisson = (x) => {
      const l = Math.exp(-x);
      let k = 0,
        p = R();
      while (p > l) {
        k++;
        p *= R();
      }
      return k;
    },
    tirer = (liste, poids) => {
      const t = liste.reduce((s, x) => s + poids(x), 0);
      let v = R() * t;
      for (const x of liste) if ((v -= poids(x)) < 0) return x;
      return null;
    };
  const fiche = (j, poste, debut) => ({
    ...{ j, poste, depart: poste, debut, fin: null, buts: 0, passesD: 0, jaunes: 0, rouge: false },
    niveau: qualitePoste(j.notes, j.poste),
    energie: j.cond ?? 95,
  });
  const T = equipes.map((e, camp) => {
      const p = plan(e, cle, camp);
      return {
        ...{ camp, coach: p.coach, formation: p.formation, consignes: { ...p.consignes }, banc: [...p.banc] },
        ...{ feuille: p.onze.map((x) => fiche(x.j, x.poste, 0)), changements: 0, fenetres: 0, derniere: null },
        doute: p.doute ?? 0,
      };
    }),
    score = [0, 0],
    faits = [],
    attendus = [0, 0],
    neutre = regle.neutre ? (REGLAGES.butsDomicile + REGLAGES.butsExterieur) / 2 : null,
    departs = T.map((t) => t.formation),
    base = [neutre ?? REGLAGES.butsDomicile, neutre ?? REGLAGES.butsExterieur];
  const terrain = (t) => t.feuille.filter((x) => x.fin === null);
  const lignes = (t) => {
    let a = 0,
      sa = 0,
      d = 0,
      sd = 0;
    for (const x of terrain(t)) {
      const v = aptitudeAu(x.j, x.poste) * (0.86 + 0.14 * Math.min(1, x.energie / 85));
      a += v * ATTAQUE[x.poste];
      sa += ATTAQUE[x.poste];
      d += v * DEFENSE[x.poste];
      sd += DEFENSE[x.poste];
    }
    return { a: a / Math.max(1, sa), sa, d: d / Math.max(1, sd), sd };
  };
  /** Côté où l'adversaire a l'avantage le plus net. */
  const coteFaible = (t) => {
    const face = { DD: ['AG', 'MG'], DG: ['AD', 'MD'] },
      eux = terrain(T[1 - t.camp]);
    let pire = null,
      max = 3;
    for (const x of terrain(t).filter((y) => face[y.poste])) {
      const f = eux.find((y) => face[x.poste].includes(y.poste));
      if (!f) continue;
      const e = aptitudeAu(f.j, f.poste) - aptitudeAu(x.j, x.poste) * (0.86 + (0.14 * x.energie) / 95);
      if (e > max) [pire, max] = [x.poste, e];
    }
    return [pire, borner(max / 15, 0, 1)];
  };
  /** Contrôle perdu au milieu, de 0 à 1 : somme des milieux présents, les joueurs de côté comptant pour moitié. */
  const milieuPerdu = (t) => {
    if (t.consignes.soutien < 40) return 0;
    const force = (l) =>
      l.reduce(
        (s, x) =>
          s + aptitudeAu(x.j, x.poste) * (['MDC', 'MC', 'MOC'].includes(x.poste) ? 1 : /^M/.test(x.poste) ? 0.5 : 0),
        0,
      );
    return borner((force(terrain(T[1 - t.camp])) / Math.max(1, force(terrain(t))) - 1.3) / 0.5, 0, 1);
  };
  const changer = (t, min, sort, j) => {
    const x = fiche(j, sort.poste, min);
    sort.fin = min;
    t.banc.splice(t.banc.indexOf(j), 1);
    t.feuille.push(x);
    t.changements++;
    faits.push({ min, type: 'sub', camp: t.camp, x, sort });
  };
  /** Arrêt utile : remplacements dans la limite des fenêtres, puis une seule décision tactique. */
  const arret = (t, min, bonus) => {
    const ecart =
        score[t.camp] - score[1 - t.camp] + (regle.cumul ? (t.camp ? -1 : 1) * (regle.cumul[0] - regle.cumul[1]) : 0),
      max = REMPLACEMENTS.max + bonus.max,
      fenetres = REMPLACEMENTS.fenetres + bonus.fenetres,
      libre = min === 45 || min === 90;
    const [cote, danger] = coteFaible(t),
      d = relire(
        t.coach,
        {
          ...{ minute: min, ecart, formation: t.formation, hommes: terrain(t).length, coteFaible: cote, danger },
          ...{ derniere: t.derniere, enjeu: regle.prolongation ? 1 : 0, milieu: milieuPerdu(t) },
        },
        [...cle, t.camp],
      );
    let ouverte = false;
    if (t.fenetres < fenetres || libre) {
      const l = remplacements(t.coach, {
        ...{ terrain: terrain(t), banc: t.banc, minute: min, ecart, reste: max - t.changements, cle: [...cle, t.camp] },
      });
      for (const c of l) changer(t, min, c.sort, c.entre);
      ouverte = l.length > 0;
      if (d.type === 'cote' && t.changements < max) {
        const x = terrain(t).find((y) => y.poste === d.cote),
          j = t.banc.find((b) => b.poste !== 'GK' && x && aptitudeAu(b, d.cote) > aptitudeAu(x.j, d.cote) * 0.98);
        if (j && min >= 45) {
          changer(t, min, x, j);
          ouverte = true;
        }
      }
      if (ouverte && !libre) t.fenetres++;
    }
    if (d.type === 'conserver') return;
    t.derniere = min;
    t.consignes = appliquerDelta(t.consignes, d.consignes);
    if (d.type === 'systeme' && d.formation !== t.formation) {
      t.formation = d.formation;
      const l = redistribuer(
        terrain(t).map((x) => x.j),
        d.formation,
      );
      for (const x of terrain(t)) x.poste = l.find((y) => y.j === x.j).poste;
      faits.push({ min, type: 'forme', camp: t.camp, formation: d.formation });
    }
  };
  const periode = (a, b) => {
    const L = T.map(lignes),
      duree = (b - a) / 90;
    T.forEach((t, camp) => {
      const eux = T[1 - camp],
        [c, o] = [t.consignes, eux.consignes],
        /* l'espace derrière une ligne haute profite au jeu vertical ; un bloc serré gêne le jeu dans l'axe */
        style =
          1 +
          ((c.verticalite - 50) * (o.hauteur - 50)) / 26000 +
          (c.tempo - 50) / 1100 +
          (c.pression - 50) / 1000 -
          ((o.compacite - 60) * (100 - c.largeur)) / 42000 +
          /* peu de joueurs derrière le ballon : le contre adverse trouve de l'espace */
          exposition(eux.formation) * (c.verticalite / 50) * 0.015 +
          (finition(c) - finition(o)) / 2600,
        brute =
          base[camp] *
          /* un club en plein doute joue un peu sous son niveau, des deux côtés du terrain */
          Math.exp(REGLAGES.ecart * (L[camp].a - t.doute - L[1 - camp].d + eux.doute)) *
          Math.sqrt(L[camp].sa / REF_ATTAQUE) *
          Math.pow(REF_DEFENSE / Math.max(4, L[1 - camp].sd), 0.7) *
          borner(style, 0.8, 1.25),
        lambda = plafonner(brute) * duree;
      attendus[camp] += lambda;
      t.lambda = lambda;
    });
    const present = (x, min) => x.debut < min && (x.fin === null || min <= x.fin);
    /* exclusion d'abord : les événements de la période en tiennent compte */
    for (const t of T)
      if (R() < REGLAGES.rouges * duree) {
        const l = terrain(t).filter((x) => x.poste !== 'G');
        if (l.length < 8) continue;
        const x = l[entre(0, l.length - 1)];
        x.rouge = true;
        x.fin = entre(a + 1, b);
        faits.push({ min: x.fin, type: 'red', camp: t.camp, x });
      }
    /* cartons avant les buts : un expulsé ne marque plus. Un second avertissement reste rare, mais possible */
    for (const t of T)
      for (let k = poisson(REGLAGES.jaunes * duree * (0.7 + t.consignes.pression / 170)); k > 0; k--) {
        const min = entre(a + 1, b),
          x = tirer(
            t.feuille.filter((y) => present(y, min) && !y.rouge && !(y.jaunes && (min <= y.averti || y.poste === 'G'))),
            (y) => (y.poste === 'G' ? 0.2 : DERRIERE.has(y.poste) ? 1.6 : 1) * (y.jaunes ? PRUDENCE_AVERTI : 1),
          );
        if (!x) continue;
        /* pas de seconde exclusion qui laisserait l'équipe sous le minimum réglementaire */
        if (x.jaunes && terrain(t).length <= 7) continue;
        x.jaunes++;
        x.averti = min;
        faits.push({ min, type: 'yellow', camp: t.camp, x });
        if (x.jaunes === 2) {
          x.rouge = true;
          x.fin = min;
          faits.push({ min, type: 'red', camp: t.camp, x });
        }
      }
    const prises = new Set();
    for (const t of T)
      for (let k = poisson(t.lambda); k > 0 && score[t.camp] < 9; k--) {
        /* chaque but a sa propre minute : après un but il faut engager, deux buts ne se confondent pas */
        let min = entre(a + 1, b);
        for (let essai = 0; prises.has(min) && essai < 200; essai++) min = entre(a + 1, b);
        prises.add(min);
        const note = (x, c) => (x.j.notes[RANG[c]] / 60) ** 2,
          l = t.feuille.filter((x) => present(x, min)),
          pen = R() < 0.09,
          /* un penalty revient au meilleur tireur présent ; sinon chacun marque à sa façon : devant le but, de loin, de la tête */
          x =
            (pen &&
              l.reduce(
                (a, y) => (y.poste !== 'G' && (!a || note(y, 'penaltys') > note(a, 'penaltys')) ? y : a),
                null,
              )) ||
            tirer(
              l,
              (y) =>
                MARQUE[y.poste] *
                (0.62 * note(y, 'finition') +
                  0.2 * note(y, 'appels') +
                  0.18 * Math.max(note(y, 'tirsLoin'), note(y, 'tete'))) *
                (y.j.flair ?? 1) *
                (ROLE_OFFENSIF[y.j.id]?.but ?? 1),
            ),
          csc =
            !pen && R() < 0.025
              ? tirer(
                  T[1 - t.camp].feuille.filter((y) => present(y, min) && y.poste !== 'G'),
                  (y) => (DERRIERE.has(y.poste) ? 3 : 0.4),
                )
              : null,
          passeur =
            !pen && !csc && R() < 0.78
              ? tirer(
                  l.filter((y) => y !== x),
                  (y) => PASSE[y.poste] * note(y, 'vision') * (ROLE_OFFENSIF[y.j.id]?.passe ?? 1),
                )
              : null;
        score[t.camp]++;
        if (csc) {
          faits.push({
            min,
            type: 'goal',
            camp: t.camp,
            x: csc,
            passeur: null,
            pen: false,
            genre: 'csc',
            origine: 'construit',
          });
          continue;
        }
        x.buts++;
        if (passeur) passeur.passesD++;
        const [genre, origine] = pen ? ['penalty', 'penalty'] : natureDuBut(x, passeur, R),
          avant =
            passeur && R() < 0.8
              ? tirer(
                  l.filter((y) => y !== x && y !== passeur),
                  (y) => (AVANT[y.poste] ?? 1) * note(y, 'passesCourtes'),
                )
              : null;
        faits.push({ min, type: 'goal', camp: t.camp, x, passeur, avant, pen, genre, origine });
      }
    /* son propre hasard : tous les autres matchs gardent exactement leur déroulement */
    for (const t of T) {
      const g = terrain(t).find((x) => x.poste === 'G'),
        r = generateur(...cle, 'gardien', b, t.camp),
        retard = score[1 - t.camp] + (regle.cumul?.[1 - t.camp] ?? 0) - score[t.camp] - (regle.cumul?.[t.camp] ?? 0),
        monte = (b === 90 || b === 120) && retard === 1,
        tete = (g?.j.notes[RANG.tete] ?? 30) / 40,
        min = monte ? b : entre2(r, a + 1, b - 1);
      if (!g || g.debut >= min || prises.has(min) || score[t.camp] >= 9) continue;
      const origine =
        monte && r() < GARDIEN_BUTEUR.corner * tete
          ? 'corner'
          : r() < GARDIEN_BUTEUR.degagement * duree
            ? 'construit'
            : null;
      if (!origine) continue;
      prises.add(min);
      score[t.camp]++;
      g.buts++;
      const genre = origine === 'corner' ? 'tete' : 'loin';
      faits.push({ min, type: 'goal', camp: t.camp, x: g, passeur: null, avant: null, pen: false, genre, origine });
    }
    for (const t of T)
      for (const x of terrain(t)) {
        const endurance = x.j.notes[RANG.endurance] ?? 70,
          effort = x.poste === 'G' ? 0.35 : 0.8 + t.consignes.pression / 260 + t.consignes.tempo / 400;
        x.energie = Math.max(5, x.energie - (b - a) * effort * (0.42 + (90 - endurance) * 0.006));
      }
  };
  const jouer = (bornes, bonus) =>
    bornes.slice(1).forEach((b, i) => {
      periode(bornes[i], b);
      /* pas d'arrêt au premier quart d'heure ni au coup de sifflet final */
      if (b === 15 || b === bornes.at(-1)) return;
      for (const t of R() < 0.5 ? T : [...T].reverse()) arret(t, b, bonus);
    });
  const egalite = () => score[0] + (regle.cumul?.[0] ?? 0) === score[1] + (regle.cumul?.[1] ?? 0);
  jouer(PERIODES, { max: 0, fenetres: 0 });
  const prolongation = Boolean(regle.prolongation) && egalite();
  if (prolongation) {
    for (const t of T) arret(t, 90, REMPLACEMENTS.prolongation);
    jouer(PROLONGATION, REMPLACEMENTS.prolongation);
  }
  const terme = prolongation ? 120 : 90;
  let tab = null;
  if (regle.tab && egalite())
    tab = seance(
      T.map((t) => {
        const l = terrain(t),
          q = (x) => x.j.notes[RANG.penaltys] ?? 70;
        return {
          tireurs: [...l].sort((a, b) => q(b) - q(a)).map((x) => ({ id: x.j.id, qualite: q(x) })),
          gardien: aptitudeAu(l.find((x) => x.poste === 'G')?.j ?? l[0].j, 'G'),
        };
      }),
      R,
    ).score;
  for (const t of T) for (const x of t.feuille) x.fin ??= terme;

  const ordre = { goal: 0, yellow: 1, red: 2, sub: 3, forme: 4 };
  faits.sort((a, b) => a.min - b.min || ordre[a.type] - ordre[b.type]);
  const feuilles = T.map((t) => t.feuille),
    niveaux = feuilles.map((l) => l.slice(0, 11).reduce((s, x) => s + x.niveau, 0) / 11),
    ballon = T.map((t) => t.consignes.soutien * 0.5 + t.consignes.pression * 0.2 - t.consignes.verticalite * 0.3),
    part = Math.round(
      borner(50 + (niveaux[0] - niveaux[1]) * 1.1 + (ballon[0] - ballon[1]) * 0.16 + normale(R) * 5, 26, 74),
    );
  const stats = score.map((n, i) => {
    const rate = poisson(REGLAGES.tirsRates + attendus[i] * REGLAGES.tirsParBut),
      possession = i ? 100 - part : part,
      passes = Math.round(((possession * 4.2 + (T[i].consignes.soutien - 50) * 0.5) * terme) / 90 + normale(R) * 14);
    return {
      possession,
      tirs: n + rate,
      cadres: n + Array.from({ length: rate }, () => R() < REGLAGES.cadresRates).filter(Boolean).length,
      passes,
      reussies: Math.round(
        (passes *
          borner(83 + (niveaux[i] - 76) * 0.35 + (T[i].consignes.soutien - 50) * 0.05 + normale(R) * 2, 74, 91)) /
          100,
      ),
      corners: poisson(REGLAGES.corners),
      horsJeu: poisson(1),
      fautes: poisson(5.6 + T[i].consignes.pression / 60),
    };
  });
  feuilles.forEach((l, camp) => {
    const diff = borner(score[camp] - score[1 - camp], -3, 3),
      encaisses = score[1 - camp];
    for (const x of l) {
      const temps = Math.min(1, (x.fin - x.debut) / 90);
      x.emplacement = x.depart;
      x.note =
        Math.round(
          borner(
            6.35 +
              x.buts * 0.95 +
              x.passesD * 0.6 +
              temps *
                (diff * 0.2 +
                  (DERRIERE.has(x.depart) ? (encaisses ? -0.1 * (encaisses - 1) : 0.45) : 0) +
                  (x.niveau - niveaux[1 - camp]) * 0.018) +
              normale(R) * (0.2 + 0.3 * temps) -
              x.jaunes * 0.15 -
              (x.rouge ? 1.3 : 0),
            3.5,
            9.9,
          ) * 10,
        ) / 10;
    }
  });
  return { score, faits, stats, feuilles, prolongation, tab, formations: departs, attendus };
}
