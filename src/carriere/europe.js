/**
 * La vie des coupes d'Europe : primes au fil des résultats, places de la saison suivante, et clubs extérieurs dont
 * l'effectif change chaque année. Aucun accès à la page.
 */
import { generateur } from '../donnees/services/hasard.js';
import { estimerPotentiel } from '../donnees/services/calculPotentiel.js';
import { postesJouables } from '../donnees/configuration/postesProches.js';
import { EXTERNES, inventer, noter } from '../competitions/externes.js';
import { EUROPE } from '../competitions/formats.js';
import { PRIMES_UEFA, primeDuRang, primeDuTour } from '../competitions/primes.js';
import { classerPhase } from '../competitions/tirage.js';
import { mouvement } from './finances.js';
import * as J from './joueurs.js';
import * as vie from './vie.js';

/* ---------- Primes ---------- */
const verser = (m, id, montant) => {
  const c = m.clubs.get(id);
  if (c?.ligue && montant) mouvement(c.fin, montant, 'Primes européennes');
};
/** Coup d'envoi d'une saison : la prime de participation. */
export function ouvrir(m) {
  for (const id of EUROPE) for (const c of m.epreuves[id].clubs) verser(m, c, PRIMES_UEFA[id].depart);
}
/** Après un match de la phase de ligue : victoire ou nul. */
export function apresMatch(m, x) {
  const p = PRIMES_UEFA[x.comp];
  if (!p || x.tour || !x.score) return;
  const [a, b] = x.score;
  if (a === b) for (const c of [x.dom, x.ext]) verser(m, c, p.nul);
  else verser(m, a > b ? x.dom : x.ext, p.victoire);
}
/** Un tour vient d'être tiré : prime de classement après la phase de ligue, puis prime du tour atteint. */
export function tourTire(m, e, neuves) {
  if (e.type !== 'europe' || !neuves.length || !neuves[0].tour) return;
  const { tour } = neuves[0];
  if (e.tour === 1)
    phaseDe(m, e.id).forEach((x, i) => {
      verser(m, x.clubId, primeDuRang(e.id, i + 1));
    });
  for (const c of new Set(neuves.flatMap((x) => [x.dom, x.ext]))) verser(m, c, primeDuTour(e.id, tour));
  /* les cartons jaunes sont effacés avant les demi-finales */
  if (tour.startsWith('Demi')) for (const j of m.joueurs.values()) if (j.jaunes?.[e.id]) j.jaunes[e.id] = 0;
}
export const titre = (m, e) => e.type === 'europe' && verser(m, e.vainqueur, PRIMES_UEFA[e.id].titre);
export const phaseDe = (m, id) =>
  classerPhase(
    m.epreuves[id].clubs,
    m.saison.autres.filter((x) => x.comp === id && !x.tour),
  );

/* ---------- Coefficients ---------- */
/** Points moyens par club et par pays cette saison : victoire 2, nul 1, et un point par tour atteint. */
export function coefficients(m) {
  const points = new Map(),
    clubs = {};
  const plus = (id, n) => points.set(id, (points.get(id) ?? 0) + n);
  for (const id of EUROPE) {
    const poids = { UCL: 1.2, UEL: 1, UECL: 0.7 }[id];
    for (const c of m.epreuves[id].clubs) (clubs[m.paysDuClub(c)] ??= []).push(c);
    const tours = new Set();
    for (const x of m.saison.autres) {
      if (x.comp !== id) continue;
      for (const c of x.tour ? [x.dom, x.ext] : [])
        if (!tours.has(`${c}${x.tour}`)) {
          tours.add(`${c}${x.tour}`);
          plus(c, poids);
        }
      if (!x.score) continue;
      const [a, b] = x.score;
      if (a === b) [x.dom, x.ext].forEach((c) => plus(c, poids));
      else plus(a > b ? x.dom : x.ext, 2 * poids);
    }
  }
  const pays = Object.entries(clubs)
    .map(([p, l]) => ({ pays: p, points: l.reduce((s, c) => s + (points.get(c) ?? 0), 0) / l.length, clubs: l.length }))
    .sort((a, b) => b.points - a.points || (a.pays < b.pays ? -1 : 1));
  return { clubs: points, pays };
}
/** Les deux pays qui gagnent une place de plus en Ligue des champions, parmi ceux dont le jeu suit le championnat. */
export const paysEnPlus = (m, suivis) => {
  const l = coefficients(m).pays.filter((x) => x.clubs >= 3 || suivis.includes(x.pays));
  return l
    .slice(0, 2)
    .filter((x) => x.points > 0 && suivis.includes(x.pays))
    .map((x) => x.pays);
};

/* ---------- Places de la saison suivante ---------- */
/**
 * Attribue les places des pays suivis d'après les classements du moment. `ordre` : { pays: { ligue, clubs, edition } }.
 * Rend { r, infos } : r liste les clubs par compétition ; infos donne pour chacun { comp, acces, raison, provisoire }.
 */
