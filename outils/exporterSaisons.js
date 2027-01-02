/**
 * Joue plusieurs saisons du même monde et écrit tout ce qui s'y est passé, hors du jeu : chaque résultat, chaque table,
 * chaque trophée, chaque mouvement. Les totaux sont recoupés avant l'écriture. Aucune note de match n'est exportée.
 * Avec une dernière année, la même carrière continue jusque-là et chaque Coupe du monde est décrite dans mondiaux.json.
 * Usage : node outils/exporterSaisons.js [saisons] [graine] [dossier] [dernière année] [aucun : sans club dirigé]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { CLUB, cibles, passerUnJour, preparer } from './saisonControle.js';
import { anomalies } from './saisonsControle.js';
import * as chronique from '../src/carriere/chronique.js';
import * as direction from '../src/carriere/direction.js';
import * as formation from '../src/carriere/formation.js';
import { valeurDe } from '../src/carriere/joueurs.js';
import * as mandats from '../src/carriere/mandats.js';
import { prixDemande } from '../src/carriere/marche.js';
import * as editions from '../src/selections/editions.js';
import { Monde } from '../src/carriere/monde.js';
import { changerDeSaison, classementDe, saisonFinie } from '../src/carriere/saisons.js';
import { mouvements } from '../src/carriere/valeurs.js';

const [n = '2', graine = '509', dossier = 'export-saisons', jusqua = null, seul = null] = process.argv.slice(2),
  donnees = await preparer(),
  euros = (v) => Math.round((v ?? 0) / 100);
let m = new Monde({ ...donnees, graine: +graine, date: '2026-07-01', moi: seul ? null : CLUB });
const nom = (id) => m.clubs.get(id)?.nom ?? id ?? '',
  joueur = (id) => m.joueurs.get(id)?.nom ?? id,
  epreuve = (id) => m.epreuves[id]?.nom ?? m.base.championnats.get(id)?.nomCourt ?? id,
  csv = (l) => {
    const c = Object.keys(l[0] ?? {});
    return [c, ...l.map((x) => c.map((k) => x[k]))]
      .map((r) =>
        r.map((v) => (/[;"\n]/.test(`${v ?? ''}`) ? `"${`${v}`.replaceAll('"', '""')}"` : (v ?? ''))).join(';'),
      )
      .join('\n');
  };
mkdirSync(dossier, { recursive: true });

/** Un manager simple : une demande à la direction, un mandat et une mise à l'écart, à dates fixes. */
function manager(m, notes) {
  if (!m.moi) return;
  const jour = m.date.slice(5),
    essayer = (quoi, f) => {
      try {
        const r = f();
        notes.push({ date: m.date, quoi, resultat: typeof r === 'string' ? r : 'fait' });
      } catch (e) {
        notes.push({ date: m.date, quoi, resultat: `refusé : ${e.message}` });
      }
    },
    demande = {
      '07-04': ['transferts', 'renfort', 3e9],
      '09-20': ['salaires', 'prolonger', 1.5e9],
      '01-05': ['transferts', 'titre', 2e10],
      '03-10': ['transferts', 'jeunes', 5e8],
    }[jour];
  if (demande)
    essayer(`Demande à la direction (${demande[0]}, ${euros(demande[2])} €)`, () => {
      direction.demander(m, { usage: demande[0], raison: demande[1], montant: demande[2] });
    });
  if (jour === '07-08' || jour === '01-08') {
    const f = m.clubs.get(m.moi).fin,
      j = cibles(
        m,
        (x) => x.clubId && x.moy >= 79 && prixDemande(m, x) < f.budget * 0.4 && !mandats.refus(m, { joueurId: x.id }),
      )[0];
    if (j)
      essayer(`Mandat au directeur sportif pour ${j.nom}`, () => {
        const p = prixDemande(m, j);
        mandats.confier(m, {
          ...{ joueurId: j.id, montant: Math.round(p * 1.1), maximum: Math.round(p * 1.25), ans: 4 },
          salaire: Math.round((j.contrat?.salaire ?? 1e8) * 1.6),
        });
      });
  }
  if (jour === '11-10') {
    const j = m.effectif(m.moi).find((x) => x.moy < 80 && !formation.refusEnvoi(m, x.id, 'implication'));
    if (j) essayer(`${j.nom} envoyé chez les jeunes`, () => formation.envoyer(m, j.id, 'implication'));
  }
  if (jour === '11-28')
    for (const j of m.jeunesDe(m.moi).filter((x) => x.sanction))
      essayer(`${j.nom} revient avec les professionnels`, () => formation.revenir(m, j.id));
}

