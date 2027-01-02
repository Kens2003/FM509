/**
 * Ballon d'or de la carrière, saison par saison : clôture au 1er juillet, trente nommés en septembre, scrutin et
 * cérémonie fin octobre, puis archives. Chaque passage ne se fait qu'une fois et les chiffres restent ceux de la saison
 * récompensée. Tout est gardé dans `m.recompenses` ; les écrans ne reçoivent que `vuePublique`. Aucun accès à la page.
 */
import { empreinte } from '../../donnees/services/hasard.js';
import { ajouterJours } from '../../donnees/services/calculAge.js';
import { ageDe } from '../joueurs.js';
import { poster, publier } from '../vie.js';
import { datesDuPrix } from './calendrier.js';
import { bilanInternational, combiner } from './international.js';
import { reunir, selectionneurs } from './coach.js';
import { FAMILLES, VERSION_MODELE, noterSaisons } from './notation.js';
import { relever } from './releve.js';
import { noter } from '../chronique.js';
import {
  annoncerPrix,
  annoncerSoulier,
  attribuerClubs,
  attribuerVotes,
  eligibleGolden,
  progression,
  tropheesDe,
} from './trophees.js';
import { bulletins, depouiller } from './scrutin.js';

/** Libellés remplaçables sans toucher aux données. */
export const LIBELLES = { prix: 'Ballon d’or', lien: 'ballon-dor' };
export const NOMMES = 30;
const ETATS = ['incomplet', 'prepare', 'nommes', 'ceremonie', 'revele', 'archive'];
/** Déroulé de la cérémonie : la dernière position dévoilée à chaque étape. */
export const ETAPES = [
  { nom: 'ouverture', seuil: 31 },
  ...[26, 21, 16, 11].map((seuil) => ({ nom: 'rangs', seuil })),
  ...[10, 9, 8, 7, 6, 5, 4].map((seuil) => ({ nom: 'rang', seuil })),
  { nom: 'finalistes', seuil: 4 },
  { nom: 'laureat', seuil: 4 },
  { nom: 'podium', seuil: 1 },
];
export const ETAPE_LAUREAT = ETAPES.findIndex((e) => e.nom === 'laureat');

/** Relit les prix d'une sauvegarde ; une édition illisible est écartée, jamais recalculée. */
export const lirePrix = (l) =>
  (Array.isArray(l) ? structuredClone(l) : []).filter((r) => {
    const ids = r?.nommes?.map((x) => x.id) ?? [];
    return (
      Number.isInteger(r?.annee) &&
      ETATS.includes(r.etat) &&
      new Set(ids).size === ids.length &&
      (r.etat === 'incomplet' || ids.length === NOMMES) &&
      (!r.classement ||
        (r.classement.length === ids.length &&
          r.classement.every((x, i) => x.position === i + 1 && ids.includes(x.id) && Number.isFinite(x.points))))
    );
  });

