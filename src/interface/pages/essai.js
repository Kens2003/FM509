/**
 * Match test : deux clubs, leur onze, leur système, leurs consignes et leur tireur, sans carrière ni sauvegarde.
 * Tout reste en mémoire ; aucune carrière n'est lue ni modifiée.
 */
import { h, brut } from '../noyau/html.js';
import { maillot, ecusson, miniTerrain } from '../composants/dessins.js';
import { bouton, carte, vide } from '../composants/elements.js';
import { BASE, ouvrir } from '../sources/base.js';
import { composerLibre, connaitreCoachs, effectifLibre, equipesLibres } from '../match/libre.js';
import { FORMATIONS } from '../tactique/formations.js';
import { STYLES, appliquerStyle } from '../tactique/composition.js';
import { styleAttaque, styleDefense } from '../../tactique/styles.js';
import { aptitudeAu } from '../../tactique/onze.js';
import { cadre } from './entree.js';
import { preparerTest, matchLibre } from './match.js';

const nouvelleGraine = () => crypto.getRandomValues(new Uint32Array(1))[0];
const camp = (clubId) => ({ clubId, formation: '', style: '', onze: null, tireur: '' });
/** Un seul match test en préparation, gardé le temps de la visite. */
const etat = { camps: [camp('C000048'), camp('C000100')], humain: '0', elimination: false };
/** Joueurs utilisables, par club. */
const effectifs = new Map();

let base = null;
const auto = (c) => {
  const autre = etat.camps.find((x) => x !== c);
  return composerLibre(base.club(c.clubId), effectifs.get(c.clubId), c.formation || null, effectifs.get(autre.clubId));
};
const composition = (c) => {
  const a = auto(c);
  return { ...a, onze: c.onze ?? a.onze, consignes: c.style ? appliquerStyle(c.style) : a.consignes };
};
const option = (v, texte, choisi) => h`<option value="${v}"${v === choisi ? brut(' selected') : ''}>${texte}</option>`;

function choixDuCamp(c, i) {
  const club = BASE.clubs.find((x) => x.id === c.clubId),
    vues = effectifs.get(c.clubId),
    p = composition(c),
    de = (id) => vues.find((v) => v.id === id),
    pris = new Set(p.onze.map((x) => x.id)),
    noms = (l) => [...l].sort((a, b) => a.fiche.identite.nomUsuel.localeCompare(b.fiche.identite.nomUsuel, 'fr')),
    places = FORMATIONS[p.formation].postes;
  return carte(
    club.nom,
    h`<div class="mt-tete">${ecusson(club, 54)}<label class="champ"><span>Club</span><select name="club:${i}" data-a-change="regler">${BASE.competitions
      .filter((k) => k.type === 'championnat')
      .map(
        (k) =>
          h`<optgroup label="${k.nom}">${BASE.clubs
            .filter((x) => k.clubs.includes(x.id))
            .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
            .map((x) => option(x.id, x.nom, c.clubId))}</optgroup>`,
      )}</select></label></div>
    <div class="champs"><label class="champ"><span>Système</span><select name="formation:${i}" data-a-change="regler">${option('', `Choix du coach (${auto({ ...c, formation: '' }).formation})`, c.formation)}${Object.keys(FORMATIONS).map((f) => option(f, f, c.formation))}</select></label><label class="champ"><span>Consignes</span><select name="style:${i}" data-a-change="regler">${option('', 'Habitudes du club', c.style)}${Object.entries(STYLES).map(([k, x]) => option(k, x.nom, c.style))}</select></label></div>
    <p class="doux">Avec le ballon : ${styleAttaque(p.consignes).nom}. Sans le ballon : ${styleDefense(p.consignes).nom}.</p>
    <div class="mt-compo">${miniTerrain(
      places.map((x, k) => ({
        x: x.x,
        y: x.y,
        r: 4.6,
        fort: true,
        texte: de(p.onze[k].id).fiche.profilSportif.numero,
      })),
      { titre: `${club.nom} en ${p.formation}`, cls: 'moyen' },
    )}<ol class="feuille mt-onze">${p.onze.map((x, k) => {
      const dispo = [...vues]
        .filter((v) => (v.poste === 'GK') === (x.poste === 'G'))
        .sort((a, b) => aptitudeAu(b, x.poste) - aptitudeAu(a, x.poste));
      return h`<li><abbr>${x.poste}</abbr>${maillot(club.tenue, de(x.id).fiche.profilSportif.numero, { taille: 24 })}<label><span class="invisible">${x.poste}, place ${k + 1}, ${club.nom}</span><select name="joueur:${i}:${k}" data-a-change="regler">${dispo.map((v) => option(v.id, v.fiche.identite.nomUsuel, x.id))}</select></label></li>`;
    })}</ol></div>
    <div class="champs"><label class="champ"><span>Tireur de penalty</span><select name="tireur:${i}" data-a-change="regler">${option('', 'Choix du coach', c.tireur)}${noms(vues.filter((v) => pris.has(v.id))).map((v) => option(v.id, v.fiche.identite.nomUsuel, c.tireur))}</select></label></div>
    <h3>Banc</h3><p class="doux">${bancDe(c, p, vues)
      .map((id) => de(id).fiche.identite.nom || de(id).fiche.identite.nomUsuel)
      .join(', ')}</p>${bouton('Composition automatique', { action: 'auto', id: i, icone: 'faWandMagicSparkles' })}`,
  );
}
/** Banc proposé par le coach, sans les joueurs que nous avons placés dans le onze. */
function bancDe(c, p, vues) {
  const pris = new Set(p.onze.map((x) => x.id)),
    l = p.banc.filter((id) => !pris.has(id));
  for (const v of [...vues].sort((a, b) => b.moy - a.moy)) {
    if (l.length >= Math.min(12, vues.length - 11)) break;
    if (!pris.has(v.id) && !l.includes(v.id)) l.push(v.id);
  }
  return l;
}

