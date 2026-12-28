/** Manager, bilan de saison, célébrations et passage à la saison suivante. */
import { faitDeLaSaison } from '../composants/actions.js';
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { ABSENT, argent, date, euros, nombre, pluriel, salaire } from '../noyau/format.js';
import { mouvementReduit } from '../noyau/preferences.js';
import { avatar, drapeau, nomPays, trace, trophee, ecusson, maillot, miniTerrain } from '../composants/dessins.js';
import { postesOuverts, postuler } from '../composants/postes.js';
import {
  bouton,
  carte,
  vide,
  onglets,
  ongletActif,
  panneau,
  fiche,
  chiffre,
  nomClub,
  puce,
  lienJoueur,
  lienCarte,
  ligneMatch,
} from '../composants/elements.js';
import { barres, repartition } from '../composants/graphiques.js';
import { PROFILS } from './carriere.js';
import { meilleursListe } from './competitions.js';
import { pointsFormation } from './tactique.js';
import { gravite } from './joueur.js';

const ONGLETS = [
  ['presentation', 'Présentation'],
  ['carriere', 'Carrière'],
  ['statistiques', 'Statistiques'],
  ['palmares', 'Palmarès'],
  ['objectifs', 'Objectifs'],
  ['direction', 'Direction'],
  ['postes', 'Postes ouverts'],
];
const ETATS = {
  bonnevoie: ['En bonne voie', 'bon', 'faArrowTrendUp'],
  surveiller: ['À surveiller', 'moyen', 'faEye'],
  atteint: ['Atteint', 'bon', 'faCheck'],
  manque: ['Non atteint', 'mauvais', 'faXmark'],
};
const objectifs = (s) =>
  s.objectifs.length
    ? h`<div class="grille-objectifs">${s.objectifs.map((o) => h`<details class="carte objectif"><summary><span>${puce(o.importance, 'accent')}${o.statut ? puce(...ETATS[o.statut]) : puce('Pas commencé')}</span><b>${o.nom}</b><small>Échéance : ${date(o.echeance)}</small></summary><p>${o.detail}</p>${o.attendu && h`<p class="doux">Place attendue : entre ${o.attendu[0]} et ${o.attendu[1]}. En dessous de la ${o.minimum}e, la direction s’inquiéterait. Son rêve : ${o.ambition === 1 ? 'la première place' : `la ${o.ambition}e place`}.</p>`}${o.comp && bouton('Voir la compétition', { href: lien('competition/' + o.comp), genre: 'petit' })}</details>`)}</div>`
    : vide('faBullseye', 'Aucun objectif fixé par une direction.');