/** Chaque groupe terminé : toutes ses équipes ont joué autant de matchs, et les points de la table sont ceux des scores. */
function groupesSains(m, vus) {
  const fautes = [];
  for (const e of Object.values(m.sel.editions))
    for (const g of Object.keys(e.groupes ?? {})) {
      const cle = `${e.id}|${g}`,
        l = editions.matchsDe(m, e).filter((x) => x.tour === g);
      if (vus.has(cle) || !l.length || l.some((x) => !x.score)) continue;
      vus.add(cle);
      const joues = new Map();
      for (const x of l) for (const c of [x.dom, x.ext]) joues.set(c, (joues.get(c) ?? 0) + 1);
      if (new Set(joues.values()).size !== 1 || joues.size !== e.groupes[g].length)
        fautes.push(`${cle} : ${[...joues].join(' ')}`);
    }
  return fautes;
}
const vus = new Set(),
  bilan = { graine: +graine, club: seul ? null : nom(CLUB), saisons: [] };
for (let k = 0; k < +n; k++) {
  const debut = Date.now(),
    notes = [],
    fautes = [],
    annee = m.annee,
    blessures = new Map(),
    nouvelles = new Map(),
    demandes = new Map(),
    avant = new Set(m.joueurs.keys()),
    retraitesAvant = [...m.joueurs.values()].filter((j) => j.retraite).length;
  const depart = new Set(m.transferts.map((t) => t.id));
  while (!saisonFinie(m) || m.date < `${annee + 1}-07-01`) {
    manager(m, notes);
    passerUnJour(m);
    if (m.date.endsWith('-28')) fautes.push(...groupesSains(m, vus));
    for (const j of m.joueurs.values())
      if (j.blessure && j.clubId) blessures.set(`${j.id}|${j.blessure.debut}`, { j, b: j.blessure, club: j.clubId });
    for (const a of m.articles) nouvelles.set(a.id, a);
    for (const d of m.demandes) demandes.set(d.id, { ...d });
  }
  const s = m.saison,
    etiquette = `${annee}-${annee + 1}`,
    controles = [],
    controle = (quoi, ok) => controles.push({ quoi, ok }),
    joues = s.matchs.filter((x) => x.score),
    stats = new Map(),
    ligues = Object.keys(m.divisions);
  let buts = 0,
    passes = 0,
    csc = 0;
  const lignesButs = [];
  for (const x of joues) {
    const cr = s.compteRendu(x, (id) => ({ nom: joueur(id), num: 0 }), nom);
    cr.equipes.forEach((e, i) => {
      for (const p of e.joueurs) {
        const cle = `${p.id}|${x.comp}`,
          t = stats.get(cle) ?? {
            id: p.id,
            comp: x.comp,
            club: i ? x.ext : x.dom,
            m: 0,
            min: 0,
            b: 0,
            pen: 0,
            p: 0,
            j: 0,
            r: 0,
          };
        t.m++;
        t.min += p.fin - p.debut;
        t.b += p.buts;
        t.p += p.passesD;
        t.j += p.jaunes;
        t.r += p.rouge ? 1 : 0;
        t.club = i ? x.ext : x.dom;
        stats.set(cle, t);
      }
    });
    for (const b of cr.buts) {
      buts++;
      if (b.csc) csc++;
      if (b.passeurId) passes++;
      if (b.pen && !b.csc) stats.get(`${b.id}|${x.comp}`).pen++;
      lignesButs.push({
        ...{
          date: x.date,
          competition: epreuve(x.comp),
          club: nom(b.camp ? x.ext : x.dom),
          minute: b.min,
          buteur: b.nom,
        },
        ...{ poste: m.joueurs.get(b.id)?.poste ?? '', passeur: b.passeur?.nom ?? '', penalty: b.pen ? 'oui' : '' },
        ...{ csc: b.csc ? 'oui' : '', origine: b.origine ?? '', geste: b.type ?? '' },
      });
    }
  }
  const total = [...stats.values()],
    somme = (l, c) => l.reduce((t, x) => t + x[c], 0),
    marques = joues.reduce((t, x) => t + x.score[0] + x.score[1], 0);
  controle('buts des feuilles + csc = buts des scores', somme(total, 'b') + csc === marques && buts === marques);
  controle('passes des feuilles = passes des buts', somme(total, 'p') === passes);
  controle(`groupes internationaux complets${fautes.length ? ` (${fautes.slice(0, 3)})` : ''}`, !fautes.length);
  controle('aucun match en double', new Set(s.matchs.map((x) => x.id)).size === s.matchs.length);
  controle('tous les matchs joués', joues.length === s.matchs.length);
  const tables = ligues.map((l) => {
    const t = classementDe(m, l),
      l0 = joues.filter((x) => x.comp === l),
      points = l0.reduce((a, x) => a + (x.score[0] === x.score[1] ? 2 : 3), 0),
      retires = Object.values(m.edition(l).points ?? {}).some((v) => typeof v === 'number' && v < 0);
    controle(`${epreuve(l)} : ${l0.length} matchs, buts pour = buts contre`, somme(t, 'bp') === somme(t, 'bc'));
    if (!retires) controle(`${epreuve(l)} : points des tables = points des matchs`, somme(t, 'pts') === points);
    return { ligue: epreuve(l), niveau: m.base.championnats.get(l).niveau, t };
  });
  const clubs = ligues.flatMap((l) => m.divisions[l]);
  controle('un club par division et par saison', new Set(clubs).size === clubs.length);

  const ecrire = (f, l) => writeFileSync(`${dossier}/${etiquette}-${f}.csv`, `\ufeff${csv(l)}\n`);
  ecrire(
    'resultats',
    joues
      .toSorted((a, b) => (a.comp + a.date < b.comp + b.date ? -1 : 1))
      .map((x) => ({
        ...{ competition: epreuve(x.comp), tour: x.tour ?? `Journée ${x.journee}`, date: x.date },
        ...{ domicile: nom(x.dom), exterieur: nom(x.ext), buts_dom: x.score[0], buts_ext: x.score[1] },
        ...{ tirs_au_but: x.tab?.join('-') ?? '', identifiant: x.id },
      })),
  );
  ecrire(
    'classements',
    tables.flatMap(({ ligue, t }) =>
      t.map((x, i) => ({
        ...{ ligue, place: i + 1, club: nom(x.clubId), points: x.pts, matchs: x.mj, v: x.v, n: x.n, d: x.d },
        ...{ bp: x.bp, bc: x.bc, diff: x.bp - x.bc },
      })),
    ),
  );
  ecrire('buts', lignesButs);
  ecrire(
    'joueurs',
    total
      .toSorted((a, b) => b.b - a.b || b.p - a.p || (a.id < b.id ? -1 : 1))
      .map((x) => ({
        ...{
          joueur: joueur(x.id),
          poste: m.joueurs.get(x.id)?.poste ?? '',
          club: nom(x.club),
          competition: epreuve(x.comp),
        },
        ...{ matchs: x.m, minutes: x.min, buts: x.b, dont_penalties: x.pen, passes: x.p, jaunes: x.j, rouges: x.r },
      })),
  );
  const mvts = m.transferts.filter((t) => !depart.has(t.id));
  ecrire(
    'transferts',
    mvts.map((t) => ({
      date: t.date,
      type: t.type,
      joueur: joueur(t.joueurId),
      de: nom(t.de),
      vers: nom(t.vers),
      euros: euros(t.montant),
    })),
  );
  ecrire(
    'blessures',
    [...blessures.values()].map(({ j, b, club }) => ({
      joueur: j.nom,
      club: nom(club),
      blessure: b.type,
      debut: b.debut,
      retour: b.fin,
    })),
  );
  const bancs = m.journal.filter((x) => x.type?.startsWith('banc-') && x.date >= `${annee}-07-01`);
  ecrire(
    'entraineurs',
    bancs.map((x) => ({
      date: x.date,
      club: nom(x.clubId),
      mouvement: x.type.slice(5),
      entraineur: x.qui ?? '',
      motif: x.motif ?? '',
    })),
  );
  ecrire(
    'finances',
    clubs.map((id) => {
      const f = m.clubs.get(id).fin;
      return {
        ...{
          club: nom(id),
          revenus: euros(f.revenus),
          tresorerie: euros(f.caisse),
          masse_salariale: euros(m.masse(id)),
        },
        ...{
          achats: euros(f.depense),
          ventes: euros(mvts.reduce((v, t) => v + (t.de === id ? (t.montant ?? 0) : 0), 0)),
        },
      };
    }),
  );
  const cours = mouvements(m, 5),
    vedettes = [...m.joueurs.values()]
      .filter((j) => j.clubId && !j.retraite)
      .toSorted((a, b) => b.moy - a.moy)
      .slice(0, 30),
    como = [...m.clubs.values()].find((c) => c.nom === 'Como'),
    saisonDe = (id) =>
      total
        .filter((x) => x.id === id)
        .reduce((a, x) => ({ m: a.m + x.m, min: a.min + x.min, b: a.b + x.b, p: a.p + x.p }), {
          m: 0,
          min: 0,
          b: 0,
          p: 0,
        });
  const fiche = {
    ...{ saison: etiquette, matchs: joues.length, buts: marques, butsParMatch: marques / joues.length },
    ligues: tables.map(({ ligue, niveau, t }) => ({
      ...{ ligue, niveau, podium: t.slice(0, 3).map((x) => [nom(x.clubId), x.pts]) },
      derniers: t.slice(-3).map((x) => [nom(x.clubId), x.pts]),
      buts: joues
        .filter((x) => epreuve(x.comp) === ligue)
        .reduce((a, x, _, l) => a + (x.score[0] + x.score[1]) / l.length, 0),
    })),
    epreuves: Object.values(m.epreuves).map((e) => {
      const f = joues.filter((x) => x.comp === e.id && x.tour === 'Finale').at(-1);
      return {
        ...{ nom: e.nom, type: e.type, vainqueur: nom(e.vainqueur) },
        finale: f ? [nom(f.dom), f.score, nom(f.ext), f.tab ?? null, f.date] : null,
      };
    }),
    repartition: Object.fromEntries(
      Object.entries(
        lignesButs.reduce((a, x) => {
          const k = x.csc ? 'csc' : x.poste;
          a[k] = (a[k] ?? 0) + 1;
          return a;
        }, {}),
      ),
    ),
    ...{ passes, csc },
    meilleursButeursClubs: clubs.map((id) => {
      const l = total.filter((x) => x.club === id && ligues.includes(x.comp)).toSorted((a, b) => b.b - a.b)[0];
      return [nom(id), joueur(l.id), m.joueurs.get(l.id)?.poste, l.b];
    }),
    vedettes: vedettes.map((j) => ({
      nom: j.nom,
      club: nom(j.clubId),
      poste: j.poste,
      moy: j.moy,
      valeur: euros(valeurDe(j, m.date)),
      ...saisonDe(j.id),
    })),
    cours: Object.fromEntries(
      Object.entries(cours).map(([q, l]) => [
        q,
        l.map((x) => ({
          nom: joueur(x.joueurId),
          club: nom(m.joueurs.get(x.joueurId).clubId),
          valeur: euros(x.valeur),
          mois: x.mois,
          saison: x.saison,
          raison: x.raison,
        })),
      ]),
    ),
    como: {
      place: classementDe(m, como.ligue).findIndex((x) => x.clubId === como.id) + 1,
      ligne: classementDe(m, como.ligue).find((x) => x.clubId === como.id),
      autres: joues
        .filter((x) => x.comp !== como.ligue && [x.dom, x.ext].includes(como.id))
        .map((x) => [
          x.date,
          epreuve(x.comp),
          x.tour ?? `J${x.journee}`,
          nom(x.dom),
          x.score,
          nom(x.ext),
          x.tab ?? null,
        ]),
      joueurs: m
        .effectif(como.id)
        .map((j) => ({ nom: j.nom, poste: j.poste, moy: j.moy, ...saisonDe(j.id) }))
        .toSorted((a, b) => b.b + b.p - a.b - a.p)
        .slice(0, 12),
      entraineur: bancs.filter((x) => x.clubId === como.id),
      transferts: mvts
        .filter((t) => [t.de, t.vers].includes(como.id))
        .map((t) => [t.date, t.type, joueur(t.joueurId), nom(t.de), nom(t.vers), euros(t.montant)]),
      attendu: como.bilan,
    },
    nous: {
      place: classementDe(m, m.clubs.get(CLUB).ligue).findIndex((x) => x.clubId === CLUB) + 1,
      ...{
        notes,
        demandes: [...demandes.values()],
        mandats: m.mandats.map((x) => ({ joueur: joueur(x.joueurId), etat: x.etat, journal: x.journal })),
      },
      jeunes: (({ classement }) => classement?.slice(0, 5) ?? null)(formation.vue(m) ?? {}),
      accueils: m.accueils ?? {},
    },
    mouvements: mvts.reduce((a, t) => ({ ...a, [t.type]: (a[t.type] ?? 0) + 1 }), {}),
    plusChers: mvts
      .toSorted((a, b) => (b.montant ?? 0) - (a.montant ?? 0))
      .slice(0, 12)
      .map((t) => [t.date, joueur(t.joueurId), nom(t.de), nom(t.vers), euros(t.montant)]),
    ...{
      licenciements: bancs.filter((x) => x.type === 'banc-depart').length,
      blessures: blessures.size,
      articles: nouvelles.size,
    },
    bancs: bancs.map((x) => [x.date, nom(x.clubId), x.type.slice(5), x.qui, x.motif]),
  };
  changerDeSaison(m);
  const R = m.recompenses.at(-1);
  /* la cérémonie a lieu fin octobre : on avance une copie pour connaître le classement, sans toucher à la suite */
  const copie = JSON.stringify(m.enregistrer()),
    w = new Monde({ ...donnees, etat: JSON.parse(copie) });
  while (w.date < `${annee + 1}-11-05`) passerUnJour(w);
  const prix = w.recompenses.find((r) => r.annee === annee);
  fiche.trophees = R.trophees;
  /* les prix annuels attendent la fin de la compétition internationale de l'été */
  fiche.prix = prix;
  fiche.coachs = prix.coachs ?? R.coachs ?? [];
  fiche.coachsLigues = (prix.coachsLigues ?? R.coachsLigues ?? []).map((x) => ({ ...x, ligue: epreuve(x.ligue) }));
  const actifs = [...w.joueurs.values()].filter((j) => !j.retraite),
    effectifs = Object.values(w.divisions).flatMap((l) => l.map((c) => w.effectif(c))),
    phases = {};
  for (const c of Object.values(w.chronique.clubs)) if (c.phase) phases[c.phase] = (phases[c.phase] ?? 0) + 1;
  fiche.monde = {
    faits: w.chronique.faits.filter((x) => x.annee === annee).map((x) => [x.genre, chronique.enClair(w, x)]),
    recits: chronique.recits(w, annee).map((x) => x.titre),
    rivalites: Object.entries(w.chronique.rivalites)
      .toSorted((a, b) => b[1].s - a[1].s)
      .slice(0, 10)
      .map(([k, v]) => [...k.split('|').map(nom), v.s]),
    phases,
    reports: Object.entries(w.reports).length,
    actifs: actifs.length,
    nouveaux: [...w.joueurs.keys()].filter((id) => !avant.has(id)).length,
    retraites: w.joueurs.size - actifs.length - retraitesAvant,
    effectifMin: Math.min(...effectifs.map((l) => l.length)),
    effectifMax: Math.max(...effectifs.map((l) => l.length)),
    sansGardien: effectifs.filter((l) => !l.some((j) => j.poste === 'GK')).length,
    europeSuivante: Object.fromEntries(
      w.saison.matchs
        .filter((x) => w.epreuves[x.comp]?.type === 'europe')
        .flatMap((x) => [x.dom, x.ext].map((c) => [nom(c), w.epreuves[x.comp].nom])),
    ),
  };
  fiche.ballonDor = (prix.classement ?? []).map((x) => [
    x.position,
    joueur(x.id),
    nom(m.joueurs.get(x.id)?.clubId),
    x.points,
  ]);
  m = new Monde({ ...donnees, etat: JSON.parse(copie) });
  controle('sauvegarde relue à l’identique', JSON.stringify(m.enregistrer()) === copie);
  fiche.population = m.population;
  fiche.international = {
    ...{ conflits: m.sel.conflits.length, deplacements: m.sel.deplacements?.length ?? 0 },
    archives: m.sel.archives.map((a) => ({ nom: a.nom, vainqueur: a.vainqueur, date: a.date ?? a.fin ?? null })),
    rangs: Object.entries(m.sel.rangs)
      .toSorted((a, b) => a[1] - b[1])
      .slice(0, 15)
      .map(([c]) => c),
    selectionneurs: Object.values(m.sel.bancs).flat().length,
  };
  fiche.rivalitesCoachs = (m.chronique.coachs ?? []).slice?.(0, 10) ?? null;
  fiche.anomalies = anomalies(m);
  fiche.incidents = m.incidents.length;
  fiche.controles = controles;
  fiche.sauvegardeMo = copie.length / 1e6;
  fiche.secondes = (Date.now() - debut) / 1000;
  bilan.saisons.push(fiche);
  console.log(
    `${etiquette} : ${joues.length} matchs, ${fiche.butsParMatch.toFixed(2)} buts, ${controles.filter((c) => c.ok).length}/${controles.length} recoupements, ` +
      `${fiche.anomalies.length} anomalies, ${fiche.secondes.toFixed(0)} s. ${controles
        .filter((c) => !c.ok)
        .map((c) => c.quoi)
        .join(' ; ')}`,
  );
}
writeFileSync(`${dossier}/resume.json`, JSON.stringify(bilan, null, 1));

