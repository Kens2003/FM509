/** Prépare une rencontre pour le moteur : deux onze, deux bancs, deux plans de jeu et leurs entraîneurs. */
import { anneeDe, gestesPrecis, notesMoteur, traits } from '../../donnees/adaptateurs/adaptateurMoteur.js';
import { VERS_MOTEUR } from '../../donnees/configuration/postes.js';
import { replier, CLES_ATTRIBUTS } from '../../donnees/configuration/attributs.js';
import { FORMATIONS } from '../tactique/formations.js';
import { creerDirection, placer, rendement } from '../../tactique/direct.js';
import { placesMoteur, planMoteur } from '../../tactique/terrain.js';
import { Match } from '../../moteur/match.js';

const RANG = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));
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
/** Joueur tel que les entraîneurs le lisent, depuis une fiche de la base. */
export const vueDe = (f) => ({
  id: f.id,
  poste: f.profilSportif.postePrincipal,
  secondaires: f.profilSportif.postesSecondaires ?? [],
  notes: f.notes ?? replier(f.caracteristiques),
  limite: f.limite ?? null,
});
/**
 * Équipe au format du moteur. `base` : nom, code et couleurs. `plan` : { formation, consignes, onze: [{ poste, id }],
 * banc: [id], tireur?, coach? } ; sans `coach`, l'équipe est dirigée par un humain. `ficheDe(id)` : fiche de la base ;
 * `etatDe(id)` : { nom, court, numero, cond, acquis? }.
 */
export function equipeDuPlan(base, plan, ficheDe, etatDe) {
  const { onze, banc, formation, consignes } = plan,
    ids = [...onze.map((x) => x.id), ...banc],
    vues = new Map(ids.map((id) => [id, vueDe(ficheDe(id))])),
    etats = new Map(ids.map((id) => [id, etatDe(id)])),
    courts = [...etats.values()].map((e) => e.court ?? e.nom),
    libres = placesMoteur(formation),
    pris = new Set(),
    numeros = new Set([...etats.values()].map((e) => e.numero));
  const nom = (id) => {
    const e = etats.get(id),
      c = e.court ?? e.nom;
    if (courts.filter((x) => x === c).length === 1) return c;
    /* deux homonymes parfaits gardent chacun leurs buts : le numéro les distingue */
    return [...etats.values()].filter((x) => x.nom === e.nom).length === 1 ? e.nom : `${e.nom} ${e.numero ?? id}`;
  };
  /* deux joueurs ne portent jamais le même numéro ; un numéro inconnu est comblé pour ce seul match */
  const numero = (id) => {
    let n = etats.get(id).numero;
    if (!n || pris.has(n)) for (n = 30; pris.has(n) || numeros.has(n);) n++;
    pris.add(n);
    return n;
  };
  const fiche = (id, slot, poste, plus) => {
    const v = vues.get(id),
      gardien = v.poste === 'GK',
      pied = ficheDe(id).identite.piedFort ?? (['LB', 'LWB', 'LM'].includes(v.poste) ? 'G' : 'D'),
      /* hors de son poste, un joueur perd une petite part de ses moyens */
      k = poste ? rendement(v, poste) : 1;
    return {
      ...{ slot, num: numero(id), name: nom(id), cond: etats.get(id).cond ?? 100, ref: id },
      ...{ q: gestesPrecis(v.notes), faible: ficheDe(id).profilSportif.mauvaisPied ?? undefined },
      forme: etats.get(id).forme,
      a: notesMoteur(v.notes, gardien ? 'GK' : 'CM', pied).map((n) => (typeof n === 'number' ? n * k : n)),
      tr: traits(v.notes, slot.split(' ')[0], id, {
        ...{
          poste: v.poste,
          secondaires: v.secondaires,
          annee: anneeDe(ficheDe(id).identite.dateNaissance),
          acquis: etats.get(id).acquis,
        },
      }),
      ...plus,
    };
  };
  const places = libres.map((p, i) => ({ ...p, id: onze[i].id })),
    qualite = (id, c) => vues.get(id).notes[RANG[c]],
    frappe = (id) => qualite(id, 'penaltys') + qualite(id, 'sangFroid') / 4,
    tireur = ids.slice(0, 11).includes(plan.tireur)
      ? plan.tireur
      : onze
          .slice(1)
          .map((x) => x.id)
          .reduce((a, b) => (frappe(b) > frappe(a) ? b : a)),
    onzeIds = ids.slice(0, 11),
    /* sans choix du plan, le moteur prend le meilleur dans ce geste */
    choisi = (id) => (onzeIds.includes(id) ? nom(id) : null);
  return {
    ...{
      ...base,
      tireur: nom(tireur),
      formation,
      consignes,
      places,
      vues,
      coach: plan.coach ?? null,
      prevus: plan.prevus ?? [],
    },
    tireurs: { pen: nom(tireur), cf: choisi(plan.coupsFrancs), corner: choisi(plan.corners) },
    plan: planMoteur(formation, consignes).plan,
    xi: places.map((p) => fiche(p.id, p.slot, p.poste, { cle: p.cle, rang: p.rang, genre: p.genre })),
    bench: banc.map((id) => {
      const v = vues.get(id);
      return fiche(id, [...new Set([v.poste, ...v.secondaires].flatMap((x) => VERS_MOTEUR[x] ?? []))].join(' '), null);
    }),
  };
}
/** Plan d'un humain : sa composition, telle qu'il l'a dessinée. */
export function planDeCompo(compo, joueurDe) {
  if (compo.xi.length !== 11 || compo.xi.some((id) => !joueurDe(id))) throw new Error('La composition est incomplète.');
  const postes = FORMATIONS[compo.formation].postes,
    premier = (k) => compo.tireurs?.[k]?.find((id) => compo.xi.includes(id)) ?? null;
  return {
    formation: compo.formation,
    consignes: compo.consignes,
    onze: compo.xi.map((id, i) => ({ poste: postes[i].poste, id })),
    banc: bancDeMatch(compo, joueurDe).map((j) => j.id),
    prevus: compo.prevus ?? [],
    tireur: premier('penalties'),
    ...{ coupsFrancs: premier('coupsFrancs'), corners: premier('corners') },
  };
}
/**
 * Match prêt à jouer. `regle` : prolongation, tirs au but et cumul du match aller. Deux appels avec la même graine et
 * les mêmes ordres rendent le même match : c'est ce qui permet les temps forts et la revanche.
 */