/** Prépare les deux équipes et ouvre le direct. `graine` : la même donne le même match, une autre le change. */
export async function lancer(ctx, graine) {
  const choix = etat.camps.map((c, i) => {
      const p = composition(c),
        vues = effectifs.get(c.clubId);
      return {
        ...{ clubId: c.clubId, formation: p.formation, consignes: p.consignes, onze: p.onze },
        ...{ banc: bancDe(c, p, vues), tireur: c.tireur || null, humain: etat.humain === String(i) },
      };
    }),
    equipes = await equipesLibres(base, choix);
  preparerTest({
    equipes,
    clubs: equipes.map((e, i) => ({
      ...BASE.clubs.find((c) => c.id === etat.camps[i].clubId),
      id: null,
      tenue: { principale: e.couleurs.maillot, seconde: e.couleurs.numero, motif: 'uni' },
    })),
    ...{ graine, nous: etat.humain === '' ? -1 : +etat.humain },
    regle: etat.elimination ? { prolongation: true, tab: true } : {},
    rejouer: (autre) => lancer(ctx, autre ? nouvelleGraine() : graine),
  });
  ctx.aller('#/match-test/direct');
}

export function matchTest(ctx) {
  if (ctx.id) return matchLibre(ctx, 'test');
  const manque = etat.camps.map((c) => c.clubId).filter((id) => !effectifs.has(id));
  if (manque.length && BASE.clubs.length)
    ouvrir()
      .then((r) => {
        base = r.base;
        connaitreCoachs(r.profils);
        return Promise.all(manque.map(async (id) => effectifs.set(id, await effectifLibre(base, id))));
      })
      .then(ctx.redessiner)
      .catch((e) => ctx.avis(e.message, 'mauvais'));
  const corps = !BASE.clubs.length
    ? vide('faTriangleExclamation', 'Les clubs n’ont pas pu être chargés.')
    : manque.length
      ? h`<div class="attente"><i class="rotor"></i><p>Veuillez patienter…</p></div>`
      : h`<div class="grille match-test">${etat.camps.map((c, i) => h`<div class="c6">${choixDuCamp(c, i)}</div>`)}</div><section class="carte"><div class="carte-corps mt-pied"><label class="champ"><span>Vous dirigez</span><select name="humain" data-a-change="regler">${option('0', BASE.clubs.find((c) => c.id === etat.camps[0].clubId).nom, etat.humain)}${option('1', BASE.clubs.find((c) => c.id === etat.camps[1].clubId).nom, etat.humain)}${option('', 'Personne : les deux coachs décident', etat.humain)}</select></label><label class="case"><input type="checkbox" name="elimination" data-a-change="regler"${etat.elimination ? brut(' checked') : ''} /><span>Match à élimination directe</span></label>${bouton('Jouer le match', { action: 'jouer', genre: 'fort', icone: 'faPlay' })}</div></section>`;
  return {
    titre: 'Match test',
    plein: true,
    corps: cadre('Match test', corps, { sous: 'Deux clubs, vos réglages, aucune carrière touchée.' }),
    actions: {
      regler: (e) => {
        const [k, i, n] = e.name.split(':');
        if (k === 'humain') etat.humain = e.value;
        else if (k === 'elimination') etat.elimination = e.checked;
        else if (k === 'club') {
          if (etat.camps[1 - i].clubId === e.value) {
            ctx.avis('Choisissez deux clubs différents.', 'mauvais');
            return ctx.redessiner();
          }
          etat.camps[i] = camp(e.value);
        } else if (k === 'joueur') {
          const c = etat.camps[i],
            l = composition(c).onze.map((x) => ({ ...x })),
            ancien = l[n].id,
            double = l.find((x) => x.id === e.value);
          /* le joueur occupe déjà une place : les deux échangent */
          if (double) double.id = ancien;
          l[n].id = e.value;
          c.onze = l;
        } else {
          etat.camps[i][k] = e.value;
          if (k === 'formation') etat.camps[i].onze = null;
        }
        ctx.redessiner();
        document.querySelector(`[name="${e.name}"]`)?.focus({ preventScroll: true });
      },
      auto: (b) => {
        Object.assign(etat.camps[b.dataset.id], { onze: null, tireur: '' });
        ctx.redessiner();
      },
      jouer: () => lancer(ctx, nouvelleGraine()),
    },
  };
}
