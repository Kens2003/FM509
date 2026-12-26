/**
 * Vie du club dans l'aperçu : messages, offres, finances, staff, articles, objectifs. Les clubs, les joueurs et leurs
 * arrivées viennent de la base ; les offres, blessures, comptes mensuels et membres du staff sont simulés.
 */
import { ajouterJours, lundiDe, euros, date, pluriel, nombre, ecartJours } from '../interface/noyau/format.js';
import { appliquerStyle, changerFormation } from '../interface/tactique/composition.js';
import { hasard, grain } from './hasard.js';
import * as R from '../interface/sources/raccordement.js';
import { NOMS } from './noms.js';

const nomH = (H) => `${H.un(NOMS.es[0])} ${H.un(NOMS.es[1])}`;
const arr = (v, p) => Math.round(v / p) * p;
export const salaireAttendu = (j) =>
  arr((j.contrat?.salaire ?? 500000) * (j.age < 25 ? 1.25 : j.age > 31 ? 0.95 : 1.1), 10000);
const parValeur = (a, b) => (b.valeur ?? 0) - (a.valeur ?? 0);
/** Clubs d'un championnat, du plus fort au moins fort. */
const rang = (s, comp) =>
  s.clubs.filter((c) => c.comp === comp && c.id !== s.clubId).sort((a, b) => b.niveau - a.niveau);

export function tireurs(ef, compo) {
  const xi = ef.filter((j) => compo.xi.includes(j.id) && j.poste !== 'G'),
    par = (k) => [...xi].sort((a, b) => b.attributs.technique[k] - a.attributs.technique[k]).map((j) => j.id);
  return {
    penalties: par('Penaltys').slice(0, 4),
    coupsFrancs: par('Coups francs').slice(0, 4),
    corners: par('Corners').slice(0, 4),
  };
}
export function tactiques(s) {
  const de = (id) => s.joueur(id);
  return [
    { id: 't1', nom: 'Onze habituel', modifieLe: '2027-01-16', compo: structuredClone(s.compo) },
    {
      id: 't2',
      nom: 'Fermer le match',
      modifieLe: '2026-12-05',
      compo: { ...changerFormation(s.compo, '5-3-2', de), consignes: appliquerStyle('contre') },
    },
    {
      id: 't3',
      nom: 'Pousser à domicile',
      modifieLe: '2026-11-21',
      compo: { ...changerFormation(s.compo, '4-2-4', de), consignes: appliquerStyle('pressing') },
    },
  ].map((t) => (t.modifieLe > s.date ? { ...t, modifieLe: s.date } : t));
}
export function evolution(j) {
  if (!j) return null;
  const H = hasard(grain(j.id + 'evo')),
    n = Math.min(5, Math.max(2, j.age - 16)),
    moy = (g) => {
      const v = Object.values(j.attributs[g]);
      return v.reduce((a, b) => a + b, 0) / v.length;
    };
  const serie = (g) => {
    let v = moy(g);
    const r = [Math.round(v * 10) / 10];
    for (let k = 1; k < n; k++) {
      const a = j.age - k;
      v -= a < 24 ? H.entre(10, 42) / 10 : a < 30 ? H.entre(-6, 12) / 10 : -H.entre(2, 16) / 10;
      r.unshift(Math.round(v * 10) / 10);
    }
    return r;
  };
  return {
    saisons: Array.from({ length: n }, (_, k) => `${2027 - n + k}-${String(28 - n + k).padStart(2, '0')}`),
    technique: serie('technique'),
    physique: serie('physique'),
    mental: serie('mental'),
  };
}
/* ---------- Installation ---------- */
export function installer(s) {
  const H = hasard(2027);
  s.nMsg = 0;
  s.nOffre = 100;
  s.manager = manager(s);
  if (s.clubId) s.monClub.entraineur = s.manager.nom;
  palmares(s);
  articles(s);
  if (!s.clubId) {
    s.academie = [];
    s.poster({
      type: 'club',
      de: 'Fédération',
      objet: 'Votre situation',
      corps: ['Vous êtes libre de tout contrat. Les clubs intéressés vous écriront ici.'],
    });
    const [a, b] = [s.classement('L00003').at(-1), s.classement('L00004').at(-4)];
    s.opportunites = [a, b, s.classement('L00003').at(-5)].map(({ clubId }, i) => ({
      clubId,
      detail: i ? 'Cherche un nouveau manager' : 'Cherche à éviter la relégation',
    }));
    return;
  }
  const saison = s.scenario === 'saison';
  const ef = s.effectif();
  if (saison) {
    const libres = ef.filter((j) => !j.blessure && j.numero > 12);
    const [a, b] = [libres.find((j) => j.poste === 'DC'), libres.find((j) => ['MC', 'AD'].includes(j.poste))];
    const poser = (j, type, gravite, d, m, M) =>
      j &&
      (j.blessure = {
        type,
        gravite,
        debut: ajouterJours(s.date, -d),
        retourMin: ajouterJours(s.date, m),
        retourMax: ajouterJours(s.date, M),
        fin: ajouterJours(s.date, M - 1),
      });
    poser(a, 'Lésion du ligament du genou', 90, 41, 75, 105);
    poser(b, 'Élongation à la cuisse', 30, 8, 5, 11);
  }
  staff(s, H);
  finances(s, H);
  objectifs(s);
  const proch = s.prochains(s.clubId, 8);
  if (saison && proch.length > 5) {
    // Une seule rencontre reportée, à une date qui laisse trois jours de repos aux deux équipes.
    const libre = (x) => {
      const d = ajouterJours(x.date, 3);
      return (
        !s.matchs.some(
          (y) =>
            y !== x && [y.dom, y.ext].some((c) => c === x.dom || c === x.ext) && Math.abs(ecartJours(y.date, d)) < 3,
        ) && !s.tours.some((t) => Math.abs(ecartJours(t.date, d)) < 2)
      );
    };
    const r = proch.slice(2, 7).find((x) => x.comp !== s.coupe.id && libre(x));
    if (r)
      Object.assign(r, { dateInitiale: r.date, date: ajouterJours(r.date, 3), statut: 'reprogramme', heure: '20:30' });
    Object.assign(proch.at(-1), { statut: 'aconfirmer', heure: null });
  }
  s.evenements = [
    { id: 'e1', date: '2026-07-06', type: 'club', titre: 'Reprise de l’entraînement', ic: 'faPersonRunning' },
    ...R.evenements(s.competition(s.monClub.comp)),
    { id: 'e3', date: '2027-02-09', type: 'club', titre: 'Assemblée du club', ic: 'faBuildingColumns' },
    { id: 'e4', date: '2026-08-01', type: 'club', titre: 'Présentation de l’équipe', ic: 'faBullhorn' },
  ];
  if (saison) {
    offres(s);
    rapports(s);
    messages(s);
  } else if (s.scenario === 'debut')
    s.poster({
      type: 'club',
      de: 'Direction',
      objet: 'Bienvenue dans la nouvelle saison',
      corps: [
        `Le championnat reprend le ${date(s.competition(s.monClub.comp).debut)}. Prenez le temps de préparer votre onze.`,
      ],
    });
  else finSaison(s);
  actualiser(s);
}

