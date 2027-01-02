/**
 * La vie autour des sélections : amicaux, messages au manager, mérites individuels, récompenses des phases finales, retraites
 * internationales et bilans des Mondiaux. Chaque phrase vient d'un fait enregistré. Aucun accès à la page.
 */
import { NATION } from '../donnees/configuration/associations.js';
import { ajouterJours, joursEntre } from '../donnees/services/calculAge.js';
import { generateur } from '../donnees/services/hasard.js';
import * as J from '../carriere/joueurs.js';
import * as vie from '../carriere/vie.js';
import { ordre } from './classement.js';
import { PHASES_FINALES, ajouter, matchsDe, tableDe } from './editions.js';
import { noter } from './journal.js';
import * as K from './reglages.js';
import { personne } from './viviers.js';

const nom = (c) => NATION.get(c).nom;
export const nomJoueur = (m, id) => personne(m, id)?.nom ?? 'Joueur inconnu';

/* ---------- Amicaux ---------- */
const MAX_PAR_FENETRE = 2;
/** Un adversaire utile : niveau voisin, pas déjà rencontré récemment, assez proche pour deux matchs en huit jours. */
function interet(S, a, b) {
  const recents = S.amicaux[a] ?? [];
  if (recents.slice(-3).includes(b)) return -99;
  return -Math.abs(S.points[a] - S.points[b]) / 45 + (NATION.get(a).zone === NATION.get(b).zone ? 1.5 : 0);
}
/** Deux semaines avant une fenêtre, les nations sans match officiel s'organisent. Les matchs officiels passent toujours. */
export function amicaux(m) {
  const S = m.sel,
    f = K.fenetresDe(+m.date.slice(0, 4)).find((x) => ajouterJours(x.debut, -14) === m.date);
  if (!f) return;
  const R = generateur(S.graine, f.id, 'amicaux'),
    /* une phase finale toute proche demande du repos */
    finales = new Map();
  for (const e of Object.values(S.editions))
    if (e.dates && e.participants && e.etat !== 'fini') for (const c of e.participants) finales.set(c, e.dates[0]);
  f.creneaux.slice(0, MAX_PAR_FENETRE).forEach((cr, k) => {
    const libre = (c) =>
        ![...(S.agenda.get(c) ?? [])].some((d) => Math.abs(joursEntre(d, cr.date)) < 3) &&
        !(finales.get(c) && joursEntre(cr.date, finales.get(c)) < 4),
      l = ordre(S.points).filter((c) => libre(c)),
      pris = new Set(),
      demande = S.poste && S.propositions.find((p) => p.creneau === cr.id && p.etat === 'accepte');
    const poser = (a, b) => {
      pris.add(a).add(b);
      for (const [x, y] of [
        [a, b],
        [b, a],
      ])
        S.amicaux[x] = [...(S.amicaux[x] ?? []), y].slice(-6);
      ajouter(m, [
        {
          ...{
            id: `AM-${cr.id}-${a}`,
            comp: `AM-${f.annee}`,
            journee: null,
            tour: 'Match amical',
            manche: null,
            aller: null,
          },
          ...{
            date: cr.date,
            heure: ['18:00', '20:00', '21:00'][pris.size % 3],
            dom: a,
            ext: b,
            neutre: false,
            fixe: true,
          },
        },
      ]);
    };
    if (demande && l.includes(demande.contre) && l.includes(S.poste.nation)) poser(S.poste.nation, demande.contre);
    for (const a of l) {
      if (pris.has(a)) continue;
      const i = l.indexOf(a),
        voisins = l.slice(i + 1, i + 26).filter((b) => !pris.has(b));
      if (!voisins.length) continue;
      const b = voisins.map((x) => [interet(S, a, x) + R() * 2.5, x]).sort((x, y) => y[0] - x[0])[0];
      if (b[0] < -40) continue;
      R() + k * 0.2 < 0.6 ? poser(a, b[1]) : poser(b[1], a);
    }
  });
}

/* ---------- Mérites d'une saison internationale ---------- */
const TOUR = { 'Seizièmes de finale': 1.15, 'Huitièmes de finale': 1.3, 'Quarts de finale': 1.55, 'Demi-finales': 1.8 },
  PRESTIGE = { CDM: 1, EURO: 0.62, COPA: 0.58, CAN: 0.5, ASIE: 0.42, GOLD: 0.36, OFC: 0.15, LDN: 0.25, CNL: 0.16 };
