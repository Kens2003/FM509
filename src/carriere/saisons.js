/**
 * Passage d'une saison à la suivante : barrages, montées, descentes, places européennes, contrats, progression et
 * relève. La saison terminée est archivée avant toute remise à zéro ; relancer le passage ne change rien. Aucun accès à
 * la page.
 */
import { coachDeLaSaison, coachsDesChampionnats } from './recompenses/coach.js';
import * as negociations from './negociations.js';
import { ajouterJours } from '../donnees/services/calculAge.js';
import { deplier } from '../donnees/configuration/attributs.js';
import { estimerPotentiel } from '../donnees/services/calculPotentiel.js';
import { postesJouables } from '../donnees/configuration/postesProches.js';
import { generateur } from '../donnees/services/hasard.js';
import { progression, travailNeuf } from './entrainement.js';
import * as europe from './europe.js';
import * as formation from './formation.js';
import * as habitudes from './habitudes.js';
import { effet } from './personnel.js';
import { EXTERNES, inventer, noter, reserve } from '../competitions/externes.js';
import { creerBarrage, creerEpreuves } from '../competitions/epreuves.js';
import { COUPES, EUROPE, PARTICIPANTS_2026 } from '../competitions/formats.js';
import { classerPhase } from '../competitions/tirage.js';
import { classer } from '../saison/classement.js';
import { moyenne } from '../donnees/services/calculMoyenne.js';
import { etatDefi, minutesJeune } from './defis.js';
import * as chronique from './chronique.js';
import * as clauses from './clauses.js';
import * as J from './joueurs.js';
import { statutPour } from './marche.js';
import { nouvelExercice, rejoindreDivision } from './finances.js';
import { bilanEntraineurs, sortirDuJeu } from './banc.js';
import { figer } from './manager/eligibilite.js';
import { bilanDeSaison } from './manager/parcours.js';
import { lire } from './manager/reputation.js';
import { fixerObjectifs } from './objectifs.js';
import { ranger, renonce } from './menage.js';
import * as vie from './vie.js';
import * as ballonOr from './recompenses/ballonOr.js';

export const PREMIER_JEUNE = 50000001;
const saisonDe = (a) => `${a}-${a + 1}`;
/** Championnats d'un pays : [première division, deuxième division]. */
export const divisionsDe = (m) => {
  const r = {};
  for (const [id, l] of m.base.championnats) (r[l.pays] ??= [])[l.niveau - 1] = id;
  return r;
};
export const classementDe = (m, ligue) => {
  const e = m.edition(ligue);
  return classer(m.divisions[ligue], m.saison.championnats.get(ligue).matchs, {
    points: e.points,
    departage: e.departage,
  });
};
const finie = (m, ligue) => m.saison.championnats.get(ligue).matchs.every((x) => x.score);