/** Manager fictif, nommé au club cet été ; son passé suit les classements réels de son ancien club. */
function manager(s) {
  const ancien = rang(s, 'L00003').find((c) => c.precedentes.length > 1 && c.precedentes.every((x) => x.rang > 3)),
    ordre = (n) => (n === 1 ? '1er' : `${n}e`);
  return {
    nom: 'Camille Dorval',
    nationalite: 'FRA',
    age: 41,
    profil: 'confirme',
    avatar: { coupe: 'courte', tenue: 'costume', couleur: '#ff4000' },
    reputation: 'Internationale',
    depuis: '2026-07-01',
    carriere: ancien.precedentes.slice(0, 2).map((x) => {
      const v = Math.floor((x.points - 6) / 3),
        n = x.points - 3 * v;
      return {
        saison: x.saison,
        clubId: ancien.id,
        v,
        n,
        d: x.matchs - v - n,
        resultat: `${ordre(x.rang)} du championnat`,
      };
    }),
    contrats: [
      { clubId: s.clubId, debut: '2026-07-01', fin: '2029-06-30', salaire: 9000000 },
      { clubId: ancien.id, debut: '2024-07-01', fin: '2026-06-30', salaire: 2400000 },
    ].filter((x) => x.clubId),
    distinctions: [],
  };
}
function palmares(s) {
  s.palmares = [...R.palmares(s.clubs, s.competitions, s.saison), ...s.titresCoupe];
  if (s.scenario === 'fin')
    for (const c of s.competitions) {
      const fin = c.type === 'coupe' ? s.parcours(c.id)[3].matchs[0] : null,
        cl = s.classement(c.id);
      const g = fin ? (s.issue(fin, fin.dom) === 'V' ? fin.dom : fin.ext) : cl[0].clubId;
      s.palmares.unshift({
        id: `${c.id}-2026`,
        comp: c.id,
        saison: s.saison,
        clubId: g,
        finalisteId: fin ? (g === fin.dom ? fin.ext : fin.dom) : cl[1].clubId,
      });
    }
}
/** Budget annuel de la base, réparti mois par mois ; les salaires et les achats sont ceux de l'effectif. */
function finances(s, H) {
  const f = R.finances(s.base.club(s.clubId)),
    masse = s.effectif().reduce((t, j) => t + (j.contrat?.salaire ?? 0), 0),
    achats = s.transferts.filter((t) => t.vers === s.clubId).reduce((t, x) => t + (x.montant ?? 0), 0),
    mois = [],
    varier = (v) => arr(v * (H.entre(90, 110) / 100), 10000),
    frais = Math.max(0, f.totalD - masse) / 12,
    matchs = s.matchs.filter((x) => x.dom === s.clubId && x.comp === s.monClub.comp).length;
  let treso = f.tresorerie + achats;
  for (let m = '2026-07-01'; m.slice(0, 7) <= s.date.slice(0, 7); m = ajouterJours(m, 32).slice(0, 8) + '01') {
    const dom = s.matchs.filter((x) => x.dom === s.clubId && x.date.slice(0, 7) === m.slice(0, 7)).length;
    const recettes = {
      Billetterie: dom * varier(f.recettes.Billetterie / matchs),
      'Droits télévisés': m.slice(5, 7) === '07' ? 0 : arr(f.recettes['Droits télévisés'] / 11, 10000),
      Partenaires: varier(f.recettes.Sponsors / 12),
      Boutique: varier(f.recettes.Commerce / 12),
    };
    const depenses = {
      Salaires: Math.round(masse / 12),
      Fonctionnement: varier(frais * 0.9),
      Académie: arr(frais * 0.06, 10000),
      Déplacements: varier(frais * 0.04),
    };
    if (m === '2026-07-01' && achats) depenses.Transferts = achats;
    const r = Object.values(recettes).reduce((a, b) => a + b, 0),
      d = Object.values(depenses).reduce((a, b) => a + b, 0);
    treso += r - d;
    mois.push({ mois: m, recettes, depenses, totalR: r, totalD: d, tresorerie: treso });
  }
  s.finances = {
    transferts: { initial: achats + f.transferts.initial, utilise: achats, engage: 0 },
    salaires: { plafond: Math.max(f.salaires.plafond, arr(masse * 1.09, 100000)), utilise: masse, engage: 0 },
    tresorerie: treso,
    mois,
    responsable: s.staff.find((x) => x.fonction === 'Responsable financier').nom,
  };
}
const METIERS = [
  ['adjoints', 'Entraîneur adjoint', { Tactique: 78, Animation: 74, 'Lecture du jeu': 81 }],
  ['adjoints', 'Entraîneur des gardiens', { Technique: 82, Réflexes: 77, Placement: 73 }],
  ['preparateurs', 'Préparateur physique', { Endurance: 84, Récupération: 72, Prévention: 70 }],
  ['preparateurs', 'Analyste vidéo', { Analyse: 80, Synthèse: 76 }],
  ['recruteurs', 'Responsable du recrutement', { Évaluation: 83, Réseau: 79, Jeunes: 68 }],
  ['recruteurs', 'Recruteur', { Évaluation: 71, Réseau: 66, Jeunes: 77 }],
  ['recruteurs', 'Recruteur', { Évaluation: 69, Réseau: 74, Jeunes: 62 }],
  ['medical', 'Médecin du club', { Diagnostic: 86, Suivi: 80 }],
  ['medical', 'Kinésithérapeute', { Rééducation: 78, Prévention: 75 }],
  ['administratif', 'Responsable financier', { Gestion: 82, Négociation: 70 }],
  ['administratif', 'Directeur de l’académie', { Formation: 79, Organisation: 77 }],
];
/** Un nom qu'aucun joueur ne porte déjà. */
function nomLibre(s, H) {
  let nom;
  do nom = nomH(H);
  while (s.joueurs.some((j) => j.nom === nom));
  return nom;
}
function staff(s, H) {
  s.staff = METIERS.map(([groupe, fonction, competences], i) => ({
    id: `s${i + 1}`,
    nom: nomLibre(s, H),
    groupe,
    fonction,
    clubId: s.clubId,
    age: H.entre(33, 61),
    nationalite: H.chance(0.75) ? 'ESP' : H.un(['ARG', 'POR', 'ITA', 'FRA']),
    competences,
    avatar: {
      coupe: H.un(['courte', 'longue', 'chignon', 'aucune', 'casquette']),
      tenue: H.un(['survetement', 'col', 'chemise']),
      couleur: '#ff4000',
    },
    contrat: {
      debut: `${H.entre(2021, 2026)}-07-01`,
      fin: `${H.entre(2027, 2029)}-06-30`,
      salaire: H.entre(6, 30) * 10000,
    },
    parcours: [
      {
        annees: '2017 – 2021',
        poste: fonction,
        lieu: H.un(s.clubs.filter((c) => c.pays === s.monClub.pays && c.id !== s.clubId)).nom,
      },
    ],
  }));
}
function objectifs(s) {
  const cl = s.classement(s.monClub.comp).find((x) => x.clubId === s.clubId),
    encoreCoupe = s.prochains(s.clubId, 60).some((m) => m.comp === s.coupe.id) || s.scenario === 'debut',
    tour = Math.max(
      0,
      ...s
        .resultats(s.clubId)
        .filter((m) => m.comp === s.coupe.id)
        .map((m) => m.journee),
    ),
    fini = s.scenario === 'fin';
  const quart = tour >= 2 ? 'atteint' : encoreCoupe ? 'bonnevoie' : 'manque';
  s.objectifs = [
    {
      id: 'ob1',
      nom: `Remporter ${s.competition(s.monClub.comp).nom}`,
      importance: 'Essentiel',
      echeance: s.competition(s.monClub.comp).fin,
      comp: s.monClub.comp,
      statut: !cl.mj ? null : cl.place === 1 ? (fini ? 'atteint' : 'bonnevoie') : fini ? 'manque' : 'surveiller',
      detail: cl.mj
        ? `Place actuelle : ${cl.place} sur ${s.competition(s.monClub.comp).clubs.length}.`
        : 'Le championnat n’a pas commencé.',
    },
    {
      id: 'ob2',
      nom: 'Atteindre les quarts de finale de la Copa del Rey',
      importance: 'Important',
      echeance: s.tours[1].date,
      comp: s.coupe.id,
      statut: s.scenario === 'debut' ? null : quart,
      detail: tour
        ? `Dernier tour joué : ${s.parcours(s.coupe.id)[tour - 1].nom.toLowerCase()}.`
        : 'La compétition n’a pas commencé.',
    },
    {
      id: 'ob3',
      nom: 'Respecter le plafond de masse salariale',
      importance: 'Important',
      echeance: '2027-06-30',
      comp: null,
      statut: 'bonnevoie',
      detail: `Masse salariale : ${euros(s.finances.salaires.utilise)} par an pour un plafond de ${euros(s.finances.salaires.plafond)}.`,
    },
  ];
  s.decisionsDirection = [
    { date: '2026-07-08', texte: 'Les objectifs de la saison ont été fixés avec le manager.' },
    { date: '2026-07-01', texte: 'Signature du manager pour trois saisons.' },
  ].filter((x) => x.date <= s.date);
}
function offres(s) {
  const mien = s
      .effectif()
      .filter((j) => !j.blessure)
      .sort(parValeur),
    ext = (club, poste) => {
      const l = s.effectif(club.id).sort(parValeur);
      return l.find((j) => j.poste === poste) ?? l[0];
    },
    [liga, premier, serieA, allemagne, france] = ['L00003', 'L00001', 'L00007', 'L00009', 'L00005'].map((c) =>
      rang(s, c),
    ),
    [acheteur, second] = [premier[1], france[2]],
    j1 = mien[1],
    j2 = ext(liga[2], 'AG'),
    j3 = ext(serieA[3], 'DC'),
    j4 = ext(allemagne[2], 'MC'),
    j5 = mien.at(-3),
    d = (n) => ajouterJours(s.date, n);
  const o = (id, sens, j, clubId, montant, bonus, dt, ech, statut, historique, plus = {}) => ({
    id,
    sens,
    joueurId: j.id,
    clubId,
    type: 'Achat',
    montant,
    bonus,
    date: d(dt),
    echeance: d(ech),
    statut,
    historique: historique.map(([n, par, m, b, texte]) => ({ date: d(n), par, montant: m, bonus: b, texte })),
    ...plus,
  });
  const v = (j, k) => arr(j.valeur * k, 100000);
  s.offres = [
    o('o1', 'recue', j1, acheteur.id, v(j1, 1.1), 500000, -1, 4, 'attente', [[-1, 'eux', v(j1, 1.1), 500000]]),
    o(
      'o2',
      'envoyee',
      j2,
      j2.clubId,
      v(j2, 0.9),
      0,
      -3,
      2,
      'contre',
      [
        [-3, 'nous', v(j2, 0.9), 0],
        [-1, 'eux', v(j2, 1.2), 0],
      ],
      { contre: v(j2, 1.2) },
    ),
    o('o3', 'envoyee', j3, j3.clubId, v(j3, 0.75), 0, -16, -11, 'expiree', [[-16, 'nous', v(j3, 0.75), 0]]),
    o('o4', 'envoyee', j4, j4.clubId, v(j4, 0.6), 0, -12, -7, 'refusee', [
      [-12, 'nous', v(j4, 0.6), 0],
      [-11, 'eux', null, null, 'Offre jugée insuffisante'],
    ]),
    o('o5', 'recue', j5, second.id, v(j5, 0.7), 0, -9, -4, 'refusee', [
      [-9, 'eux', v(j5, 0.7), 0],
      [-8, 'nous', null, null, 'Offre refusée'],
    ]),
  ];
}
function rapports(s) {
  const H = hasard(31),
    l = s.joueurs.filter(
      (j) => j.clubId !== s.clubId && j.age < 23 && j.niveau > s.monClub.niveau - 9 && j.niveau < s.monClub.niveau,
    );
  s.rapportsRecrutement = [0, 1, 2, 3, 4, 5].map((i) => {
    const j = l[Math.floor(((i + 0.5) * l.length) / 6)],
      tous = Object.entries(Object.assign({}, ...Object.values(j.attributs)))
        .filter(([, n]) => n !== null)
        .sort((a, b) => b[1] - a[1]);
    return {
      id: `r${i}`,
      joueurId: j.id,
      date: ajouterJours(s.date, -H.entre(2, 40)),
      auteurId: `s${5 + (i % 3)}`,
      forces: tous.slice(0, 3).map(([k]) => k),
      faiblesses: tous.slice(-2).map(([k]) => k),
      certitude: ['Élevée', 'Moyenne', 'Moyenne', 'Faible'][H.entre(0, 3)],
    };
  });
}
function messages(s) {
  const o = s.offres[0],
    j = s.joueur(o.joueurId),
    d = (n) => ajouterJours(s.date, n),
    dern = s.resultats(s.clubId, 1)[0],
    blesse = s.effectif().filter((x) => x.blessure)[0],
    fin = s.effectif().find((x) => x.contrat?.fin === '2027-06-30' && !x.blessure);
  const l = [
    dern && {
      date: dern.date,
      type: 'match',
      de: 'Analyste vidéo',
      lu: true,
      objet: `Rapport : ${s.club(dern.dom).court} ${dern.score.join(' – ')} ${s.club(dern.ext).court}`,
      corps: [
        `Le compte rendu de [[m:${dern.id}|la rencontre]] est disponible.`,
        `[[j:${dern.cr.homme.id}]] a été le meilleur joueur du match avec ${nombre(dern.cr.homme.note, 1)}.`,
      ],
      lien: `rapport/${dern.id}`,
    },
    blesse && {
      date: d(-8),
      type: 'blessure',
      de: 'Médecin du club',
      lu: true,
      objet: `${blesse.court} : point médical`,
      corps: [
        `[[j:${blesse.id}]] souffre de la blessure suivante : ${blesse.blessure.type.toLowerCase()}.`,
        `Retour estimé entre le ${date(blesse.blessure.retourMin)} et le ${date(blesse.blessure.retourMax)}.`,
      ],
      lien: 'preparation?onglet=medical',
    },
    {
      date: d(-5),
      type: 'club',
      de: 'Direction',
      lu: true,
      objet: 'Point sur les objectifs',
      corps: [s.objectifs[0].detail, 'Nous suivrons l’évolution après chaque journée.'],
      lien: 'manager?onglet=objectifs',
    },
    fin && {
      date: d(-3),
      type: 'staff',
      de: 'Entraîneur adjoint',
      objet: `Contrat de ${fin.court}`,
      corps: [
        `Le contrat de [[j:${fin.id}]] se termine le 30 juin 2027.`,
        'Une prolongation peut être proposée depuis sa fiche.',
      ],
      lien: `joueur/${fin.id}?onglet=contrat`,
    },
    {
      date: d(-2),
      type: 'staff',
      de: 'Responsable du recrutement',
      objet: 'Nouveaux rapports disponibles',
      corps: ['Six joueurs observés sont à consulter.', `Le premier est [[j:${s.rapportsRecrutement[0].joueurId}]].`],
      lien: 'transferts?onglet=rapports',
    },
    {
      date: d(-1),
      type: 'offre',
      de: s.club(s.offres[1].clubId).nom,
      objet: `Contre-offre pour ${s.joueur(s.offres[1].joueurId).court}`,
      corps: [`[[c:${s.offres[1].clubId}]] demande ${euros(s.offres[1].contre)} pour [[j:${s.offres[1].joueurId}]].`],
      lien: 'offre/o2',
    },
    {
      date: d(0),
      type: 'offre',
      de: s.club(o.clubId).nom,
      important: true,
      objet: `Offre pour ${j.court}`,
      corps: [
        `[[c:${o.clubId}]] propose ${euros(o.montant)}, plus ${euros(o.bonus)} de bonus, pour [[j:${j.id}]].`,
        'La direction vous demande de trancher avant de poursuivre.',
      ],
      lien: 'offre/o1',
      decision: {
        bloquante: true,
        offreId: 'o1',
        echeance: o.echeance,
        reponse: null,
        options: [
          { id: 'refuser', nom: 'Refuser l’offre' },
          { id: 'accepter', nom: 'Accepter l’offre', confirmer: `${j.court} quittera le club immédiatement.` },
        ],
      },
    },
  ].filter(Boolean);
  for (const m of l) s.poster(m);
  s.messages.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.decision ? 1 : 0) - (a.decision ? 1 : 0)));
}
function finSaison(s) {
  const l = s.meilleurs('note', { clubId: s.clubId, n: 1 })[0];
  s.bilanSaison = { saison: s.saison, joueurId: l?.j.id ?? null, prochaine: '2027-2028' };
  s.poster({
    type: 'club',
    de: 'Direction',
    objet: 'Le bilan de la saison est prêt',
    corps: ['La saison 2026-2027 est terminée. Le bilan complet est disponible.'],
    lien: 'bilan',
  });
}