/** Poids d'un match : compétition, tour, adversaire. Un amical ne vaut presque rien. */
const poidsDe = (e, x) => {
  const type = e?.type.startsWith('Q') || e?.type === 'BARRAGES' ? 'Q' : e?.type,
    base = !e ? 0.04 : type === 'Q' ? 0.14 : (PRESTIGE[type] ?? 0.1);
  return base * (x.tour === 'Finale' ? 2.1 : (TOUR[x.tour] ?? 1));
};
/**
 * Faits internationaux d'un joueur depuis la dernière clôture du Ballon d'or : [matchs, minutes, buts, passes, somme des
 * mérites, somme des poids, matchs de phase finale, buts en phase finale].
 */
export function merites(m, x, e, feuilles, P) {
  const S = m.sel,
    w = poidsDe(e, x),
    finale = Boolean(e) && PHASES_FINALES.has(e.type);
  feuilles.forEach((l, camp) => {
    /* un adversaire fort rehausse une belle note */
    const dur = Math.max(0.75, Math.min(1.3, 1 + (P[1 - camp] - 1500) / 1800)),
      contre = x.score[1 - camp];
    for (const y of l) {
      if (y.minutes <= 0) continue;
      const j = personne(m, y.id),
        derriere = ['GK', 'CB', 'LB', 'RB', 'DM'].includes(j?.poste),
        fait = (y.note - 6) * 1.1 + y.buts * 0.9 + y.passes * 0.7 + (derriere && !contre && y.minutes >= 60 ? 0.7 : 0);
      if (j && !j.exterieur) {
        const s = (S.saisonJoueurs[y.id] ??= [0, 0, 0, 0, 0, 0, 0, 0]);
        s[0]++;
        s[1] += y.minutes;
        s[2] += y.buts;
        s[3] += y.passes;
        s[4] = Math.round((s[4] + fait * w * dur * Math.min(1, y.minutes / 60)) * 1000) / 1000;
        s[5] = Math.round((s[5] + w) * 1000) / 1000;
        if (finale) {
          s[6]++;
          s[7] += y.buts;
        }
      }
      if (!finale && !['LDN', 'CNL'].includes(e?.type)) continue;
      const t = ((e.joueurs ??= {})[y.id] ??= [camp ? x.ext : x.dom, 0, 0, 0, 0, 0, 0]);
      t[1]++;
      t[2] += y.minutes;
      t[3] += y.buts;
      t[4] += y.passes;
      t[5] = Math.round((t[5] + fait * (TOUR[x.tour] ?? (x.tour === 'Finale' ? 2.1 : 1)) * dur) * 100) / 100;
      if (!contre && y.minutes >= 60) t[6]++;
    }
  });
}