/* ---------- Étapes du prix ---------- */
/** Fin de saison : calcule et fige les trente nommés. Une seconde demande ne change rien. */
export function cloturer(m, options) {
  if (m.recompenses.some((r) => r.annee === m.annee)) return null;
  /* l'édition précédente entre aux archives ; une cérémonie jamais regardée est d'abord publiée */
  for (const r of m.recompenses) {
    if (['nommes', 'ceremonie'].includes(r.etat)) reveler(m, r);
    if (r.etat === 'revele') r.etat = 'archive';
  }
  const { debut, fin, saisons, mesurables } = relever(m, options),
    dates = datesDuPrix(m.annee + 1),
    commun = {
      ...{
        annee: m.annee,
        saison: `${m.annee}-${m.annee + 1}`,
        periode: { debut, fin },
        versionModele: VERSION_MODELE,
      },
      ...{ dateNomination: dates.nomination, dateCeremonie: dates.ceremonie, etape: 0 },
    };
  if (mesurables.length < NOMMES) {
    m.recompenses.push({ ...commun, etat: 'incomplet', nommes: [] });
    return m.recompenses.at(-1);
  }
  const parId = new Map(mesurables.map((x) => [x.id, x])),
    r = { ...commun, etat: 'prepare', trophees: attribuerClubs(m, parId), nommes: [] };
  r.candidats = retenir(
    m,
    noterSaisons(saisons).filter((x) => parId.has(x.id)),
    parId,
  );
  m.recompenses.push(r);
  voterPour(m, r);
  /* avec des sélections, les finales de l'été peuvent encore tout changer */
  if (!m.sel) delete r.candidats;
  annoncerSoulier(m, m.recompenses.at(-1));
  return m.recompenses.at(-1);
}
/** Joueurs encore en lice après la saison de clubs : les meilleurs, ceux de chaque poste, et les jeunes. */
function retenir(m, notes, parId) {
  const parPoste = new Map(),
    jeunes = [];
  return notes
    .filter((n, i) => {
      const j = m.joueurs.get(n.id),
        x = parId.get(n.id),
        f = FAMILLES[j.poste] ?? 'relayeur',
        k = (parPoste.get(f) ?? 0) + 1;
      parPoste.set(f, k);
      n.golden = eligibleGolden(m, m.annee, { id: n.id, club: x.clubs[0].id, minutes: x.minutes });
      const jeune = n.golden && jeunes.length < 40;
      if (jeune) jeunes.push(n.id);
      return i < 140 || k <= 14 || jeune || (m.sel?.saisonJoueurs[n.id]?.[7] ?? 0) >= 2;
    })
    .map((n) => {
      const j = m.joueurs.get(n.id),
        x = parId.get(n.id);
      return {
        ...{ id: n.id, nom: j.nom, poste: j.poste, nationalite: j.nationalite ?? null, faits: x.faits },
        clubs: x.clubs.map((c) => ({ ...c, nom: m.clubs.get(c.id)?.nom ?? 'Club inconnu' })),
        merite: n.merite,
        detail: Object.fromEntries(Object.entries(n.detail).map(([k, v]) => [k, v === null ? null : arrondi(v)])),
        ...(n.golden ? { golden: true, progression: arrondi(progression(m, n.id, x.faits)) } : {}),
      };
    });
}
const arrondi = (v) => Math.round(v * 1e3) / 1e3;
/** Mérite final de chacun, trente nommés et prix votés. Relancé après les tournois de l'été, avant toute annonce. */
function voterPour(m, r) {
  const l = r.candidats
    .map((c) => {
      const i = bilanInternational(m, r.annee, c);
      return {
        ...c,
        club: c.clubs[0].id,
        international: i && { poids: i.poids, note: arrondi(i.note) },
        faits: {
          ...c.faits,
          ...(i?.faits ? { selection: i.faits } : {}),
          titres: [...(i?.titres ?? []), ...c.faits.titres].slice(0, 7),
        },
        merite: Math.round(combiner(c.merite, i) * 1e4) / 1e4,
      };
    })
    .sort((a, b) => b.merite - a.merite || (a.id < b.id ? -1 : 1));
  Object.assign(r.trophees, attribuerVotes(m, l, r.annee));
  r.nommes = l
    .slice(0, NOMMES)
    .map(({ golden, progression: p, club, ...x }) => x)
    /* l'ordre enregistré est alphabétique : il ne dit rien du classement */
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || (a.id < b.id ? -1 : 1));
}
/** Le 1er août : toutes les finales de la période sont jouées. Une seule fois, et jamais après l'annonce. */
export function consolider(m) {
  for (const r of m.recompenses) {
    if (r.etat !== 'prepare' || !r.candidats) continue;
    /* un joueur effacé entre-temps ne peut plus être cité */
    r.candidats = r.candidats.filter((c) => m.joueurs.has(c.id));
    voterPour(m, r);
    if (r.coachsCandidats) r.coachs = reunir(r.coachsCandidats, selectionneurs(m, r.annee));
    delete r.candidats;
    delete r.coachsCandidats;
  }
}
/** Chaque jour : annonce, portraits, puis scrutin et ouverture de la cérémonie, dans l'ordre et sans rien perdre. */
export function jour(m) {
  for (const r of m.recompenses) {
    if (r.etat === 'prepare' && m.date >= r.dateNomination) {
      consolider(m);
      annoncer(m, r);
    }
    if (r.etat === 'nommes') portrait(m, r);
    if (r.etat === 'nommes' && m.date >= r.dateCeremonie) voter(m, r);
  }
}
const clubPrincipal = (n) => n.clubs[0];
const cite = (n) => `[[j:${n.id}]] ([[c:${clubPrincipal(n).id}]])`;
function annoncer(m, r) {
  r.etat = 'nommes';
  publier(m, {
    ...{ categorie: LIBELLES.prix, clubs: [], lien: LIBELLES.lien },
    titre: `${LIBELLES.prix} : les 30 nommés de la saison ${r.saison}`,
    resume: 'La liste est connue. Le jury votera avant la cérémonie de la fin octobre.',
    corps: [
      `Trente joueurs sont en lice pour le ${LIBELLES.prix} de la saison ${r.saison}, présentés par ordre alphabétique.`,
      `${r.nommes.map(cite).join(', ')}.`,
    ],
  });
  const nous = r.nommes.filter((n) => m.joueurs.get(n.id)?.clubId === m.moi);
  if (m.moi && nous.length)
    poster(m, {
      ...{ type: 'club', de: 'Organisation du prix', lien: LIBELLES.lien },
      objet:
        nous.length > 1
          ? `${nous.length} de nos joueurs nommés au ${LIBELLES.prix}`
          : `${nous[0].nom} nommé au ${LIBELLES.prix}`,
      corps: [
        `${nous.map((n) => `[[j:${n.id}]]`).join(', ')} : ${nous.length > 1 ? 'ils figurent' : 'ce joueur figure'} parmi les trente nommés de la saison ${r.saison}.`,
        ...nous
          .filter((n) => clubPrincipal(n).id !== m.moi)
          .map((n) => `${n.nom} est récompensé pour sa saison avec ${clubPrincipal(n).nom}.`),
      ],
    });
}
/** Trois portraits entre l'annonce et la cérémonie, choisis sans rapport avec le classement. */
function portrait(m, r) {
  const k = [4, 11, 18].findIndex((n) => ajouterJours(r.dateNomination, n) === m.date);
  if (k < 0) return;
  const n = [...r.nommes].sort(
      (a, b) => empreinte(`${m.graine}|${r.annee}|${a.id}`) - empreinte(`${m.graine}|${r.annee}|${b.id}`),
    )[k],
    f = faitsDe(n);
  publier(m, {
    ...{ categorie: LIBELLES.prix, joueurs: [n.id], clubs: [clubPrincipal(n).id], lien: LIBELLES.lien },
    titre: `${n.nom}, l’un des trente nommés`,
    resume: `Saison ${r.saison} avec ${clubPrincipal(n).nom} : ${f[0]}.`,
    corps: [`${cite(n)} fait partie des trente nommés.`, `Sa saison en chiffres : ${f.join(', ')}.`],
  });
}
/** Scrutin : cent bulletins comptés une seule fois, puis figés. Rien n'est publié avant la cérémonie. */
function voter(m, r) {
  const candidats = r.nommes.map((n) => ({
    ...{ id: n.id, merite: n.merite, detail: n.detail, international: n.international },
    ...{ poste: n.poste, club: clubPrincipal(n).id },
  }));
  r.classement = depouiller(candidats, bulletins(candidats, m.graine, r.saison));
  for (const n of r.nommes) {
    const j = m.joueurs.get(n.id);
    n.age = j ? ageDe(j, r.dateCeremonie) : null;
    n.clubJour =
      j && !j.retraite && j.clubId ? { id: j.clubId, nom: m.clubs.get(j.clubId)?.nom ?? 'Club inconnu' } : null;
    /* les bulletins sont comptés : le détail du calcul n'a plus d'usage */
    delete n.detail;
  }
  r.etat = 'ceremonie';
  poster(m, {
    ...{ type: 'club', de: 'Organisation du prix', lien: LIBELLES.lien },
    objet: `${LIBELLES.prix} : la cérémonie a lieu ce soir`,
    corps: [`Le lauréat de la saison ${r.saison} est désigné. Suivez la cérémonie quand vous le souhaitez.`],
  });
}
/** Étape vue pendant la cérémonie. On peut revenir en arrière ; le résultat, une fois dévoilé, le reste. */
export function avancerCeremonie(m, { annee, etape }) {
  const r = m.recompenses.find((x) => x.annee === annee);
  if (!r?.classement) throw new Error('Cette cérémonie n’a pas encore lieu.');
  if (!Number.isInteger(etape) || etape < 0 || etape >= ETAPES.length) throw new Error('Cette étape n’existe pas.');
  /* un seul pas en avant à la fois : un double clic ne saute rien, et le chemin déjà fait reste acquis */
  if (etape === r.etape + 1) r.etape = etape;
  if (r.etat === 'ceremonie' && r.etape >= ETAPE_LAUREAT) reveler(m, r);
}
/** Affiche les résultats sans regarder la cérémonie. */
export function passerCeremonie(m, { annee }) {
  const r = m.recompenses.find((x) => x.annee === annee);
  if (!r?.classement) throw new Error('Cette cérémonie n’a pas encore lieu.');
  reveler(m, r);
  r.etape = ETAPES.length - 1;
}
function reveler(m, r) {
  if (r.etat === 'nommes') voter(m, r);
  if (r.etat !== 'ceremonie') return;
  r.etat = 'revele';
  const podium = r.classement.slice(0, 3).map((x) => r.nommes.find((n) => n.id === x.id)),
    [un, deux, trois] = podium,
    club = clubPrincipal(un),
    faits = faitsDe(un);
  publier(m, {
    ...{ categorie: LIBELLES.prix, joueurs: [un.id], clubs: [club.id], lien: LIBELLES.lien },
    titre: `${un.nom} remporte le ${LIBELLES.prix}`,
    resume: `Le jury récompense sa saison ${r.saison} avec ${club.nom}.`,
    corps: [
      `${cite(un)} est le lauréat de la saison ${r.saison}, avec ${r.classement[0].points} points.`,
      `Ce qui a convaincu le jury : ${faits.join(', ')}.`,
      `${cite(deux)} et ${cite(trois)} complètent le podium.`,
      ...(un.clubJour && un.clubJour.id !== club.id
        ? [`${un.nom} porte désormais le maillot de [[c:${un.clubJour.id}]].`]
        : []),
    ],
  });
  annoncerPrix(m, r);
  noter(m, {
    ...{ cle: `prix-ballon-${r.annee}`, genre: 'prix', prix: LIBELLES.prix, annee: r.annee },
    ...{ clubs: [club.id], joueurs: [un.id], poids: 4 },
  });
  const nous = podium.filter((n) => m.moi && (n.clubJour?.id === m.moi || clubPrincipal(n).id === m.moi));
  if (!nous.length) return;
  const gagne = nous.includes(un);
  poster(m, {
    ...{ type: 'club', de: 'Direction', lien: LIBELLES.lien },
    ...{ important: true, evenement: { genre: 'recompense', niveau: 'info' } },
    objet: gagne ? `${un.nom} est ${LIBELLES.prix}` : `${nous[0].nom} sur le podium du ${LIBELLES.prix}`,
    corps: nous.map((n) => {
      const place = podium.indexOf(n) + 1;
      return `[[j:${n.id}]] termine ${place === 1 ? 'premier' : place === 2 ? 'deuxième' : 'troisième'} pour sa saison avec [[c:${clubPrincipal(n).id}]].`;
    }),
  });
}