/* ---------- Ouverture d'une saison ---------- */
/** Première saison, ou barrages dès qu'un championnat est fini. Sans effet si tout est déjà en place. */
export function ouvrirPhase(m) {
  if (!m.saison) return ouvrir(m, depart(m));
  for (const [pays, [un, deux]] of Object.entries(divisionsDe(m))) barrages(m, pays, un, deux);
}
function ouvrir(m, participants) {
  m.saison = m.creerSaison(m.ancienne ?? null);
  for (const id of EUROPE)
    for (const c of participants.europe[id])
      if (!m.clubs.has(c)) {
        m.ajouterClub(c);
        m.inviter(c);
        m.mesurer(c);
      }
  for (const id of EUROPE) participants.europe[id].forEach((c) => m.inviter(c));
  for (const c of m.clubs.values()) if (!m.effectif(c.id).length) m.inviter(c.id);
  m.epreuves = creerEpreuves({ annee: m.annee, ...participants });
  m.tirages();
  europe.ouvrir(m);
  m.espacer();
  /* repère de progression d'effectif, jugé en fin de saison */
  for (const c of m.clubs.values()) c.niveauDepart = c.niveau;
}
const parForce = (m, l) => [...l].sort((a, b) => m.clubs.get(b).niveau - m.clubs.get(a).niveau || (a < b ? -1 : 1));
function divisionsTriees(m, ordre) {
  return Object.fromEntries(Object.entries(divisionsDe(m)).map(([pays, l]) => [pays, l.map((id) => ordre(id))]));
}
/** Participants connus de 2026-2027 et vainqueurs de la saison précédente, lus dans la base. */
function depart(m) {
  for (const id of m.clubs.keys()) m.mesurer(id);
  const noms = new Map([...m.base.clubs.values()].map((c) => [c.identite.nomCourt, c.id])),
    europe = Object.fromEntries(
      Object.entries(PARTICIPANTS_2026).map(([id, l]) => [
        id,
        l.flatMap((t) => t.split('|')).map((x) => (EXTERNES.has(x) ? x : noms.get(x))),
      ]),
    ),
    rang = (id) => m.base.club(id).historiqueDivisions?.['2025-2026'],
    ordre = (ligue) =>
      [...m.divisions[ligue]].sort(
        (a, b) =>
          (rang(a)?.championnatId === ligue ? 0 : 1) - (rang(b)?.championnatId === ligue ? 0 : 1) ||
          (rang(a)?.rang ?? 99) - (rang(b)?.rang ?? 99),
      ),
    divisions = divisionsTriees(m, ordre),
    gagnant = (...titres) =>
      [...m.base.clubs.values()].find((c) => titres.some((t) => c.palmares?.[t]?.includes('2025-2026')))?.id,
    coupes = Object.fromEntries(COUPES.map((c) => [c.pays + (c.secondaire ? '2' : ''), gagnant(...c.aussi)]));
  return {
    europe,
    divisions,
    supercoupes: supercoupes(divisions, coupes, [gagnant('UEFA Champions League'), gagnant('UEFA Europa League')]),
  };
}
/** Champion contre vainqueur de la coupe ; à défaut, le mieux classé suivant. */
function supercoupes(divisions, coupes, europe) {
  const affiche = (pays, n) => {
    const l = [divisions[pays][0][0], coupes[pays], ...divisions[pays][0].slice(1)].filter(Boolean);
    return [...new Set(l)].slice(0, n);
  };
  return {
    ...{ 'S-ENG': affiche('ENG', 2), 'S-FRA': affiche('FRA', 2), 'S-GER': affiche('GER', 2) },
    ...{ 'S-ESP': affiche('ESP', 4), 'S-ITA': affiche('ITA', 4), 'S-EUR': europe.every(Boolean) ? europe : null },
  };
}

/* ---------- Barrages ---------- */
function barrages(m, pays, un, deux) {
  const id = `B-${pays}`;
  if (m.epreuves[id] || !finie(m, deux)) return;
  const e1 = m.edition(un),
    e2 = m.edition(deux),
    places = e2.promotions?.barrages ?? [],
    defend = e1.relegations?.barrages?.[0];
  if (defend && !finie(m, un)) return;
  const cl = classementDe(m, deux).map((x) => x.clubId),
    clubs = places.map((p) => cl[p - 1]),
    fin = [...m.saison.championnats.get(deux).matchs, ...(defend ? m.saison.championnats.get(un).matchs : [])].reduce(
      (d, x) => (x.date > d ? x.date : d),
      '',
    ),
    debut = ajouterJours(fin > m.date ? fin : m.date, 4),
    contre = defend ? classementDe(m, un)[defend - 1].clubId : null;
  if (places.length)
    m.epreuves[id] = creerBarrage(id, {
      ...{ nom: 'Barrages de montée', pays, annee: m.annee, clubs, contre, debut },
      ...{ forme: { 6: 'six', 4: 'quatre', 3: 'france', 1: 'duel' }[clubs.length], aller: pays !== 'ENG' },
    });
  /* maintien en deuxième division, contre un club de troisième */
  const bas = e2.relegations?.barrages ?? [];
  if (bas.length === 1) {
    const [adverse] = troisiemes(m, pays);
    m.ajouterClub(adverse, m.clubs.get(adverse) ?? null);
    m.inviter(adverse);
    m.epreuves[`M-${pays}`] = creerBarrage(`M-${pays}`, {
      ...{
        nom: 'Barrage de maintien',
        pays,
        annee: m.annee,
        clubs: [adverse],
        contre: cl[bas[0] - 1],
        debut,
        forme: 'duel',
      },
    });
  } else if (bas.length === 2)
    m.epreuves[`M-${pays}`] = creerBarrage(`M-${pays}`, {
      ...{ nom: 'Barrage de maintien', pays, annee: m.annee, clubs: [cl[bas[1] - 1]], contre: cl[bas[0] - 1], debut },
      forme: 'duel',
    });
  m.tirages();
}
/** Candidats de troisième division, les meilleurs d'abord : anciens relégués et clubs extérieurs du pays. */
function troisiemes(m, pays) {
  const dedans = new Set(Object.values(m.divisions).flat()),
    anciens = (m.troisieme[pays] ?? []).filter((id) => !dedans.has(id)),
    l = [
      ...anciens,
      ...reserve(pays)
        .map((c) => c.id)
        .filter((id) => !dedans.has(id) && !anciens.includes(id)),
    ],
    niveau = (id) => m.clubs.get(id)?.niveau ?? EXTERNES.get(id)?.niveau ?? 60;
  return l.sort((a, b) => niveau(b) - niveau(a) || (a < b ? -1 : 1));
}