/* ---------- La même carrière, jusqu'à la dernière Coupe du monde demandée ---------- */
if (jusqua) {
  const fautes = [];
  while (m.date < `${jusqua}-11-05`) {
    if (saisonFinie(m) && m.date >= `${m.annee + 1}-07-01`) {
      changerDeSaison(m);
      const copie = JSON.stringify(m.enregistrer());
      m = new Monde({ ...donnees, etat: JSON.parse(copie) });
      const sain = JSON.stringify(m.enregistrer()) === copie,
        p = m.population.ans.at(-1);
      console.log(
        `${m.date} : sauvegarde ${sain ? 'relue à l’identique' : 'DIFFÉRENTE'} (${(copie.length / 1e6).toFixed(1)} Mo), population ${p.vivants} (${p.ecart} %), ` +
          `${m.sel.conflits.length} conflit(s) de calendrier, ${anomalies(m).length} anomalie(s)`,
      );
    }
    passerUnJour(m);
    if (m.date.endsWith('-28')) fautes.push(...groupesSains(m, vus));
  }
  writeFileSync(
    `${dossier}/mondiaux.json`,
    JSON.stringify(
      {
        ...{ graine: +graine, mondiaux: m.sel.mondiaux, fautes, groupes: vus.size, conflits: m.sel.conflits },
        ballons: m.recompenses,
        ...{ population: m.population, coachs: m.sel.nomsCoachs, archives: m.sel.archives, journal: m.sel.journal },
        noms: Object.fromEntries(m.recompenses.flatMap((r) => (r.classement ?? []).map((x) => [x.id, joueur(x.id)]))),
      },
      null,
      1,
    ),
  );
  console.log(`${m.sel.mondiaux.length} Coupes du monde, ${vus.size} groupes contrôlés, ${fautes.length} faute(s).`);
}
