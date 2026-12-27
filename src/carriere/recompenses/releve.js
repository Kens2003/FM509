/**
 * Relevé d'une saison pour le Ballon d'or : une seule lecture des matchs joués, à la clôture. Rien n'est inventé : les
 * mesures que le jeu ne produit pas pour tous les matchs (occasions créées, interceptions) n'y figurent pas. Aucun
 * accès à la page.
 */
import { SUPERCOUPES, COUPES } from '../../competitions/formats.js';
import { classementDe } from '../competitions.js';
import { MINIMUM, PRESTIGE, adversite, enjeu, participation } from './notation.js';

const BUTS_MOYENS = 1.45;
const SECONDAIRES = new Set(COUPES.filter((c) => c.secondaire).map((c) => c.id));
const SUPERS = new Set(SUPERCOUPES.map((c) => c.id));

/** Prestige obtenu par chaque club, compétition par compétition : [{ comp, clubId, nom, rang, valeur }]. */
export function parcoursDesClubs(m, montent) {
  const r = [],
    ajouter = (comp, nom, clubId, rang, valeur) => clubId && valeur && r.push({ comp, nom, clubId, rang, valeur });
  for (const e of Object.values(m.epreuves)) {
    if (e.type === 'barrage') continue;
    const bareme =
        PRESTIGE[
          e.type === 'europe' ? e.id : SUPERS.has(e.id) ? 'super' : SECONDAIRES.has(e.id) ? 'secondaire' : 'coupe'
        ],
      au = (motif) =>
        new Set(
          m.saison.autres.filter((x) => x.comp === e.id && motif.test(x.tour ?? '')).flatMap((x) => [x.dom, x.ext]),
        ),
      finale = new Set([e.vainqueur, e.finaliste]),
      demies = au(/^Demi/),
      quarts = au(/^Quart/);
    ajouter(e.id, e.nom, e.vainqueur, 'vainqueur', bareme[0]);
    ajouter(e.id, e.nom, e.finaliste, 'finaliste', bareme[1]);
    for (const c of demies) if (!finale.has(c)) ajouter(e.id, e.nom, c, 'demi-finaliste', bareme[2]);
    for (const c of quarts) if (!finale.has(c) && !demies.has(c)) ajouter(e.id, e.nom, c, 'quart-finaliste', bareme[3]);
  }
  const niveaux = Object.keys(m.divisions).map((l) => {
      const f = m.divisions[l].map((c) => m.clubs.get(c).force);
      return [l, f.reduce((s, v) => s + v, 0) / f.length];
    }),
    fort = Math.max(...niveaux.map(([, v]) => v));
  for (const [ligue, niveau] of niveaux) {
    const { niveau: division, nomCourt: titre } = m.base.championnats.get(ligue),
      l = classementDe(m, ligue).map((x) => x.clubId);
    if (division === 1) {
      /* compétitivité observée, sans qu'un championnat devienne insignifiant */
      const k = Math.max(0.85, Math.min(1, 1 - (fort - niveau) * 0.02));
      PRESTIGE.D1.forEach((v, i) => ajouter(ligue, titre, l[i], ['champion', 'deuxième', 'troisième'][i], v * k));
    } else {
      const promus = new Set(Object.values(montent ?? {}).flat());
      ajouter(ligue, titre, l[0], 'champion', PRESTIGE.D2[0]);
      for (const c of l.slice(1))
        if (promus.has(c)) ajouter(ligue, titre, c, 'promu', PRESTIGE.D2[2]);
        else if (c === l[1]) ajouter(ligue, titre, c, 'deuxième', PRESTIGE.D2[1]);
    }
  }
  return r;
}