export function attribuer(m, ordre) {
  const r = { UCL: [], UEL: [], UECL: [] },
    infos = new Map(),
    e = m.epreuves,
    mettre = (comp, id, x = {}) => {
      if (!id || infos.has(id)) return false;
      infos.set(id, { comp, acces: 'direct', raison: null, provisoire: false, ...x });
      r[comp].push(id);
      return true;
    },
    pays = Object.entries(ordre),
    europeFinie = EUROPE.every((id) => e[id].vainqueur);
  mettre('UCL', e.UCL.vainqueur, { raison: 'Vainqueur de la Ligue des champions' });
  mettre('UCL', e.UEL.vainqueur, { raison: 'Vainqueur de la Ligue Europa' });
  for (const [, { clubs, places: q }] of pays) {
    for (const p of q.ligueChampions) mettre('UCL', clubs[p - 1]);
    for (const p of q.tourC1 ?? []) mettre('UCL', clubs[p - 1], { acces: 'tour', raison: 'Tour préliminaire' });
  }
  for (const p of paysEnPlus(m, Object.keys(ordre)))
    mettre(
      'UCL',
      ordre[p].clubs.find((id) => !infos.has(id)),
      { raison: 'Place supplémentaire, grâce aux résultats européens du pays', provisoire: !europeFinie },
    );
  mettre('UEL', e.UECL.vainqueur, { raison: 'Vainqueur de la Ligue Conférence' });
  for (const [p, { clubs, places: q }] of pays) {
    const suivant = () => clubs.find((id) => !infos.has(id)),
      coupe = (comp, k, x) => {
        if (!k) return;
        /* le vainqueur prend la place ; déjà qualifié, il la laisse au classement ; inconnu, elle est provisoire */
        if (!mettre(comp, k.vainqueur, { raison: `Vainqueur : ${k.nom}`, ...x }))
          mettre(comp, suivant(), {
            ...{ raison: k.vainqueur ? null : `Dépend du vainqueur : ${k.nom}`, provisoire: !k.vainqueur },
            ...x,
          });
      };
    for (let k = 0; k < q.ligueEuropa.length; k++) mettre('UEL', suivant());
    if (e[`K-${p}`]) coupe('UEL', e[`K-${p}`]);
    else mettre('UEL', suivant());
    coupe('UECL', e[`K-${p}2`], { acces: 'tour' });
    for (let k = 0; k < q.conference.length; k++)
      mettre('UECL', suivant(), { acces: 'tour', raison: 'Barrage d’accès' });
  }
  return { r, infos };
}

/* ---------- Clubs extérieurs ---------- */
export const PREMIER_VENU = 70_000_000;
const EQUIPE = 'GK GK GK RB RB CB CB CB CB CB LB LB DM DM CM CM CM AM AM RW RW LW LW ST ST ST'.split(' '),
  RETRAIT = [1, 7, 12, 0, 6, 1, 0, 5, 7, 10, 0, 6, 0, 5, 0, 2, 7, 0, 6, 1, 6, 0, 6, -1, 4, 9];
/** Clubs extérieurs entrés dans la partie et qui ne jouent dans aucun championnat du jeu. */
const dehors = (m) =>
  [...m.externes.keys()].map((id) => m.clubs.get(id)).filter((c) => c && !c.ligue && EXTERNES.has(c.id));
/** Niveau visé : celui de départ, plus l'élan des derniers résultats européens. */
export const niveauVise = (c) => EXTERNES.get(c.id).niveau + (c.elan ?? 0);
function recruter(m, c, poste, moy, R) {
  const id = `P${PREMIER_VENU + m.compteur++}`,
    pris = new Set(m.effectif(c.id).map((j) => j.nom)),
    { nomUsuel, nom, nationalite } = inventer(R, c.pays, pris),
    age = 18 + Math.floor(R() * 11),
    taille = Math.round((poste === 'GK' || poste === 'CB' ? 187 : 179) + (R() - 0.5) * 12),
    fait = noter({ id, moy, poste, age, taille }),
    p = estimerPotentiel({ id, niveau: moy, age, poste }),
    an = +m.date.slice(0, 4),
    j = {
      ...{ id, nom: nomUsuel, court: nom, nationalite, poste, notes: fait.notes, moy: fait.moy, niveau: moy, taille },
      ...{ secondaires: postesJouables(id, poste, [], fait.notes), fictif: true, clubId: null, proprietaireId: c.id },
      ...{ potentiel: p.potentiel, developpement: p.developpement, retraiteVers: p.ageRetraite, pret: null },
      ...{ naissance: `${an - age}-0${1 + Math.floor(R() * 6)}-1${Math.floor(R() * 9)}`, numero: null },
      ...{ pied: poste === 'LB' || R() < 0.22 ? 'G' : 'D', perso: { ambition: 55, attachementClub: 50 } },
      contrat: {
        ...{ debut: m.date, fin: `${an + 2 + Math.floor(R() * 3)}-06-30`, salaire: 50_000_000 },
        ...{ clause: null, statut: null, prime: 0 },
      },
      ...J.etatNeuf(R),
    };
  m.joueurs.set(id, j);
  m.desordre = true;
  m.deplacer(j, c.id);
  return j;
}
function sortir(m, j) {
  m.liberer(j);
  /* un joueur inventé en cours de partie s'efface ; ceux du départ gardent une trace, sinon ils reviendraient */
  if (m.depart.has(j.id)) j.retraite = m.date;
  else m.joueurs.delete(j.id);
  m.desordre = true;
}
/**
 * Une période de mouvements : départs à la retraite, ventes vers un club extérieur plus fort, arrivées. L'été renouvelle
 * trois à sept joueurs par club, l'hiver un au plus.
 */