/* ---------- Fin de saison ---------- */
/** Clubs qui changent de division. */
export function mouvements(m) {
  const r = { montent: {}, descendent: {} };
  for (const [pays, [un, deux]] of Object.entries(divisionsDe(m))) {
    const c1 = classementDe(m, un).map((x) => x.clubId),
      c2 = classementDe(m, deux).map((x) => x.clubId),
      e1 = m.edition(un),
      e2 = m.edition(deux),
      b = m.epreuves[`B-${pays}`],
      maintien = m.epreuves[`M-${pays}`],
      descendent = e1.relegations.directes.map((p) => c1[p - 1]),
      montent = e2.promotions.directes.map((p) => c2[p - 1]);
    if (b && b.vainqueur !== b.contre) {
      montent.push(b.vainqueur);
      if (b.contre) descendent.push(b.contre);
    }
    const sortent = e2.relegations.directes.map((p) => c2[p - 1]);
    if (maintien) {
      const perdant = maintien.clubs.find((x) => x !== maintien.vainqueur);
      if (m.divisions[deux].includes(perdant)) sortent.push(perdant);
    }
    if (montent.length !== descendent.length) throw new Error(`Montées et descentes inégales : ${pays}`);
    const entrent = troisiemes(m, pays).filter((x) => !sortent.includes(x)),
      premier = maintien && !m.divisions[deux].includes(maintien.vainqueur) ? [maintien.vainqueur] : [];
    r.montent[un] = montent;
    r.descendent[un] = descendent;
    r.montent[deux] = [...premier, ...entrent.filter((x) => !premier.includes(x))].slice(0, sortent.length);
    r.descendent[deux] = sortent;
  }
  return r;
}
/** Classement du moment et règles européennes de chaque pays suivi. */
export const ordreParPays = (m) =>
  Object.fromEntries(
    Object.entries(divisionsDe(m)).map(([pays, [un]]) => [
      pays,
      { ligue: un, clubs: classementDe(m, un).map((x) => x.clubId), places: m.edition(un).qualificationsEuropeennes },
    ]),
  );