const NIVEAUX = { Totale: 'bon', Solide: 'bon', Correcte: '', Fragile: 'moyen', Faible: 'mauvais' };
function direction(s) {
  const d = s.direction;
  if (!d) return vide('faBuildingColumns', 'Aucune direction à qui rendre des comptes.');
  const liste = (l, ic) =>
    h`<ul class="simple avis-direction">${l.map((t) => h`<li>${icone(ic)}<span>${t}</span></li>`)}</ul>`;
  return h`<div class="grille"><div class="c6">${carte(
    'Confiance de la direction',
    h`<p class="confiance">${puce(d.confiance, NIVEAUX[d.confiance] ?? 'mauvais')}</p>${
      d.sursis
        ? h`<div class="alerte">${icone('faTriangleExclamation')}<p><b>Une échéance est fixée</b> ${pluriel(d.sursis.points, 'point')} à prendre en ${d.sursis.matchs} matchs. Déjà ${pluriel(d.sursis.pris, 'point')} en ${pluriel(d.sursis.joues, 'match', 'matchs')}.</p></div>`
        : ''
    }${d.contre.length ? h`<h3>Ce qui inquiète</h3>${liste(d.contre, 'faArrowTrendDown')}` : ''}${d.pour.length ? h`<h3>Ce qui plaît</h3>${liste(d.pour, 'faArrowTrendUp')}` : ''}${!d.pour.length && !d.contre.length ? h`<p class="doux">Rien de marquant : la direction observe.</p>` : ''}`,
    { ic: 'faBuildingColumns' },
  )}</div><div class="c6">${carte(
    'Vos dirigeants',
    h`${fiche([
      ['Caractère', d.nom],
      ['Façon de juger', d.texte],
    ])}<p class="doux">Le classement compte, mais aussi la forme, les moyens reçus, les blessés, les coupes, les jeunes et vos déclarations.</p>${bouton('Démissionner', { action: 'demissionner', genre: 'danger-doux', raison: d.demission })}`,
  )}</div></div>`;
}
/** Ce que coûte un départ choisi, dit avant de confirmer. */
function depart(s) {
  const d = s.pro?.depart,
    du = d ? d.preavis + d.formation : 0;
  return `Vous quittez ${s.monClub.nom} aujourd’hui, sans indemnité. ${
    du ? `Préavis et formation à rembourser : ${argent(du)}, dans la limite de votre solde. ` : ''
  }Vos actions en cours dans ce club s’arrêtent. Votre carrière continue sans club, avec son histoire.`;
}
export function manager(ctx) {
  const { s } = ctx,
    m = s.manager,
    o = ongletActif(ctx, ONGLETS),
    st = s.pro ? m.saisonEnCours : s.clubId ? s.statsClub(s.clubId) : null,
    car = m.carriere || [],
    tot = [...car, ...(st ? [st] : [])].reduce((t, x) => ({ v: t.v + x.v, n: t.n + x.n, d: t.d + x.d }), {
      v: 0,
      n: 0,
      d: 0,
    }),
    mj = tot.v + tot.n + tot.d,
    titres = s.palmares.filter(
      (p) =>
        car.some((x) => x.saison === p.saison && x.clubId === p.clubId) ||
        (p.saison === s.saison && p.clubId === s.clubId),
    );
  const vues = {
    presentation: () =>
      h`<div class="grille"><div class="c6">${carte(
        'Identité',
        fiche([
          ['Nationalité', nomPays(m.nationalite)],
          ['Âge', `${m.age} ans`],
          ['Parcours', PROFILS[m.profil]?.[0]],
          [
            'Réputation',
            s.pro ? s.pro.reputation.dimensions.find((d) => d.id === 'sportive').mot : PROFILS[m.profil]?.[3],
          ],
          ['Club', nomClub(s.monClub)],
        ]),
      )}</div><div class="c6">${carte('Contrats', m.contrats?.length ? h`<ul class="simple">${m.contrats.map((c) => h`<li>${nomClub(s.club(c.clubId))}<small>${date(c.debut)} au ${date(c.fin)}</small><b>${salaire(c.salaire)}</b></li>`)}</ul>` : vide('faFileSignature', 'Aucun contrat signé.'))}</div></div>`,
    carriere: () =>
      h`${carte(
        'Saisons dirigées',
        car.length || st
          ? h`<ol class="frise-palmares">${st ? h`<li><time>${s.saison}</time>${ecusson(s.monClub, 36)}<div><b>${s.monClub.nom}</b><small>En cours : ${st.v} V, ${st.n} N, ${st.d} D</small></div></li>` : ''}${car.map((x) => h`<li><time>${x.saison}</time>${ecusson(s.club(x.clubId), 36)}<div><b>${s.club(x.clubId)?.nom}</b><small>${x.resultat} · ${x.v} V, ${x.n} N, ${x.d} D</small></div></li>`)}</ol>`
          : vide('faClockRotateLeft', 'Votre première saison commence.'),
      )}${
        m.postes?.length
          ? carte(
              'Postes précédents',
              h`<ul class="simple">${m.postes.map((p) => h`<li>${nomClub(s.club(p.clubId))}<small>${date(p.debut)} au ${date(p.fin)} · ${p.v} V, ${p.n} N, ${p.d} D</small><span>${p.motif}</span></li>`)}</ul>`,
            )
          : ''
      }`,
    statistiques: () =>
      mj
        ? h`<div class="chiffres quatre">${chiffre('Matchs dirigés', mj)}${chiffre('Taux de victoire', (100 * tot.v) / mj, { suffixe: ' %', ton: 'accent' })}${chiffre('Saisons', car.length + (st ? 1 : 0))}${chiffre('Clubs', new Set([...car.map((x) => x.clubId), s.clubId].filter(Boolean)).size)}</div>${carte(
            'Bilan',
            repartition(
              [
                { nom: 'Victoires', v: tot.v, cls: 'p-vert' },
                { nom: 'Nuls', v: tot.n, cls: 'p-gris' },
                { nom: 'Défaites', v: tot.d, cls: 'p-rouge' },
              ],
              { titre: 'Bilan' },
            ),
          )}`
        : vide('faChartSimple', 'Aucun match dirigé.'),
    palmares: () =>
      h`${titres.length ? h`<div class="vitrine">${titres.map((p) => h`<div class="carte titre-gagne">${trophee(s.competition(p.comp).type, 64)}<b>${s.competition(p.comp).nom}</b><small>${p.saison}</small></div>`)}</div>` : ''}${m.distinctions?.length ? carte('Distinctions', h`<ul class="simple">${m.distinctions.map((d) => h`<li>${icone('faMedal')}<span>${d.nom}</span><small>${d.saison}</small></li>`)}</ul>`) : !titres.length && vide('faTrophy', 'Aucun titre pour l’instant.')}`,
    objectifs: () =>
      h`${objectifs(s)}${s.decisionsDirection?.length ? carte('Décisions de la direction', h`<ul class="simple">${s.decisionsDirection.map((d) => h`<li><time>${date(d.date)}</time><span>${d.texte}</span></li>`)}</ul>`) : ''}`,
  };
  vues.direction = () => direction(s);
  vues.postes = () =>
    carte('Clubs à la recherche d’un entraîneur', postesOuverts(s, 20), {
      ic: 'faBriefcase',
      action: s.pro && lienCarte('Tous les détails', lien('emplois')),
    });
  return {
    actions: {
      postuler: postuler(ctx),
      demissionner: async () => {
        if (
          !(await ctx.confirmer({
            titre: 'Quitter votre club',
            texte: depart(s),
            oui: 'Démissionner',
            danger: true,
          }))
        )
          return;
        await ctx.agir('demissionner');
        ctx.avis('Vous avez quitté le club');
        ctx.aller('quartier');
      },
    },
    titre: m.nom,
    entete: h`<header class="bandeau-club">${trace()}${avatar(m, 96)}<div><h1 tabindex="-1">${m.nom}</h1><p>${drapeau(m.nationalite)} ${s.monClub ? `Manager de ${s.monClub.nom}` : 'Sans club'}</p></div>${s.pro ? bouton('Espace professionnel', { href: lien('professionnel'), icone: 'faIdCard' }) : ''}</header>`,
    corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`,
  };
}

/* ---------- Bilan ---------- */
export function bilan(ctx) {
  const { s } = ctx,
    b = s.bilanSaison,
    c = s.monClub;
  if (!b || !c)
    return {
      titre: 'Bilan de saison',
      corps: vide(
        'faFlagCheckered',
        'La saison n’est pas terminée.',
        bouton('Les chiffres de la saison', { href: lien('chiffres') }),
        'Le bilan sera disponible après la dernière rencontre.',
      ),
    };
  const ligue = s.competitionsDe(c.id).find((x) => x.type === 'championnat'),
    cl = s.classement(ligue.id).find((x) => x.clubId === c.id),
    st = s.statsClub(c.id),
    star = s.joueur(b.joueurId),
    ss = star && s.statsJoueur(star.id),
    f = s.finances,
    tr = s.transferts.filter(
      (t) => (t.de === c.id || t.vers === c.id) && (t.saison === s.saison || t.date >= `${s.saison.slice(0, 4)}-07-01`),
    ),
    titres = s.palmares.filter((p) => p.saison === s.saison && p.clubId === c.id),
    formes = Object.entries(st.formations).sort((x, y) => y[1] - x[1]),
    /* sans comptes mensuels, seul le budget annuel est connu */
    som = (k) => (f?.mois ? f.mois.reduce((t, m) => t + m[k], 0) : (f?.[k] ?? null)),
    S = [
      ['resultats', 'Résultats'],
      ['joueurs', 'Joueurs'],
      ['equipe', 'Jeu'],
      ['club', 'Club'],
      ['objectifs', 'Objectifs'],
    ];
  const forts = s.resultats(c.id).sort((x, y) => {
    const e = (m) => (m.dom === c.id ? 1 : -1) * (m.score[0] - m.score[1]);
    return e(y) - e(x);
  });
  return {
    titre: `Bilan ${s.saison}`,
    entete: h`<header class="bilan-tete">${trace()}${ecusson(c, 96)}<div><p>${c.nom}</p><h1 tabindex="-1">Saison ${s.saison}</h1><p>${ligue.nom} : <b>${cl.place}${cl.place === 1 ? 'er' : 'e'}</b> avec ${pluriel(cl.pts, 'point')}</p></div>${titres.length ? trophee(s.competition(titres[0].comp).type, 110) : ''}</header>`,
    corps: h`<nav class="ancres" aria-label="Sections du bilan">${S.map(([k, n]) => h`<button type="button" data-a="section" data-id="${k}">${n}</button>`)}</nav>
    <section id="resultats"><h2 class="titre-groupe">Résultats</h2><div class="chiffres quatre vedettes">${chiffre('Place finale', `${cl.place}${cl.place === 1 ? 'er' : 'e'}`, { ton: 'accent', sous: `sur ${ligue.clubs.length}` })}${chiffre('Points', cl.pts, { anime: true })}${chiffre('Buts marqués', st.bp, { anime: true })}${chiffre('Titres', titres.length, { anime: true })}</div><div class="grille"><div class="c6">${carte(
      'Parcours',
      h`<ul class="simple">${s.competitionsDe(c.id).map((k) => {
        const l = s.resultats(c.id).filter((m) => m.comp === k.id),
          d = l.at(-1);
        return h`<li>${trophee(k.type, 30)}<a href="${lien('competition/' + k.id)}">${k.nom}</a><b>${k.type === 'championnat' ? `${cl.place}${cl.place === 1 ? 'er' : 'e'}` : !d ? ABSENT : d.tour === 'Finale' && s.issue(d, c.id) === 'V' ? 'Vainqueur' : `Éliminé en ${d.tour.toLowerCase()}`}</b></li>`;
      })}</ul>`,
    )}</div><div class="c6">${carte('Rencontres marquantes', h`<div class="liste-matchs">${[...forts.slice(0, 2), ...forts.slice(-2)].map((m) => ligneMatch(s, m))}</div>`, { sous: 'Plus larges victoires et défaites' })}</div></div></section>
    <section id="joueurs"><h2 class="titre-groupe">Joueurs</h2><div class="trois-cartes">${carte('Joueur de la saison', star ? h`<div class="homme">${maillot(c.tenue, star.numero, { taille: 96 })}<div><b>${lienJoueur(star)}</b><p>${pluriel(ss.matchs, 'match', 'matchs')}, ${pluriel(ss.buts, 'but')}</p><strong class="fait">${faitDeLaSaison(ss)}</strong></div></div>` : vide('faStar', ABSENT), { sous: 'Le plus décisif' })}${meilleursListe(s, 'Buteurs', 'buts', { clubId: c.id, n: 5 })}${meilleursListe(s, 'Passeurs', 'passes', { clubId: c.id, n: 5 })}</div></section>
    <section id="equipe"><h2 class="titre-groupe">Jeu</h2><div class="grille"><div class="c4">${carte('Formation principale', formes[0] ? h`${miniTerrain(pointsFormation(formes[0][0]), { titre: formes[0][0], cls: 'moyen' })}` : vide('faChessBoard', ABSENT), { sous: formes[0]?.[0] })}</div><div class="c8">${carte(
      'Statistiques collectives',
      h`<div class="chiffres trois">${chiffre('Possession', st.possession, { suffixe: ' %' })}${chiffre('Tirs par match', st.tirs / st.mj, { dec: 1 })}${chiffre('Sans but encaissé', st.inviole)}</div>${barres(
        formes.map(([nom, v], i) => ({ nom, v, fort: !i, texte: pluriel(v, 'match', 'matchs') })),
        { titre: 'Formations' },
      )}`,
    )}${carte('Blessures en cours', s.medical.length ? h`<ul class="simple">${s.medical.map((m) => h`<li>${lienJoueur(s.joueur(m.joueurId))}<span>${m.type}</span><b>${gravite(m.gravite)[0]}</b></li>`)}</ul>` : h`<p class="doux">${s.suitLaSante ? 'Aucun blessé en fin de saison.' : 'Suivi médical non disponible.'}</p>`)}</div></div></section>
    <section id="club"><h2 class="titre-groupe">Club</h2><div class="grille"><div class="c6">${carte(
      'Finances',
      h`${fiche([
        [f?.mois ? 'Recettes' : 'Recettes prévues au budget', euros(som('totalR'))],
        [f?.mois ? 'Dépenses' : 'Dépenses prévues au budget', euros(som('totalD'))],
        ['Masse salariale', salaire(f?.salaires.utilise ?? null)],
        [f?.mois ? 'Trésorerie finale' : 'Trésorerie', euros(f?.tresorerie ?? null)],
        ['Marge transferts', f ? euros(f.transferts.initial - f.transferts.utilise) : null],
      ])}`,
    )}</div><div class="c6">${carte('Mouvements', tr.length ? h`<ul class="simple">${tr.map((t) => h`<li>${icone(t.vers === c.id ? 'faArrowRight' : 'faArrowLeft')}${lienJoueur(s.joueur(t.joueurId))}<small>${s.club(t.vers === c.id ? t.de : t.vers)?.nom ?? 'Non connu'}</small><b>${t.montant ? euros(t.montant) : t.type}</b></li>`)}</ul>` : vide('faRightLeft', 'Aucun mouvement.'))}</div></div></section>
    <section id="objectifs"><h2 class="titre-groupe">Objectifs</h2>${objectifs(s)}</section>
    <footer class="fin-bilan">${bouton('Saison suivante', { href: lien('saison-suivante'), genre: 'fort grand', icone: 'faForward' })}</footer>`,
    actions: {
      section: (x) =>
        document.getElementById(x.dataset.id).scrollIntoView({ behavior: mouvementReduit() ? 'auto' : 'smooth' }),
    },
  };
}

export function celebration(ctx) {
  const { s } = ctx,
    c = s.monClub,
    T = {
      titre: ['Champions !', 'faTrophy', c && `Félicitations à ${c.nom} et à tous ceux qui ont porté cette saison.`],
      montee: ['Montée validée', 'faArrowTrendUp', c && `${c.nom} évoluera à l’échelon supérieur la saison prochaine.`],
      relegation: [
        'Relégation',
        'faArrowTrendDown',
        c && `${c.nom} jouera à l’échelon inférieur. L’effectif et le staff préparent déjà la suite.`,
      ],
    }[ctx.id];
  if (!T || !c) return null;
  const fete = ctx.id !== 'relegation';
  return {
    titre: T[0],
    entete: h``,
    corps: h`<section class="celebration ${fete ? 'fete' : 'sobre'}">${fete && !mouvementReduit() ? h`<div class="confettis" aria-hidden="true">${Array.from({ length: 44 }, (_, i) => h`<i style="--x:${(i * 37) % 100}%;--d:${((i * 13) % 20) / 10}s;--r:${(i * 71) % 360}deg;--c:${['#ff4000', '#ff8a5c', '#111111', '#ffd2c2'][i % 4]}"></i>`)}</div>` : ''}${ctx.id === 'titre' ? trophee('coupe', 150) : ecusson(c, 130)}<h1 tabindex="-1">${T[0]}</h1><p>${T[2]}</p><footer>${bouton('Voir le bilan', { href: lien('bilan'), genre: 'fort' })}${bouton('Continuer', { href: lien('quartier') })}</footer></section>`,
  };
}

export function saisonSuivante(ctx) {
  const { s } = ctx,
    b = s.bilanSaison;
  if (!b)
    return {
      titre: 'Nouvelle saison',
      corps: vide(
        'faFlagCheckered',
        'La saison en cours n’est pas terminée.',
        bouton('Quartier général', { href: lien('quartier') }),
      ),
    };
  const fins = s.effectif().filter((j) => j.contrat?.fin === `${b.prochaine.slice(0, 4)}-06-30`);
  return {
    titre: 'Nouvelle saison',
    entete: h``,
    corps: h`<section class="nouvelle-saison">${trace()}<p class="ns-avant">${s.saison}</p><h1 tabindex="-1">${b.prochaine}</h1><ol class="ns-frise"><li class="fait"><b>${date(s.date)}</b><span>Fin de l’exercice</span></li><li><b>${date(`${b.prochaine.slice(0, 4)}-06-30`)}</b><span>${pluriel(fins.length, 'contrat')} à échéance</span></li><li><b>${date(`${b.prochaine.slice(0, 4)}-07-01`)}</b><span>Ouverture de la saison</span></li></ol><footer>${bouton('Revoir le bilan', { href: lien('bilan') })}${bouton('Commencer la saison', { action: 'commencer', genre: 'fort', icone: 'faPlay', raison: s.refus('saison') })}</footer></section>`,
    actions: {
      commencer: async () => {
        await ctx.agir('saison');
        ctx.avis(`Saison ${s.saison}`);
        ctx.remplacer('quartier');
      },
    },
  };
}