/* ---------- Lecture ---------- */
const pl = (n, mot, pluriel = `${mot}s`) => `${n} ${n > 1 ? pluriel : mot}`;
/** Trois à cinq faits enregistrés, du plus parlant au moins parlant pour ce joueur. */
export function faitsDe(n) {
  const f = n.faits,
    l = [],
    derriere = f.inviolables !== null && f.inviolables !== undefined;
  for (const comp of f.hommeFinale) {
    const t = f.titres.find((x) => x.comp === comp);
    if (t) l.push(`élu homme du match en finale (${t.nom})`);
  }
  const gagnes = f.titres.filter((t) => ['vainqueur', 'champion'].includes(t.rang));
  if (gagnes.length)
    l.push(...gagnes.slice(0, 2).map((t) => (t.rang === 'champion' ? `champion (${t.nom})` : `vainqueur (${t.nom})`)));
  else if (f.titres[0]) l.push(`${f.titres[0].rang} (${f.titres[0].nom})`);
  if (derriere && f.inviolables) l.push(pl(f.inviolables, 'match sans but encaissé', 'matchs sans but encaissé'));
  if (f.arrets) l.push(pl(f.arrets, 'arrêt'));
  if (f.buts >= (derriere ? 4 : 1)) l.push(pl(f.buts, 'but'));
  if (f.passes >= (derriere ? 4 : 1)) l.push(pl(f.passes, 'passe décisive', 'passes décisives'));
  if (f.selection?.butsPhaseFinale) l.push(`${pl(f.selection.butsPhaseFinale, 'but')} en phase finale avec son pays`);
  if (f.homme) l.push(`élu ${f.homme} fois homme du match`);
  l.push(pl(f.matchs, 'match disputé', 'matchs disputés'));
  return l.slice(0, 5);
}
const presenter = (n) => ({
  ...{ id: n.id, nom: n.nom, poste: n.poste, nationalite: n.nationalite, age: n.age ?? null, clubs: n.clubs },
  ...{ clubJour: n.clubJour ?? null, faits: faitsDe(n), titres: n.faits.titres },
});
/**
 * Ce que l'interface peut savoir d'une édition à ce moment : jamais le mérite, et jamais une position avant son
 * dévoilement. Avant l'annonce, la liste elle-même n'est pas transmise.
 */