/** Places européennes de la saison suivante. */
export function qualifies(m) {
  const { r, infos } = europe.attribuer(m, ordreParPays(m)),
    classes = Object.fromEntries(Object.entries(ordreParPays(m)).map(([pays, x]) => [pays, x.clubs])),
    pris = new Set(infos.keys()),
    mettre = (c, id) => {
      if (!c || pris.has(id)) return false;
      pris.add(id);
      r[c].push(id);
      return true;
    };
  /* les autres pays, par niveau, avec un peu de renouvellement d'une année à l'autre */
  const R = generateur(m.graine, m.annee, 'qualifications'),
    autres = [...EXTERNES.values()]
      .filter((c) => !c.troisieme && !pris.has(c.id))
      .map((c) => [(m.clubs.get(c.id)?.niveau ?? c.niveau) + (R() - 0.5) * 5, c.id])
      .sort((a, b) => b[0] - a[0])
      .map((x) => x[1]);
  for (const c of EUROPE) {
    while (r[c].length < 36 && autres.length) mettre(c, autres.shift());
    /* trop peu de clubs extérieurs : le championnat le plus fort complète */
    const reste = Object.values(classes).flatMap((cl) =>
      cl.filter((id) => !pris.has(id)).map((id) => [cl.indexOf(id), id]),
    );
    for (const [, id] of reste.sort((a, b) => a[0] - b[0])) if (r[c].length < 36) mettre(c, id);
    if (r[c].length > 36) {
      for (const id of r[c].splice(36)) {
        pris.delete(id);
        mettre(EUROPE[EUROPE.indexOf(c) + 1], id);
      }
    }
  }
  /* les chapeaux tiennent compte du niveau et du parcours européen de l'année */
  const { clubs: acquis } = europe.coefficients(m),
    niveau = (id) => (m.clubs.get(id)?.niveau ?? EXTERNES.get(id).niveau) + Math.min(4, (acquis.get(id) ?? 0) / 6);
  for (const c of EUROPE) r[c].sort((a, b) => niveau(b) - niveau(a) || (a < b ? -1 : 1));
  return r;
}

const GROUPES = Object.values(deplier(Array.from({ length: 58 }, (_, i) => i)))
  .slice(0, 3)
  .map((g) => Object.values(g));
/** Moyennes technique, physique et mentale, au dixième. */
export const moyennesParGroupe = (notes) =>
  GROUPES.map((g) => Math.round((10 * g.reduce((s, i) => s + notes[i], 0)) / g.length) / 10);

/** Finale telle qu'elle a été jouée, avec les noms du jour : une vente ou une retraite n'y change rien. */
function finaleDe(m, e) {
  const x = m.saison.autres.find((y) => y.comp === e.id && y.tour === 'Finale' && y.score);
  if (!x) return null;
  const nom = (id) => m.clubs.get(id)?.nom ?? 'Club inconnu',
    cr = m.saison.compteRendu(x, (id) => ({ nom: m.joueurs.get(id)?.nom ?? 'Joueur inconnu' }), nom);
  return {
    ...{ date: x.date, dom: x.dom, ext: x.ext, noms: [nom(x.dom), nom(x.ext)], score: x.score, tab: x.tab ?? null },
    buts: (cr?.buts ?? []).map((b) => [b.camp, b.nom, b.min]),
  };
}
/** Fait du bilan sportif une archive compacte, sans garder les 4 000 matchs. */
function archiver(m) {
  const stats = new Map(),
    ligne = (id, club, comp) => {
      const k = `${id}|${club}|${comp}`;
      if (!stats.has(k)) stats.set(k, [club, comp, 0, 0, 0, 0, 0]);
      return stats.get(k);
    };
  for (const x of m.saison.matchs) {
    if (!x.score) continue;
    const cr = m.saison.compteRendu(
      x,
      () => ({ nom: '', num: 0 }),
      () => '',
    );
    cr.equipes.forEach((e, camp) => {
      for (const p of e.joueurs) {
        if (!p.id || m.joueurs.get(p.id)?.fictif) continue;
        const l = ligne(p.id, camp ? x.ext : x.dom, x.comp);
        l[2]++;
        l[3] += Math.max(0, (p.fin ?? 90) - p.debut);
        l[4] += p.buts;
        l[5] += p.passesD;
        l[6] += Math.round(p.note * 10);
      }
    });
  }
  const joueurs = {};
  for (const [k, l] of stats) (joueurs[k.split('|')[0]] ??= []).push(l);
  return {
    ...{ annee: m.annee, saison: saisonDe(m.annee), moi: m.moi, le: m.date },
    classements: Object.fromEntries(
      Object.keys(m.divisions).map((l) => [
        l,
        classementDe(m, l).map((x) => [x.clubId, x.pts, x.v, x.n, x.d, x.bp, x.bc]),
      ]),
    ),
    europe: Object.fromEntries(
      EUROPE.map((id) => [
        id,
        classerPhase(
          m.epreuves[id].clubs,
          m.saison.autres.filter((x) => x.comp === id && !x.tour),
        ).map((x) => [x.clubId, x.pts]),
      ]),
    ),
    epreuves: Object.values(m.epreuves).map((e) => ({
      id: e.id,
      nom: e.nom,
      vainqueur: e.vainqueur,
      finaliste: e.finaliste,
      finale: finaleDe(m, e),
    })),
    joueurs,
    demies: Object.fromEntries(
      EUROPE.map((id) => [
        id,
        [
          ...new Set(
            m.saison.autres
              .filter((x) => x.comp === id && /^Demi|^Finale/.test(x.tour ?? ''))
              .flatMap((x) => [x.dom, x.ext]),
          ),
        ],
      ]),
    ),
    ...(m.moi
      ? {
          caisse: m.clubs.get(m.moi).fin.caisse,
          minutesJeune: minutesJeune(m, joueurs, m.moi),
          /* moyennes de l'effectif, pour les courbes de progression */
          effectif: Object.fromEntries(m.effectif(m.moi).map((j) => [j.id, moyennesParGroupe(j.notes)])),
        }
      : {}),
  };
}

