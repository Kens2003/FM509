/**
 * Les deux bancs pendant un match en direct : mêmes entraîneurs, mêmes règles et mêmes fonctions que le calcul rapide.
 * Le côté dirigé par un humain n'est jamais changé sans lui, sauf pour réorganiser dix joueurs après une expulsion.
 */
import { REMPLACEMENTS, appliquerDelta, mieuxRanger, relire, remplacements } from './coach.js';
import { aptitudeAu, familiarite, redistribuer } from './onze.js';
import { placesMoteur, planMoteur } from './terrain.js';

/** Qui sort, dans l'ordre, pour laisser entrer un gardien après l'exclusion du premier. */
const SACRIFIES = ['MOC', 'AG', 'AD', 'BU', 'MC', 'MG', 'MD', 'MDC'];

/** Associe des joueurs déjà choisis aux places du moteur : rend les places avec l'identifiant de chacun. */
export function placer(joueurs, formation) {
  const l = redistribuer(joueurs, formation),
    places = placesMoteur(formation, joueurs.length);
  return places.map((p) => ({ ...p, id: l.find((x) => x.rang === p.i).j.id }));
}

/**
 * `camps` : [{ coach | null, formation, consignes, vues: Map(id → { id, poste, secondaires, notes }) }, …], domicile
 * d'abord ; `coach` nul pour un humain. `cle` : ce qui identifie le match, pour des choix toujours identiques.
 */