const neuf = (id) => ({
  ...{ id, matchs: 0, titulaire: 0, minutes: 0, buts: 0, penaltys: 0, passes: 0, jaunes: 0, rouges: 0, homme: 0 },
  ...{ somme: 0, brute: 0, off: 0, sol: 0, inf: 0, hauts: 0, cadres: 0, arrets: 0, inviolables: 0, decisifs: 0 },
  ...{ gn: 0, gNote: 0, gPoids: 0, gFaits: 0, finales: [], hommeFinale: [], clubs: new Map(), comps: new Map() },
  detail: new Map(),
});
/** Une ligne par joueur ayant joué, quels que soient ses clubs successifs. */
export function relever(m, { montent = {} } = {}) {
  const S = new Map(),
    forces = Object.values(m.divisions)
      .flat()
      .map((c) => m.clubs.get(c).force)
      .sort((a, b) => a - b),
    moyenne = forces.reduce((s, v) => s + v, 0) / forces.length,
    seuil = forces[Math.floor(forces.length * 0.85)],
    force = (id) => m.clubs.get(id)?.force ?? moyenne,
    joues = new Map();
  let fin = '',
    debut = '9';
  for (const x of m.saison.matchs) {
    if (!x.score) continue;
    const cr = m.saison.compteRendu(
      x,
      () => ({ nom: '', num: 0 }),
      () => '',
    );
    if (x.date > fin) fin = x.date;
    if (x.date < debut) debut = x.date;
    const e = m.epreuves[x.comp],
      duree = cr.prolongation ? 120 : 90,
      clubs = [x.dom, x.ext],
      important = enjeu(e?.type, x.tour),
      buts = [...cr.buts].sort((a, b) => a.min - b.min);
    /* le but décisif est celui qui donne l'avantage définitif */
    const gagnant = x.score[0] === x.score[1] ? -1 : x.score[0] > x.score[1] ? 0 : 1,
      decisif = gagnant < 0 ? null : buts.filter((b) => b.camp === gagnant)[x.score[1 - gagnant]],
      valeurs = new Map(),
      cours = [0, 0];
    for (const b of buts) {
      /* un but quand tout est joué pèse moins ; un penalty aussi, sans valoir zéro */
      const v = (cours[b.camp] - cours[1 - b.camp] >= 2 ? 0.6 : 1) * (b === decisif ? 1.15 : 1),
        ajouter = (id, w) => id && valeurs.set(id, (valeurs.get(id) ?? 0) + w * v);
      cours[b.camp]++;
      if (b.csc) continue;
      ajouter(b.id, b.pen ? 0.7 : 1);
      ajouter(b.passeur?.id ?? b.passeurId, 0.7);
      ajouter(b.avant?.id, 0.2);
    }
    cr.equipes.forEach((eq, camp) => {
      const club = clubs[camp],
        cle = `${club}|${x.comp}`,
        rival = force(clubs[1 - camp]),
        a = adversite(rival, moyenne, camp === 1 && !x.neutre),
        ecart = force(club) - rival,
        grand = important >= 1.03 || (rival >= seuil && ecart < 6);
      joues.set(cle, (joues.get(cle) ?? 0) + duree);
      for (const p of eq.joueurs) {
        const j = m.joueurs.get(p.id);
        if (!j || j.fictif) continue;
        if (!S.has(p.id)) S.set(p.id, neuf(p.id));
        const s = S.get(p.id),
          sortie = p.fin ?? duree,
          min = Math.max(0, sortie - p.debut);
        if (!min) continue;
        const t = min / 90,
          sur = buts.filter((b) => b.min > p.debut && b.min <= sortie),
          contre = sur.filter((b) => b.camp !== camp).length,
          pour = sur.length - contre,
          /* une belle note vaut plus contre un fort, une mauvaise coûte moins */
          ajustee = 6 + (p.note - 6) * (p.note >= 6 ? a : 2 - a),
          poids = Math.min(1, min / 60),
          offensif = (valeurs.get(p.id) ?? 0) * a;
        s.matchs++;
        if (p.debut === 0) s.titulaire++;
        s.minutes += min;
        s.buts += p.buts;
        s.passes += p.passesD;
        s.penaltys += buts.filter((b) => b.pen && !b.csc && b.id === p.id).length;
        s.jaunes += p.jaunes;
        s.rouges += p.rouge ? 1 : 0;
        s.brute += p.note;
        s.somme += ajustee * poids;
        s.poids = (s.poids ?? 0) + poids;
        s.off += offensif;
        s.sol += BUTS_MOYENS * t * Math.exp(-0.022 * ecart + 0.012 * (rival - moyenne)) - contre;
        s.inf += pour - contre - 0.07 * ecart * t;
        if (ajustee >= 7) s.hauts += poids;
        if (cr.homme?.id === p.id) s.homme++;
        if (min >= 60 && !contre) s.inviolables++;
        if (decisif && !decisif.csc && decisif.id === p.id) s.decisifs++;
        if (j.poste === 'GK' && min === duree) {
          const subis = cr.equipes[1 - camp].stats?.cadres;
          if (Number.isFinite(subis)) {
            s.cadres += subis;
            s.arrets += Math.max(0, subis - x.score[1 - camp]);
          }
        }
        if (grand) {
          s.gn++;
          s.gNote += ajustee * important * poids;
          s.gPoids += poids;
          s.gFaits += offensif * important + (min >= 60 && !contre ? 0.25 : 0);
        }
        if (x.tour === 'Finale' && min >= 45) s.finales.push(x.comp);
        if (x.tour === 'Finale' && cr.homme?.id === p.id) s.hommeFinale.push(x.comp);
        const c = s.clubs.get(club) ?? { id: club, matchs: 0, minutes: 0, note: 0 };
        c.matchs++;
        c.minutes += min;
        c.note += p.note;
        s.clubs.set(club, c);
        s.comps.set(cle, (s.comps.get(cle) ?? 0) + min);
        const d = s.detail.get(x.comp) ?? { matchs: 0, minutes: 0, buts: 0, passes: 0, inviolables: 0, somme: 0 };
        d.matchs++;
        d.minutes += min;
        d.buts += p.buts;
        d.passes += p.passesD;
        if (min >= 60 && !contre) d.inviolables++;
        /* le mérite d'une compétition : ses notes ajustées, ses gestes décisifs */
        d.somme += (ajustee - 6) * poids + offensif * 0.35;
        s.detail.set(x.comp, d);
      }
    });
  }
  const credits = new Map();
  for (const p of parcoursDesClubs(m, montent)) {
    const k = `${p.clubId}|${p.comp}`;
    credits.set(k, [...(credits.get(k) ?? []), p]);
  }
  /* une équipe qui finit mieux que sa force : écart entre son rang attendu et son rang réel, ramené à la division */
  const surprise = new Map();
  for (const l of Object.keys(m.divisions)) {
    const reel = classementDe(m, l).map((x) => x.clubId),
      attendu = [...reel].sort((a, b) => force(b) - force(a));
    reel.forEach((c, i) => surprise.set(c, (attendu.indexOf(c) - i) / reel.length));
  }
  const saisons = [];
  for (const s of S.values()) {
    const j = m.joueurs.get(s.id),
      clubs = [...s.clubs.values()].sort((a, b) => b.minutes - a.minutes),
      titres = [];
    let prestige = 0,
      total = 0;
    /* une compétition ne crédite un joueur qu'une fois, même s'il l'a jouée avec deux clubs */
    const parComp = new Map();
    for (const [k, min] of s.comps)
      for (const p of credits.get(k) ?? []) {
        const v = participation(min / joues.get(k), s.finales.includes(p.comp));
        if (p.valeur * v > (parComp.get(p.comp)?.credit ?? 0)) parComp.set(p.comp, { ...p, v, credit: p.valeur * v });
      }
    for (const p of parComp.values()) {
      prestige += p.credit;
      total += p.valeur;
      if (p.v >= 0.35) titres.push(p);
    }
    const accessible = [...s.comps.keys()].reduce((v, k) => v + joues.get(k), 0),
      part = s.minutes / accessible,
      [c1, c2] = clubs,
      par90 = (v) => (90 * v) / s.minutes;
    saisons.push({
      ...{ id: s.id, postes: { [j.poste]: s.minutes }, matchs: s.matchs, minutes: s.minutes },
      note: s.somme / s.poids,
      ...{ offensive: par90(s.off), solidite: par90(s.sol), influence: par90(s.inf) },
      arrets: s.cadres >= 20 ? s.arrets / s.cadres : null,
      ...{ hauts: s.hauts / s.poids, homme: s.homme / s.matchs, jaunes: s.jaunes, rouges: s.rouges },
      grands: s.gn ? { n: s.gn, note: s.gNote / s.gPoids, faits: s.gFaits / s.gn } : { n: 0 },
      ...{ prestige, role: total ? prestige / total : participation(part) },
      surprise: clubs.reduce((v, c) => v + (surprise.get(c.id) ?? 0) * c.minutes, 0) / s.minutes,
      /* deux clubs dans la saison : la réussite chez le second compte comme une adaptation */
      adaptation:
        c2?.minutes >= 600
          ? Math.max(0, Math.min(1, (Math.min(c1.note / c1.matchs, c2.note / c2.matchs) - 6.2) / 1.2))
          : null,
      faits: {
        ...{ matchs: s.matchs, titulaire: s.titulaire, minutes: s.minutes, buts: s.buts, penaltys: s.penaltys },
        ...{ passes: s.passes, note: Math.round((100 * s.brute) / s.matchs) / 100, homme: s.homme },
        ...{ decisifs: s.decisifs, jaunes: s.jaunes, rouges: s.rouges },
        inviolables: ['GK', 'CB', 'LB', 'RB', 'DM'].includes(j.poste) ? s.inviolables : null,
        arrets: j.poste === 'GK' && s.cadres ? s.arrets : null,
        hommeFinale: s.hommeFinale,
        titres: titres
          .sort((a, b) => b.valeur - a.valeur)
          .slice(0, 6)
          .map(({ comp, nom, rang }) => ({ comp, nom, rang })),
      },
      clubs: clubs.map(({ id, matchs, minutes }) => ({ id, matchs, minutes })),
      detail: s.detail,
    });
  }
  return {
    debut,
    fin,
    saisons,
    mesurables: saisons.filter((x) => x.minutes >= MINIMUM.minutes && x.matchs >= MINIMUM.matchs),
  };
}