/* ---------- Fin d'une compétition ---------- */
const ligne = (m, e, [id, t]) => ({
  ...{ id, nom: nomJoueur(m, id), poste: personne(m, id)?.poste ?? null, nation: t[0] },
  ...{ matchs: t[1], minutes: t[2], buts: t[3], passes: t[4], note: t[5], inviolables: t[6] },
});
/** Meilleurs joueurs d'une phase finale, tirés des feuilles de match. */
export function palmaresDe(m, e) {
  const l = Object.entries(e.joueurs ?? {}).map((x) => ligne(m, e, x)),
    tri = (f, g = () => true) =>
      l.filter(g).sort((a, b) => f(b) - f(a) || a.minutes - b.minutes || (a.id < b.id ? -1 : 1)),
    age = (x) => {
      const j = personne(m, x.id);
      return j?.exterieur ? j.age : j ? J.ageDe(j, m.date) : 99;
    };
  return {
    buteurs: tri(
      (x) => x.buts * 100 + x.passes,
      (x) => x.buts,
    ).slice(0, 10),
    passeurs: tri(
      (x) => x.passes * 100 + x.buts,
      (x) => x.passes,
    ).slice(0, 10),
    /* le prix regarde un peu plus les actions décisives que le vote du Ballon d'or : un défenseur peut le gagner, rarement */
    joueurs: tri(
      (x) => x.note + x.buts * 0.5 + x.passes * 0.4,
      (x) => x.matchs >= 3 && x.poste !== 'GK',
    ).slice(0, 5),
    gardien:
      tri(
        (x) => x.note + x.inviolables,
        (x) => x.poste === 'GK',
      )[0] ?? null,
    jeune:
      /* une révélation dépasse le premier tour, sauf dans les petits tournois */
      tri(
        (x) => x.note + x.buts * 0.5 + x.passes * 0.4 + (x.matchs >= 4 ? 20 : 0),
        (x) => x.matchs >= 2 && age(x) <= 21,
      )[0] ?? null,
  };
}
export function sacrer(m, e) {
  const S = m.sel,
    p = palmaresDe(m, e),
    premier = ![...S.archives, ...PASSES].some((a) => a.type === e.type && a.vainqueur === e.vainqueur);
  e.prix = {
    joueur: p.joueurs[0] ?? null,
    buteur: p.buteurs[0] ?? null,
    passeur: p.passeurs[0] ?? null,
    ...{ gardien: p.gardien, jeune: p.jeune },
  };
  S.reputation[e.vainqueur] = Math.min(100, S.reputation[e.vainqueur] + (e.type === 'CDM' ? 8 : 3));
  noter(m, {
    ...{ cle: `titre-${e.id}`, genre: 'titre', nations: [e.vainqueur, e.finaliste], poids: e.type === 'CDM' ? 5 : 3 },
    texte: `${nom(e.vainqueur)} remporte : ${e.nom}, devant ${nom(e.finaliste)}.`,
  });
  if (!e.dates) return;
  const historique = premier && e.type === 'CDM';
  vie.publier(m, {
    ...{ categorie: 'Sélections', clubs: [], lien: `selections/${e.id}` },
    titre: `${nom(e.vainqueur)} remporte : ${e.nom}`,
    resume: historique ? 'Une première dans son histoire.' : `Victoire en finale contre : ${nom(e.finaliste)}.`,
    corps: [
      `${nom(e.vainqueur)} bat ${nom(e.finaliste)} en finale.`,
      ...(p.buteurs[0]
        ? [`Meilleur buteur : ${p.buteurs[0].nom} (${nom(p.buteurs[0].nation)}), ${p.buteurs[0].buts} buts.`]
        : []),
      ...(e.prix.joueur ? [`Meilleur joueur : ${e.prix.joueur.nom} (${nom(e.prix.joueur.nation)}).`] : []),
    ],
  });
}
/** Vainqueurs du Mondial avant la carrière : pour ne pas parler d'une première à tort. */
const PASSES = 'URU ITA GER BRA ENG ARG FRA ESP'.split(' ').map((vainqueur) => ({ type: 'CDM', vainqueur }));
/** Tirage ou tour ouvert : seules les phases finales et les éliminatoires du manager font une nouvelle. */
export function annoncer(m, e) {
  const S = m.sel;
  if (e.dates && e.phase === 1 && !e.tour && !e.annoncee) {
    e.annoncee = true;
    const P = S.points,
      durs = Object.entries(e.groupes).sort(
        (a, b) => b[1].reduce((s, c) => s + P[c], 0) / b[1].length - a[1].reduce((s, c) => s + P[c], 0) / a[1].length,
      )[0];
    vie.publier(m, {
      ...{ categorie: 'Sélections', clubs: [], lien: `selections/${e.id}` },
      titre: `${e.nom} : les groupes sont connus`,
      resume: `Le groupe le plus relevé : ${durs[1].map(nom).join(', ')}.`,
      corps: Object.entries(e.groupes).map(([g, l]) => `${g} : ${l.map(nom).join(', ')}.`),
    });
  }
  const n = S.poste?.nation,
    [g, l] = (n && Object.entries(e.groupes ?? {}).findLast(([, x]) => x.includes(n))) || [];
  /* un groupe s'annonce une fois, même si la compétition ouvre d'autres phases ensuite */
  if (g && !(S.poste.vues ??= []).includes(`${e.id}-${g}`)) {
    S.poste.vues = [...S.poste.vues, `${e.id}-${g}`].slice(-30);
    vie.poster(m, {
      ...{ type: 'club', de: 'Fédération', lien: `selections/${e.id}`, important: true, objet: `${e.nom} : ${g}` },
      corps: [
        `Nos adversaires : ${l
          .filter((c) => c !== n)
          .map(nom)
          .join(', ')}.`,
      ],
    });
  }
}
/** Le club est prévenu quand un de ses joueurs se blesse avec son pays ; le sélectionneur aussi. */
export function blessure(m, { id, nation }) {
  const j = m.joueurs.get(id);
  if (!j?.blessure) return;
  if (m.moi && j.clubId === m.moi)
    vie.poster(m, {
      ...{ type: 'blessure', de: 'Service médical', lien: `joueur/${id}`, important: true },
      objet: `${j.nom} blessé en sélection`,
      corps: [
        `[[j:${id}]] s’est blessé avec : ${nom(nation)}. ${j.blessure.type}, retour prévu le ${j.blessure.fin.split('-').reverse().join('/')}.`,
      ],
    });
  else if (m.sel.poste?.nation === nation)
    vie.poster(m, {
      ...{ type: 'blessure', de: 'Médecin de la sélection', lien: 'selection', important: true },
      objet: `${j.nom} est blessé`,
      corps: [
        `${j.nom} : ${j.blessure.type.toLowerCase()}, retour prévu le ${j.blessure.fin.split('-').reverse().join('/')}.`,
      ],
    });
}