export function renouveler(m, ete = true) {
  const clubs = dehors(m).sort((a, b) => (a.id < b.id ? -1 : 1)),
    faits = [];
  if (ete)
    for (const c of clubs) {
      const e = EUROPE.find((id) => m.epreuves?.[id]?.clubs.includes(c.id)),
        loin =
          e &&
          m.saison.autres.some(
            (x) => x.comp === e && /^(Quarts|Demi|Finale)/.test(x.tour ?? '') && [x.dom, x.ext].includes(c.id),
          ),
        R = generateur(m.graine, c.id, m.annee, 'elan');
      c.elan =
        Math.round(
          Math.max(-3, Math.min(3, (c.elan ?? 0) * 0.75 + (loin ? 1.1 : e ? 0.25 : -0.35) + (R() - 0.5) * 1.4)) * 10,
        ) / 10;
    }
  for (const c of clubs) {
    const R = generateur(m.graine, c.id, m.annee, ete ? 'ete' : 'hiver', 'externe'),
      l = m.effectif(c.id).filter((j) => j.fictif);
    if (!ete && R() > 0.35) continue;
    if (ete) for (const j of l) if (J.ageDe(j, m.date) > 34 || (J.ageDe(j, m.date) > 31 && R() < 0.3)) sortir(m, j);
    /* le meilleur jeune part vers un club plus ambitieux ; l'été, un ou deux autres suivent */
    const partants = m
      .effectif(c.id)
      .filter((j) => j.fictif && j.poste !== 'GK' && J.ageDe(j, m.date) <= 27)
      .sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1))
      .slice(0, 8);
    for (let k = 0; k < (ete ? 2 : 1) && partants.length; k++) {
      if (R() > 0.55) continue;
      const [j] = partants.splice(Math.floor(R() * partants.length), 1),
        l2 = clubs.filter((x) => x !== c && niveauVise(x) > niveauVise(c) - 1 && niveauVise(x) < j.moy + 4),
        vers = l2[Math.floor(R() * l2.length)];
      if (!vers || m.effectif(vers.id).length >= 29) continue;
      const montant = Math.round(J.valeurDe(j, m.date) / 1e7) * 1e7;
      m.deplacer(j, vers.id);
      j.proprietaireId = vers.id;
      m.consigner({ joueurId: j.id, de: c.id, vers: vers.id, type: 'Transfert', montant });
      faits.push({ j, de: c.id, vers: vers.id, montant });
    }
  }
  /* chaque club complète ses postes au niveau qu'il vise */
  for (const c of clubs) {
    const R = generateur(m.graine, c.id, m.annee, ete ? 'ete' : 'hiver', 'arrivees'),
      reste = new Map();
    for (const j of m.effectif(c.id)) reste.set(j.poste, (reste.get(j.poste) ?? 0) + 1);
    EQUIPE.forEach((poste, k) => {
      const n = reste.get(poste) ?? 0;
      if (n) return void reste.set(poste, n - 1);
      recruter(m, c, poste, Math.max(45, Math.round(niveauVise(c) - RETRAIT[k] * 0.8 + (R() - 0.5) * 3)), R);
    });
    /* trop de monde : les moins utiles partent */
    const l = m.effectif(c.id).filter((j) => j.fictif && j.poste !== 'GK');
    for (const j of l.sort((a, b) => a.moy - b.moy || (a.id < b.id ? -1 : 1)).slice(0, Math.max(0, l.length - 26)))
      sortir(m, j);
  }
  m.reindexer();
  for (const c of clubs) m.mesurer(c.id);
  const gros = faits.sort((a, b) => b.montant - a.montant).slice(0, 3);
  if (m.moi && gros.length)
    vie.publier(m, {
      ...{ categorie: 'Europe', joueurs: gros.map((x) => x.j.id), clubs: gros.map((x) => x.vers) },
      titre: 'Les clubs d’Europe préparent leur saison',
      resume: `${faits.length} mouvement${faits.length > 1 ? 's' : ''} hors des cinq grands championnats.`,
      corps: gros.map((x) => `[[j:${x.j.id}]] quitte [[c:${x.de}]] pour [[c:${x.vers}]], ${vie.euros(x.montant)}.`),
    });
}
/** Un passage par an l'hiver. */
export function jour(m) {
  if (m.date.slice(5) === '01-20') renouveler(m, false);
}