export function messageMatch(s, m) {
  s.poster({
    type: 'match',
    de: 'Analyste vidéo',
    objet: `Rapport : ${s.club(m.dom).court} ${m.score.join(' – ')} ${s.club(m.ext).court}`,
    corps: [`Le compte rendu de [[m:${m.id}|la rencontre]] est disponible.`],
    lien: `rapport/${m.id}`,
  });
  actualiser(s);
}
export function reponseClub(s, o) {
  const j = s.joueur(o.joueurId),
    c = s.club(o.clubId),
    k = (o.montant + o.bonus * 0.5) / j.valeur;
  if (k >= 1.12) {
    o.statut = 'acceptee';
    o.historique.push({ date: s.date, par: 'eux', texte: 'Offre acceptée' });
  } else if (k >= 0.8) {
    o.statut = 'contre';
    o.contre = arr(j.valeur * 1.15, 50000);
    o.echeance = ajouterJours(s.date, 5);
    o.historique.push({ date: s.date, par: 'eux', montant: o.contre, bonus: 0 });
  } else {
    o.statut = 'refusee';
    o.historique.push({ date: s.date, par: 'eux', texte: 'Offre jugée insuffisante' });
  }
  const fin = { acceptee: 'accepte votre offre', contre: 'propose un autre montant', refusee: 'refuse votre offre' }[
    o.statut
  ];
  s.poster({
    type: 'offre',
    de: c.nom,
    objet: `Réponse pour ${j.court}`,
    corps: [`[[c:${c.id}]] ${fin} pour [[j:${j.id}]].`],
    lien: `offre/${o.id}`,
  });
}