/* ---------- Retraites internationales ---------- */
/** Chaque été, des internationaux de plus de trente-trois ans s'arrêtent, surtout après un Mondial. */
export function retraites(m) {
  const S = m.sel,
    mondial = +m.date.slice(0, 4) % 4 === 2;
  for (const [id, s] of Object.entries(S.stats)) {
    const j = m.joueurs.get(id);
    if (!j || j.retraite || S.retraites[id] || s[0] < 15) continue;
    const age = J.ageDe(j, m.date);
    if (age < 33) continue;
    const R = generateur(S.graine, id, m.date.slice(0, 4), 'retraite');
    if (R() > (age - 31) * 0.09 * (mondial ? 1.8 : 1)) continue;
    S.retraites[id] = m.date;
    if (s[0] >= 80)
      noter(m, {
        ...{
          cle: `retraite-${id}`,
          genre: 'retraite',
          nations: [S.liens[id]?.nation].filter(Boolean),
          joueurs: [id],
          poids: 2,
        },
        texte: `${j.nom} met fin à sa carrière internationale après ${s[0]} sélections.`,
      });
  }
  for (const id of Object.keys(S.retraites))
    if (!m.joueurs.has(id) || m.joueurs.get(id).retraite) delete S.retraites[id];
}

/* ---------- Bilan d'un Mondial ---------- */
/** Tout ce que le musée et le rapport doivent montrer, pris dans les matchs joués. */
export function bilanMondial(m, e) {
  const S = m.sel,
    l = matchsDe(m, e),
    decrire = (id) => ({ nom: nomJoueur(m, id), num: 0 }),
    plat = (x) => {
      const cr = S.saison.compteRendu(x, decrire, nom);
      return {
        ...{ date: x.date, tour: x.tour, dom: x.dom, ext: x.ext, score: x.score, tab: x.tab ?? null },
        prolongation: Boolean(cr?.prolongation),
        /* les buteurs du tableau final seulement : le reste se lit dans les classements */
        ...(e.groupes[x.tour] ? {} : { buts: (cr?.buts ?? []).map((b) => [b.camp, b.nom, b.min, b.csc ? 1 : 0]) }),
      };
    },
    p = palmaresDe(m, e),
    zones = ['UEFA', 'CAF', 'AFC', 'CONCACAF', 'CONMEBOL', 'OFC'],
    surprises = S.journal.filter((x) => x.genre === 'surprise' && x.date >= e.dates[0]).map((x) => x.texte);
  return {
    ...{ annee: e.annee, hotes: e.hotes, fictif: !K.HOTES[`CDM-${e.annee}`], dates: e.dates, regles: e.regles },
    ...{ vainqueur: e.vainqueur, finaliste: e.finaliste, troisieme: e.troisieme },
    participants: e.participants,
    qualification: Object.fromEntries(
      zones.map((z) => {
        const q = S.editions[`QCDM-${z}-${e.annee}`];
        return [z, { qualifies: q?.qualifies ?? [], barragistes: q?.barragistes ?? [] }];
      }),
    ),
    barrages: S.editions[`BARRAGES-${e.annee}`]?.qualifies ?? [],
    groupes: Object.fromEntries(Object.keys(e.groupes).map((g) => [g, tableDe(m, e, g)])),
    troisiemes: e.troisiemes,
    matchs: l.map(plat),
    ...p,
    surprises,
    objectifs: e.objectifs ?? {},
    coachs: Object.fromEntries(
      [e.vainqueur, e.finaliste, e.troisieme].filter(Boolean).map((c) => [c, S.coachs[c].coach.id]),
    ),
    composition: (S.appels[e.vainqueur]?.liste ?? []).map((x) => [
      x.id,
      nomJoueur(m, x.id),
      personne(m, x.id)?.poste ?? null,
    ]),
  };
}