/** La saison est jouée, barrages et finales compris. */
export const saisonFinie = (m) =>
  m.saison.matchs.every((x) => x.score) &&
  Object.values(m.epreuves).every((e) => e.vainqueur) &&
  Boolean(m.epreuves['B-ENG']);

/** Passage au 1er juillet. Rend l'archive, ou null si le passage a déjà eu lieu. */
export function changerDeSaison(m) {
  if (m.archives.some((a) => a.annee === m.annee || a.le === m.date)) return null;
  if (!saisonFinie(m)) throw new Error('La saison n’est pas terminée.');
  const archive = archiver(m),
    mv = mouvements(m),
    places = qualifies(m),
    supers = [m.epreuves.UCL.vainqueur, m.epreuves.UEL.vainqueur],
    coupes = Object.fromEntries(COUPES.map((c) => [c.pays + (c.secondaire ? '2' : ''), m.epreuves[c.id].vainqueur])),
    finals = Object.fromEntries(Object.keys(m.divisions).map((l) => [l, classementDe(m, l).map((x) => x.clubId)])),
    /* jugé avant les limogeages de fin de saison */
    coachs = coachDeLaSaison(m, finals),
    coachsLigues = coachsDesChampionnats(m, finals);
  chronique.finDeSaison(m, finals, mv, (l) => classementDe(m, l));
  bilanEntraineurs(m, finals);
  bilanDeSaison(m, mv);
  archive.mouvements = mv;
  m.archives.push(archive);
  const edition = ballonOr.cloturer(m, { montent: mv.montent });
  if (edition) Object.assign(edition, { coachs, coachsLigues });
  vie.finSaison(m, archive);
  for (const [ligue, l] of Object.entries(finals))
    if (m.base.championnats.get(ligue).niveau === 1) for (const c of clauses.titre(m, l[0])) vie.clausePayee(m, c);
  clauses.finDeSaison(m);
  primes(m);

  for (const [ligue, l] of Object.entries(m.divisions)) {
    const sort = new Set([...mv.descendent[ligue], ...Object.values(mv.montent).flat()]);
    m.divisions[ligue] = l.filter((id) => !sort.has(id));
  }
  for (const [pays, [un, deux]] of Object.entries(divisionsDe(m))) {
    m.divisions[un].push(...mv.montent[un]);
    m.divisions[deux].push(...mv.descendent[un], ...mv.montent[deux]);
    m.troisieme[pays] = [
      ...new Set([...(m.troisieme[pays] ?? []).filter((x) => !mv.montent[deux].includes(x)), ...mv.descendent[deux]]),
    ];
  }
  m.annee++;
  evoluer(m);
  const nouveaux = [];
  for (const [ligue, l] of Object.entries(m.divisions))
    for (const id of l) {
      const connu = m.clubs.get(id),
        c = connu ?? m.ajouterClub(id);
      m.inviter(id);
      if (!connu?.ligue) nouveaux.push(c);
      Object.assign(c, { ligue, division: m.base.championnats.get(ligue).niveau });
    }
  const dedans = new Set(Object.values(m.divisions).flat());
  for (const c of m.clubs.values()) if (!dedans.has(c.id) && c.ligue) Object.assign(c, { ligue: null, division: 3 });
  releve(m);
  europe.renouveler(m);
  m.reindexer();
  formation.ete(m);
  for (const c of nouveaux) rejoindreDivision(c.fin, m.masse(c.id));
  for (const c of m.clubs.values()) m.mesurer(c.id);
  figer(m);
  m.operations = new Set([...m.operations].filter((x) => m.futurs.some((f) => f.id === x)));
  m.transferts = m.transferts.filter((t) => t.annee >= m.annee - 1 || t.vers === m.moi || t.de === m.moi);
  /* la forme d'une division reste celle du règlement, quels que soient les mouvements */
  for (const [ligue, l] of Object.entries(m.divisions))
    if (l.length !== m.edition(ligue).clubs.length || new Set(l).size !== l.length)
      throw new Error(`Division incomplète : ${ligue}`);
  const ordre = (ligue) => {
      const l = finals[ligue].filter((id) => m.divisions[ligue].includes(id));
      return [
        ...l,
        ...parForce(
          m,
          m.divisions[ligue].filter((id) => !l.includes(id)),
        ),
      ];
    },
    divisions = divisionsTriees(m, ordre);
  ouvrir(m, { europe: places, divisions, supercoupes: supercoupes(divisions, coupes, supers) });
  sortirDuJeu(m);
  m.reports = {};
  fixerObjectifs(m);
  etatDefi(m);
  vie.nouvelleSaison(m);
  ranger(m);
  return archive;
}
function primes(m) {
  for (const c of m.clubs.values()) {
    if (!c.ligue) continue;
    /* les primes européennes ont été versées au fil des matchs ; restent celles des titres nationaux */
    const titre = Object.values(m.epreuves).filter((x) => x.vainqueur === c.id && ['coupe', 'super'].includes(x.type));
    nouvelExercice(c.fin, m.masse(c.id), titre.length * 300_000_000, m.date);
  }
}
/** Un an de plus : progression selon le temps de jeu, retraites, compteurs remis à zéro. */
function evoluer(m) {
  for (const j of [...m.joueurs.values()]) {
    if (j.retraite) continue;
    const part = j.matchsEquipe ? Math.min(1, j.minutes / (90 * j.matchsEquipe)) : 0.3,
      fini = J.vieillir(j, m.date, part, m.graine, progression(m, j));
    habitudes.saison(m, j, part);
    if (!j.fictif && (fini || renonce(m, j))) {
      if (j.clubId === m.moi) vie.retraite(m, j);
      const de = j.clubId;
      j.retraite = m.date;
      negociations.fermerPour(m, j.id);
      m.liberer(j);
      if (de) m.consigner({ joueurId: j.id, de, vers: null, type: 'Retraite', montant: 0 });
    }
    Object.assign(j, { minutes: 0, matchsEquipe: 0, jaunes: {}, suspensions: {}, comps: [], charges: [], forme: 60 });
    j.cond = 92;
  }
  m.travail = travailNeuf();
  m.reindexer();
  for (const j of m.joueurs.values())
    if (j.clubId && j.contrat && j.clubId !== m.moi) j.contrat.statut = statutPour(m, j, j.clubId);
}
const PROMOTION = 'GK CB CB LB RB DM CM CM AM LW RW ST ST'.split(' ');
/** Nouveaux jeunes, et garantie d'un effectif suffisant pour jouer. */
/** Taille d'effectif au-delà de laquelle le centre ne fait plus monter personne d'office. */
const PLEIN = 34;
function releve(m) {
  for (const c of m.clubs.values()) {
    if (!c.ligue) continue;
    const R = generateur(m.graine, c.id, m.annee, 'releve'),
      l = m.effectif(c.id),
      besoin = [];
    const compte = (p) => l.filter((j) => j.poste === p).length;
    for (let k = compte('GK'); k < 2; k++) besoin.push('GK');
    /* un effectif déjà plein ne reçoit aucun jeune de plus */
    const plein = l.length >= PLEIN;
    for (let k = l.length + besoin.length; k < 22; k++) besoin.push(PROMOTION[Math.floor(R() * PROMOTION.length)]);
    /* le club dirigé a son centre : ses jeunes montent quand le manager ou le groupe en a besoin */
    const n = Math.max(
      besoin.length,
      c.id === m.formation?.clubId || plein ? 0 : 1 + (R() < (c.jeunes ?? 50) / 100 ? 1 : 0),
    );
    for (let k = 0; k < n; k++) appelerJeune(m, c, besoin[k] ?? PROMOTION[Math.floor(R() * PROMOTION.length)], R);
    m.mesurer(c.id);
  }
}
/** Un joueur de plus dans un groupe trop court : un pensionnaire du centre s'il y en a un, sinon un nouveau venu. */
export function appelerJeune(m, c, poste, R) {
  const [j] = m
    .jeunesDe(c.id)
    .filter((x) => x.poste === poste && !x.sanction && !x.blessure)
    .sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1));
  if (!j) return formerJeune(m, c, poste, R);
  m.affecter(j, null);
  j.contrat.statut = 'espoir';
  m.jeunes.push({ id: j.id, date: m.date });
  return j;
}
/** Une réputation de formateur attire de meilleurs jeunes au centre : un point et demi au plus. */
const attrait = (m, c) => (c.id === m.moi && m.carriere ? Math.max(0, (lire(m, 'formateur') - 50) / 33) : 0);
/** Un jeune fictif du club, au niveau d'un remplaçant. `centre` : plus jeune, il rejoint l'équipe de formation. */
export function formerJeune(m, c, poste, R, { centre = false } = {}) {
  const id = `P${PREMIER_JEUNE + m.compteur++}`,
    pris = new Set([...m.effectif(c.id), ...m.jeunesDe(c.id)].map((j) => j.nom)),
    { nomUsuel, nom, nationalite } = inventer(R, c.pays, pris, 0.15),
    age = (centre ? 15 : 17) + Math.floor(R() * 3),
    taille = Math.round((poste === 'GK' || poste === 'CB' ? 187 : 178) + (R() - 0.5) * 12),
    moy = Math.max(
      centre ? 42 : 48,
      Math.round(
        c.niveau - (centre ? 24 : 15) + R() * (centre ? 10 : 8) + effet(m, 'academie', c.id) * 12 + attrait(m, c),
      ),
    ),
    { notes } = noter({ id, moy, poste, age, taille }),
    p = estimerPotentiel({ id, niveau: moy, age, poste }),
    an = +m.date.slice(0, 4);
  const j = {
    ...{
      id,
      nom: nomUsuel,
      court: nom,
      nationalite,
      poste,
      secondaires: postesJouables(id, poste, [], notes),
      notes,
      moy: moyenne(notes, poste),
      niveau: moy,
    },
    ...{
      potentiel: Math.min(96, p.potentiel + Math.floor(R() * 8)),
      developpement: p.developpement,
      retraiteVers: p.ageRetraite,
    },
    ...{
      naissance: `${an - age}-0${1 + Math.floor(R() * 6)}-1${Math.floor(R() * 9)}`,
      pied: poste === 'LB' || R() < 0.2 ? 'G' : 'D',
      taille,
    },
    ...{
      perso: { ambition: 40 + Math.floor(R() * 45), attachementClub: 55 + Math.floor(R() * 40) },
      clubId: null,
      proprietaireId: c.id,
    },
    ...{ pret: null, numero: null, forme: 60, jeuneDuClub: c.id },
    contrat: {
      ...{ debut: m.date, fin: `${an + 3}-06-30`, salaire: centre ? 1_200_000 : 6_000_000 },
      ...{ clause: null, statut: 'pari', prime: 0 },
    },
    ...(centre ? { equipe: 'jeunes' } : {}),
    ...J.etatNeuf(R),
  };
  m.joueurs.set(id, j);
  m.desordre = true;
  if (!m.postes.has(poste)) m.postes.set(poste, []);
  m.postes.get(poste).push(j);
  m.postes.get(poste).sort((a, b) => (a.id < b.id ? -1 : 1));
  m.deplacer(j, c.id);
  if (c.id === m.moi && !centre) m.jeunes.push({ id, date: m.date });
  return j;
}