export function creerDirection(camps, { cle = [], enjeu = 0, cumul = null } = {}) {
  const etat = camps.map((c) => ({
      ...{ ...c, consignes: { ...c.consignes }, postes: new Map(), derniere: null, hommes: 11, vu: -9 },
    })),
    vueDe = (e, p) => e.vues.get(p.tr.cle);
  const organiser = (m, t, formation, consignes, texte) => {
    const e = etat[t],
      T = m.T[t],
      l = placer(
        T.ps.map((p) => vueDe(e, p)),
        formation,
      ),
      { plan } = planMoteur(formation, consignes, T.ps.length);
    e.formation = formation;
    e.consignes = { ...consignes };
    e.postes = new Map(l.map((x) => [x.id, x.poste]));
    m.organiser(t, { formation, places: l, plan }, texte);
  };
  /** Côté par lequel passent les tirs adverses, s'il se dégage nettement. */
  const coteFaible = (m, t) => {
    const l = m.menaces?.[1 - t] ?? [],
      g = l.filter((y) => y < 24).length,
      d = l.filter((y) => y > 44).length;
    if (l.length < 4 || Math.abs(g - d) < 3) return [null, 0];
    return [g > d ? 'DG' : 'DD', Math.min(1, Math.max(g, d) / 9)];
  };
  /** Contrôle perdu au milieu, de 0 à 1. Une équipe qui choisit de laisser le ballon n'a rien perdu. */
  const milieuPerdu = (m, t, e) => {
    const [nous, eux] = [m.T[t].s.poss, m.T[1 - t].s.poss];
    if (nous + eux < 200 || e.consignes.soutien < 40) return 0;
    return Math.max(0, Math.min(1, (0.44 - nous / (nous + eux)) / 0.12));
  };
  /** Attaquants qui se marchent dessus : fois où l'un a dû s'écarter depuis dix minutes, de 0 à 1. */
  const espaceGene = (m, t) => Math.min(1, (m.T[t].genes?.filter((x) => m.t - x < 160).length ?? 0) / 6);
  return {
    regles: REMPLACEMENTS,
    etat,
    /** Ordre d'un humain : { formation, consignes, places? }. */
    organisation(m, t, o) {
      const e = etat[t],
        T = m.T[t],
        f = o.formation ?? e.formation,
        c = o.consignes ?? e.consignes,
        presents = new Set(T.ps.map((p) => p.tr.cle));
      /* les places choisies à la main sont gardées tant que ces joueurs sont bien sur le terrain */
      const l =
          o.places?.length === T.ps.length && o.places.every((x) => presents.has(x.id))
            ? placesMoteur(f, T.ps.length).map((p, i) => ({ ...p, id: o.places[i].id }))
            : placer(
                T.ps.map((p) => vueDe(e, p)),
                f,
              ),
        { plan } = planMoteur(f, c, T.ps.length);
      e.formation = f;
      e.consignes = { ...c };
      e.postes = new Map(l.map((x) => [x.id, x.poste]));
      return { formation: f, places: l, plan };
    },
    posteDe: (t, id) => etat[t].postes.get(id) ?? null,
    demarrer(m) {
      etat.forEach((e, t) => {
        e.postes = new Map(m.data[t].places.map((x) => [x.id, x.poste]));
      });
    },
    arret(m, T) {
      const t = T.t,
        e = etat[t],
        min = m.pause ? [45, 90, 105][m.half - 1] : m.minute(),
        ecart = m.score[t] - m.score[1 - t] + (cumul ? (t ? -1 : 1) * (cumul[0] - cumul[1]) : 0);
      if (T.ps.length < e.hommes) {
        e.hommes = T.ps.length;
        /* gardien exclu : l'entraîneur sacrifie un joueur offensif pour faire entrer son remplaçant */
        const but = T.bench.find((p) => p.gk);
        if (e.coach && but && !T.ps.some((p) => p.gk)) {
          const x = SACRIFIES.map((k) => T.ps.find((p) => e.postes.get(p.tr.cle) === k)).find(Boolean) ?? T.ps.at(-1);
          m.changer(t, [{ sort: x.tr.cle, entre: but.tr.cle }]);
        }
        /* à dix, l'entraîneur garde son système ou prend le voisin où ses hommes restants se rangent le mieux */
        const f = e.coach
          ? mieuxRanger(
              e.coach,
              e.formation,
              T.ps.map((p) => vueDe(e, p)),
            )
          : e.formation;
        organiser(m, t, f, e.consignes);
      }
      /* un remplaçant prend le poste de celui qu'il remplace */
      for (const p of T.ps)
        if (!e.postes.has(p.tr.cle) || (e.postes.get(p.tr.cle) === 'G') !== p.gk)
          e.postes.set(p.tr.cle, placesMoteur(e.formation, T.ps.length).find((x) => x.cle === p.cle)?.poste ?? 'MC');
      if (!e.coach) {
        /* remplacements prévus avant le match : au premier arrêt après la minute choisie, si les deux joueurs y sont */
        const dus = (e.prevus ?? []).filter((x) => min >= x.min);
        if (!dus.length) return;
        e.prevus = e.prevus.filter((x) => min < x.min);
        const l = dus.filter((x) => T.ps.some((p) => p.tr.cle === x.sort) && T.bench.some((p) => p.tr.cle === x.entre));
        if (l.length) m.changer(t, l);
        return;
      }
      const { max } = m.droits,
        blesses = T.need.filter((p) => T.ps.includes(p)),
        changer = (l) => !m.changer(t, l);
      T.need = [];
      if (blesses.length) {
        const l = [];
        for (const p of blesses) {
          const q = T.bench
            .filter((b) => b.gk === p.gk && !l.some((x) => x.entre === b.tr.cle))
            .sort(
              (a, b) =>
                aptitudeAu(vueDe(e, b), e.postes.get(p.tr.cle)) - aptitudeAu(vueDe(e, a), e.postes.get(p.tr.cle)),
            )
            .at(0);
          if (q) l.push({ sort: p.tr.cle, entre: q.tr.cle });
        }
        if (l.length && changer(l)) {
          for (const c of l) e.postes.set(c.entre, e.postes.get(c.sort));
          /* le remplaçant n'est pas du même métier : mieux vaut parfois déplacer l'équipe que lui */
          const f = mieuxRanger(
            e.coach,
            e.formation,
            T.ps.map((p) => vueDe(e, p)),
          );
          if (f !== e.formation) {
            e.derniere = min;
            organiser(m, t, f, e.consignes, `${T.name} passe en ${f}`);
          }
        }
      }
      /* une relecture par tranche de quatre minutes, et toujours à une pause */
      if (!m.pause && min - e.vu < 4) return;
      e.vu = min;
      const [cote, danger] = coteFaible(m, t),
        d = relire(
          e.coach,
          {
            ...{ minute: min, ecart, formation: e.formation, hommes: T.ps.length, coteFaible: cote, danger },
            ...{ derniere: e.derniere, enjeu, milieu: milieuPerdu(m, t, e), gene: espaceGene(m, t) },
          },
          [...cle, t],
        ),
        sur = T.ps.map((p) => ({
          ...{ poste: e.postes.get(p.tr.cle), j: vueDe(e, p), energie: m.energie(p), jaunes: p.yellow },
        })),
        l = remplacements(e.coach, {
          ...{ terrain: sur, banc: T.bench.map((p) => vueDe(e, p)), minute: min, ecart, reste: max - T.subs },
          cle: [...cle, t],
        }).map((x) => ({ sort: x.sort.j.id, entre: x.entre.id }));
      if (d.type === 'cote' && T.subs + l.length < max && min >= 45) {
        const x = sur.find((y) => y.poste === d.cote && !l.some((q) => q.sort === y.j.id)),
          b = T.bench
            .map((p) => vueDe(e, p))
            .find(
              (y) =>
                x &&
                y.poste !== 'GK' &&
                !l.some((q) => q.entre === y.id) &&
                aptitudeAu(y, d.cote) > aptitudeAu(x.j, d.cote) * 0.98,
            );
        if (b) l.push({ sort: x.j.id, entre: b.id });
      }
      if (l.length) {
        for (const c of l) e.postes.set(c.entre, e.postes.get(c.sort));
        changer(l);
      }
      if (d.type === 'conserver') return;
      e.derniere = min;
      const c = appliquerDelta(e.consignes, d.consignes);
      if (d.type === 'systeme' && d.formation !== e.formation)
        organiser(m, t, d.formation, c, `${T.name} passe en ${d.formation}`);
      else {
        e.consignes = c;
        m.organiser(t, { plan: planMoteur(e.formation, c, T.ps.length).plan });
      }
    },
  };
}
/** Un joueur loin de son poste perd une petite part de ses moyens, dans les deux camps. */
export const rendement = (vue, poste) => 0.88 + 0.0012 * familiarite(vue, poste);