export function creerMatch(graine, equipes, { regle = {}, cle = [], ordres = [] } = {}) {
  if (!equipes.every((e) => e.places)) return new Match(graine, equipes);
  /* le tempo du championnat vaut pour les deux équipes : il n'en avantage aucune */
  const jouees = regle.rythme ? equipes.map((e) => ({ ...e, rythme: regle.rythme })) : equipes;
  const m = new Match(graine, jouees, {
    regle,
    direction: creerDirection(equipes, {
      ...{ cle: [graine, ...cle], enjeu: regle.prolongation ? 1 : 0, cumul: regle.cumul ?? null },
    }),
  });
  m.aRejouer = [...ordres];
  return m;
}
export { placer };
export const formationConnue = (f) => Boolean(FORMATIONS[f]);

/** Compte rendu lisible par les écrans, tiré du bilan du moteur sans recalcul. */
export function compteRendu(m, equipes) {
  const s = m.summary(),
    refs = equipes.map((e) => new Map([...e.xi, ...e.bench].map((f) => [f.name, f.ref ?? f.tr?.cle ?? null])));
  const qui = (camp, nom) => ({ nom, id: refs[camp].get(nom) ?? null });
  return {
    score: [...s.score],
    prolongation: s.prolongation,
    tab: s.tab,
    formations: s.formations.map((f) => f[0]?.formation ?? null),
    systemes: s.formations,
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
      ...(g.passeur ? { passeur: qui(g.team, g.passeur) } : {}),
      ...(g.avant ? { avant: qui(g.team, g.avant) } : {}),
      ...{ type: g.type, corps: g.corps, origine: g.origine, distance: g.distance },
      ...Object.fromEntries(['centre', 'rebond', 'prolongation'].filter((k) => g[k]).map((k) => [k, true])),
    })),
    faits: m.events
      .filter((e) => e.type !== 'refus')
      .map((e) => ({
        min: e.min,
        type: e.type,
        camp: e.team,
        texte: e.type === 'eclair' ? `Inspiration de ${e.text}` : e.text,
      })),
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
        poteaux: t.stats.post ?? 0,
        ...{ unedeux: t.stats.unedeux, troisieme: t.stats.troisieme, triangles: t.stats.triangle },
        gestes: m.gestes.filter((g) => g.team === i).length,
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
        ...{ avantPasses: p.s.pre, cles: p.s.key, creees: p.s.occ, cadres: p.s.on },
        ...{ centres: p.s.cross, centresOk: p.s.crossOk, tacles: p.s.tack, interceptions: p.s.inter },
        ...{ perdus: p.s.lost, fautes: p.s.foul, arrets: p.s.save, encaisses: p.gk ? p.s.conc : 0, poste: p.kind },
        tirs: p.s.shot,
        passes: p.s.pass,
        reussies: p.s.ok,
        ...(p.s.pens ? { penalties: p.s.pens } : {}),
        jaunes: p.yellow,
        rouge: Boolean(p.red),
      })),
    })),
  };
}