export function vuePublique(r, date) {
  const v = {
      ...{ annee: r.annee, saison: r.saison, etat: r.etat, etape: r.etape, dateNomination: r.dateNomination },
      ...{ dateCeremonie: r.dateCeremonie, nommes: [], devoiles: [], finalistes: null, laureat: null, date },
    },
    par = new Map(r.nommes.map((n) => [n.id, n])),
    t = r.trophees;
  /* les buts et les championnats sont publics dès l'été ; les autres prix attendent la cérémonie */
  if (t)
    Object.assign(v, {
      soulier: t.soulier,
      championnats: t.championnats,
      europe: t.europe ?? [],
      prix: null,
      onze: null,
    });
  if (['incomplet', 'prepare'].includes(r.etat)) return v;
  v.nommes = r.nommes.map(presenter);
  if (r.etat === 'nommes') return v;
  const fini = r.etat !== 'ceremonie',
    seuil = fini ? 1 : ETAPES[r.etape].seuil,
    ligne = (x) => ({
      ...presenter(par.get(x.id)),
      position: x.position,
      ...(fini ? { points: x.points, premieres: x.premieres } : {}),
    });
  v.devoiles = r.classement.filter((x) => x.position >= seuil).map(ligne);
  if (fini || ETAPES[r.etape].nom === 'finalistes')
    v.finalistes = r.nommes.filter((n) => r.classement.slice(0, 3).some((x) => x.id === n.id)).map(presenter);
  if (fini) v.laureat = v.devoiles[0];
  /* absent des éditions d'anciennes sauvegardes : aucun palmarès inventé */
  if (fini) Object.assign(v, { coachs: r.coachs ?? [], coachsLigues: r.coachsLigues ?? [] });
  if (fini && t) Object.assign(v, { prix: t.prix, onze: t.onze, golden: t.golden ?? null });
  return v;
}
/** Prix publiés d'un joueur : place sur le podium ou nomination, puis les autres trophées de la saison. */
export const prixDuJoueur = (m, id) =>
  [...m.recompenses].reverse().flatMap((r) => [...placeDe(r, id), ...tropheesDe(r, id)]);
const placeDe = (r, id) => {
  if (!['nommes', 'ceremonie', 'revele', 'archive'].includes(r.etat) || !r.nommes.some((n) => n.id === id)) return [];
  const place = ['revele', 'archive'].includes(r.etat) ? r.classement.find((x) => x.id === id).position : null;
  return [
    {
      nom: place === 1 ? LIBELLES.prix : place ? `${LIBELLES.prix} : ${place}e` : `${LIBELLES.prix} : nommé`,
      saison: r.saison,
      place,
    },
  ];
};
/** Nommés d'un club, pour la saison où ils y ont joué. */
export const prixDuClub = (m, clubId) =>
  [...m.recompenses].reverse().flatMap((r) =>
    r.nommes
      .filter((n) => r.etat !== 'prepare' && clubPrincipal(n).id === clubId)
      .map((n) => ({ id: n.id, nom: n.nom, ...placeDe(r, n.id)[0] }))
      .map(({ nom, saison, place, id }) => ({ joueurId: id, prix: nom, saison, place })),
  );
