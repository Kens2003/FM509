/**
 * Match test : deux clubs, leur onze, leur système, leurs consignes et leur tireur, sans carrière ni sauvegarde.
 * Tout reste en mémoire ; aucune carrière n'est lue ni modifiée.
 */
import { h, brut } from '../noyau/html.js';
import { drapeau, maillot, ecusson, miniTerrain } from '../composants/dessins.js';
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
/** Où en est le choix de chaque équipe : pays, puis division, puis équipe. `ouvert` vide : le choix est fait. */
const parcours = [{ ouvert: '' }, { ouvert: '' }];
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

const championnats = (pays) =>
  BASE.competitions
    .filter((k) => k.type === 'championnat' && (!pays || k.pays === pays))
    .sort((a, b) => a.niveau - b.niveau);
/** Ce que montre le choix d'une équipe : les réponses déjà données et les options de l'étape ouverte. */
export function etapesClub(clubId, vu = {}) {
  const actuelle = championnats().find((k) => k.clubs.includes(clubId)),
    pays = vu.pays ?? actuelle?.pays,
    divisions = championnats(pays),
    division =
      divisions.find((k) => k.id === vu.division) ?? divisions.find((k) => k.id === actuelle?.id) ?? divisions[0];
  return {
    ...{ pays, division, divisions },
    paysOuverts: BASE.pays.filter((p) => championnats(p.id).length),
    equipes: BASE.clubs.filter((x) => division?.clubs.includes(x.id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  };
}
function choixDuClub(club, i) {
  const vu = parcours[i],
    e = etapesClub(club.id, vu),
    autre = etat.camps[1 - i].clubId,
    /* un pays ou une division que l'on vient de changer n'a pas encore d'équipe */
    fixe = e.division?.clubs.includes(club.id),
    etape = (id, k, titre, valeur) =>
      h`<li><button type="button" data-a="etapeClub" data-id="${i}:${id}" aria-expanded="${String(vu.ouvert === id)}"><i>${k}</i><span><small>${titre}</small><b>${valeur}</b></span></button></li>`,
    carteChoix = (id, choisi, corps, raison) =>
      h`<button type="button" class="choix-carte compacte" data-a="choisirClub" data-id="${i}:${vu.ouvert}:${id}" aria-pressed="${String(choisi)}"${raison ? brut(' disabled') : ''}>${corps}${raison && h`<small>${raison}</small>`}</button>`;
  return h`<ol class="choix-equipe" aria-label="Équipe ${i + 1}">${etape('pays', 1, 'Pays', h`${drapeau(e.pays, 20)} ${BASE.pays.find((p) => p.id === e.pays)?.nom}`)}${etape('division', 2, 'Division', e.division?.nom ?? '')}${etape('equipe', 3, 'Équipe', fixe ? club.nom : 'À choisir')}</ol>${
    vu.ouvert &&
    h`<div class="options-equipe ${vu.ouvert}" role="group" aria-label="${{ pays: 'Pays', division: 'Division', equipe: 'Équipe' }[vu.ouvert]}">${{
      pays: () => e.paysOuverts.map((p) => carteChoix(p.id, p.id === e.pays, h`${drapeau(p.id, 30)}<b>${p.nom}</b>`)),
      division: () =>
        e.divisions.map((k) =>
          carteChoix(k.id, k === e.division, h`<b>${k.nom}</b><small>${k.clubs.length} équipes</small>`),
        ),
      equipe: () =>
        e.equipes.map((x) =>
          carteChoix(x.id, x.id === club.id, h`${ecusson(x, 30)}<b>${x.nom}</b>`, x.id === autre && 'Déjà choisie'),
        ),
    }[vu.ouvert]()}</div>`
  }`;
}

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
    h`<div class="mt-tete">${ecusson(club, 54)}<div>${choixDuClub(club, i)}</div></div>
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
        else if (k === 'joueur') {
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
      etapeClub: (b) => {
        const [i, etape] = b.dataset.id.split(':');
        parcours[i].ouvert = parcours[i].ouvert === etape ? '' : etape;
        ctx.redessiner();
      },
      /* chaque réponse ouvre l'étape suivante ; seule l'équipe change le match */
      choisirClub: (b) => {
        const [i, etape, id] = b.dataset.id.split(':');
        let suite = '';
        if (etape === 'pays') {
          const seule = championnats(id).length === 1;
          suite = seule ? 'equipe' : 'division';
          parcours[i] = { ouvert: suite, pays: id };
        } else if (etape === 'division') {
          suite = 'equipe';
          parcours[i] = { ...parcours[i], division: id, ouvert: suite };
        } else {
          parcours[i] = { ouvert: '' };
          if (etat.camps[i].clubId !== id) etat.camps[i] = camp(id);
        }
        ctx.redessiner();
        document
          .querySelector(
            suite
              ? `[data-a="choisirClub"][data-id^="${i}:${suite}:"]:not(:disabled)`
              : `[data-a="etapeClub"][data-id="${i}:equipe"]`,
          )
          ?.focus({ preventScroll: true });
      },
      auto: (b) => {
        Object.assign(etat.camps[b.dataset.id], { onze: null, tireur: '' });
        ctx.redessiner();
      },
      jouer: () => lancer(ctx, nouvelleGraine()),
    },
  };
}