/* ---------- Ce qui se déduit chaque jour ---------- */
export function actualiser(s) {
  if (!s.clubId) return;
  const ef = s.effectif();
  s.medical = [...ef, ...s.academie]
    .filter((j) => j.blessure)
    .map((j) => ({
      joueurId: j.id,
      ...j.blessure,
      progres: Math.min(
        98,
        Math.round(
          (100 * ecartJours(j.blessure.debut, s.date)) /
            Math.max(1, ecartJours(j.blessure.debut, j.blessure.retourMax)),
        ),
      ),
    }));
  semaine(s);
  const c = [],
    proch = s.prochains(s.clubId, 1)[0],
    fatigues = ef.filter((j) => j.condition < 72 && !j.blessure),
    contrats = ef.filter((j) => j.contrat?.fin === '2027-06-30');
  if (proch) {
    const adv = s.club(proch.dom === s.clubId ? proch.ext : proch.dom),
      cl = s.classement(s.monClub.comp).find((x) => x.clubId === adv.id);
    if (cl?.mj && cl.place <= 4)
      c.push({
        id: 'c1',
        ic: 'faBullseye',
        priorite: 'haute',
        titre: 'Adversaire du haut de tableau',
        texte: `[[c:${adv.id}]] est ${cl.place}e avec ${pluriel(cl.pts, 'point')}.`,
        lien: `rencontre/${proch.id}`,
        action: 'Préparer',
      });
  }
  if (fatigues.length)
    c.push({
      id: 'c2',
      ic: 'faBatteryQuarter',
      priorite: 'haute',
      titre: `${pluriel(fatigues.length, 'joueur')} à ménager`,
      texte: `[[j:${fatigues[0].id}]] est à ${fatigues[0].condition} % de sa condition physique.`,
      lien: 'preparation?onglet=condition',
      action: 'Voir la condition',
    });
  if (s.medical.length)
    c.push({
      id: 'c3',
      ic: 'faKitMedical',
      priorite: 'moyenne',
      titre: pluriel(s.medical.length, 'joueur blessé', 'joueurs blessés'),
      texte: `Le premier retour possible est celui de [[j:${[...s.medical].sort((a, b) => (a.retourMin < b.retourMin ? -1 : 1))[0].joueurId}]].`,
      lien: 'preparation?onglet=medical',
      action: 'Centre médical',
    });
  if (contrats.length)
    c.push({
      id: 'c4',
      ic: 'faFileSignature',
      priorite: 'moyenne',
      titre: `${pluriel(contrats.length, 'contrat')} à échéance`,
      texte: 'Ces contrats se terminent le 30 juin 2027.',
      lien: 'effectif?tri=contrat:asc',
      action: 'Voir les contrats',
    });
  s.conseils = c;
  s.evenements = [
    ...s.evenements.filter((e) => e.type !== 'blessure'),
    ...s.medical.map((m) => ({
      id: `b${m.joueurId}`,
      date: m.retourMin,
      type: 'blessure',
      titre: `Retour possible : ${s.joueur(m.joueurId).court}`,
      joueurId: m.joueurId,
      ic: 'faKitMedical',
    })),
  ];
  s.version++;
}
function semaine(s) {
  const l = lundiDe(s.date);
  s.semaine = Array.from({ length: 7 }, (_, i) => {
    const d = ajouterJours(l, i),
      match = s.matchsDe(s.clubId).find((m) => m.date === d),
      veille = s.matchsDe(s.clubId).find((m) => m.date === ajouterJours(d, 1)),
      lendemain = s.matchsDe(s.clubId).find((m) => m.date === ajouterJours(d, -1));
    if (match)
      return { date: d, type: 'Match', ic: 'faFutbol', intensite: 3, matchId: match.id, detail: 'Jour de rencontre' };
    if (lendemain)
      return {
        date: d,
        type: 'Récupération',
        ic: 'faHeartPulse',
        intensite: 1,
        detail: 'Soins, étirements et travail léger',
      };
    if (veille)
      return {
        date: d,
        type: 'Mise en place',
        ic: 'faChessBoard',
        intensite: 1,
        detail: 'Placement collectif et coups de pied arrêtés',
      };
    return [
      { type: 'Repos', ic: 'faMugHot', intensite: 0, detail: 'Journée libre' },
      { type: 'Travail physique', ic: 'faDumbbell', intensite: 3, detail: 'Endurance et puissance' },
      { type: 'Jeu collectif', ic: 'faPeopleGroup', intensite: 2, detail: 'Conservation et transitions' },
      { type: 'Technique', ic: 'faFutbol', intensite: 2, detail: 'Passe, contrôle et finition' },
      { type: 'Tactique', ic: 'faChessBoard', intensite: 2, detail: 'Pressing et sorties de balle' },
      { type: 'Repos', ic: 'faMugHot', intensite: 0, detail: 'Journée libre' },
      { type: 'Repos', ic: 'faMugHot', intensite: 0, detail: 'Journée libre' },
    ].map((x) => ({ ...x, date: d }))[i];
  });
}
/** Championnat suivi par les articles, avec ou sans club. */
const COMP = 'L00003';
function articles(s) {
  const ligue = s.competition(COMP);
  if (s.scenario === 'debut') {
    s.articles = [
      {
        id: 'a0',
        date: '2026-08-01',
        categorie: 'Championnat',
        titre: `${ligue.nom} : la reprise fixée au ${date(ligue.debut)}`,
        resume: `${ligue.clubs.length} clubs au départ de la saison ${s.saison}.`,
        corps: [
          `[[k:${COMP}]] reprend le ${date(ligue.debut)}.`,
          `Les ${ligue.clubs.length} clubs disputeront ${ligue.journees} journées.`,
        ],
        clubs: ligue.clubs.slice(0, 2),
      },
    ];
    return;
  }
  const cl = s.classement(COMP),
    [a, b] = cl,
    but = s.meilleurs('buts', { niveau: 1, n: 3 }),
    butF = s.meilleurs('buts', { comp: COMP, n: 1 })[0],
    pas = s.meilleurs('passes', { niveau: 1, n: 1 })[0],
    der = cl[cl.length - 1],
    t = [...s.transferts].sort((x, y) => (y.montant ?? 0) - (x.montant ?? 0))[0],
    large = s.matchs
      .filter((m) => m.score)
      .sort(
        (x, y) => Math.abs(y.score[0] - y.score[1]) - Math.abs(x.score[0] - x.score[1]) || (x.date < y.date ? 1 : -1),
      )[0],
    d = (n) => ajouterJours(s.date, n),
    N = (id) => s.club(id);
  s.articles = [
    {
      id: 'a1',
      date: d(-1),
      categorie: 'Championnat',
      titre: `${N(a.clubId).nom} en tête de ${ligue.nom}`,
      resume: `${pluriel(a.pts, 'point')} après ${pluriel(a.mj, 'match', 'matchs')}, ${a.pts - b.pts ? `${pluriel(a.pts - b.pts, 'longueur')} devant ${N(b.clubId).court}` : `à égalité avec ${N(b.clubId).court}`}.`,
      corps: [
        `Avec ${pluriel(a.v, 'victoire')} en ${pluriel(a.mj, 'match', 'matchs')}, [[c:${a.clubId}]] occupe la première place de [[k:${COMP}]].`,
        `[[c:${b.clubId}]] suit avec ${pluriel(b.pts, 'point')}. En bas du tableau, [[c:${der.clubId}]] compte ${pluriel(der.pts, 'point')}.`,
      ],
      clubs: [a.clubId, b.clubId],
    },
    {
      id: 'a2',
      date: d(-2),
      categorie: 'Buteurs',
      titre: `${but[0].j.nom}, meilleur buteur des grands championnats`,
      resume: `${pluriel(but[0].v, 'but')} en ${pluriel(but[0].matchs, 'match', 'matchs')} avec ${N(but[0].j.clubId).nom}.`,
      corps: [
        `[[j:${but[0].j.id}]] mène le classement des premières divisions avec ${pluriel(but[0].v, 'but')}.`,
        `Suivent [[j:${but[1].j.id}]] (${but[1].v}) et [[j:${but[2].j.id}]] (${but[2].v}).`,
        `En [[k:${COMP}]], le meilleur total appartient à [[j:${butF.j.id}]], avec ${pluriel(butF.v, 'but')}.`,
      ],
      joueurs: [but[0].j.id],
      clubs: [but[0].j.clubId],
    },
    {
      id: 'a3',
      date: d(-4),
      categorie: 'Transferts',
      titre: `${s.joueur(t.joueurId).nom}, transfert marquant de l’année`,
      resume: `${N(t.vers).nom} a versé ${euros(t.montant)} à ${N(t.de).nom}.`,
      corps: [
        `[[j:${t.joueurId}]] a quitté ${N(t.de).nom}. C’est le montant connu le plus élevé de l’année parmi les arrivées de ${ligue.nom}.`,
        `[[c:${t.vers}]] a déboursé ${euros(t.montant)}.`,
      ],
      joueurs: [t.joueurId],
      clubs: [t.vers],
    },
    {
      id: 'a4',
      date: d(-6),
      categorie: 'Résultats',
      titre: `${N(large.dom).court} – ${N(large.ext).court} : l’écart le plus large de la saison`,
      resume: `Score final : ${large.score.join(' – ')}.`,
      corps: [
        `Aucune rencontre n’a produit un écart plus important que [[m:${large.id}|celle du ${date(large.date)}]] entre [[c:${large.dom}]] et [[c:${large.ext}]].`,
      ],
      clubs: [large.dom, large.ext],
    },
    {
      id: 'a5',
      date: d(-7),
      categorie: 'Passeurs',
      titre: `${pas.j.nom} mène le classement des passeurs`,
      resume: `${pluriel(pas.v, 'passe décisive', 'passes décisives')} depuis le début de la saison.`,
      corps: [
        `[[j:${pas.j.id}]] ([[c:${pas.j.clubId}]]) a délivré ${pluriel(pas.v, 'passe décisive', 'passes décisives')} en ${pluriel(pas.matchs, 'match', 'matchs')}.`,
      ],
      joueurs: [pas.j.id],
      clubs: [pas.j.clubId],
    },
  ];
}
