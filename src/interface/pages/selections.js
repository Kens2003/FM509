/** Les sélections : classement mondial, compétitions, fiche d'une nation, et la sélection que dirige le manager. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { mouvementReduit } from '../noyau/preferences.js';
import { date, euros, nombre, ordinal, pluriel, signe } from '../noyau/format.js';
import { ecusson, trace, trophee } from '../composants/dessins.js';
import {
  bouton,
  carte,
  choix,
  etatJoueur,
  fiche,
  filtres,
  ligneMatch,
  lienCoach,
  lienJoueur,
  nomClub,
  onglets,
  ongletActif,
  panneau,
  puce,
  recherche,
  tableau,
  vide,
} from '../composants/elements.js';

const N = (s, code, o) => nomClub(s.club(code), o);
const evolution = (x) => {
  const d = x.depart - x.rang;
  return d ? h`<span class="${d > 0 ? 'ton-bon' : 'ton-mauvais'}">${signe(d)}</span>` : h`<span class="doux">=</span>`;
};
/** Une rencontre : lien vers le rapport quand il existe encore, simple ligne pour une archive. */
export const rencontre = (s, m) =>
  m.archive
    ? h`<span class="ligne-match joue"><time>${date(m.date, 'courte')}</time><span class="lm-club">${s.club(m.dom)?.nom ?? m.dom}${ecusson(s.club(m.dom), 22)}</span><strong>${m.score ? h`${m.score[0]}<i>–</i>${m.score[1]}${m.tab ? h`<small>t.a.b. ${m.tab.join('–')}</small>` : m.ap ? h`<small>a.p.</small>` : ''}` : '–'}</strong><span class="lm-club">${ecusson(s.club(m.ext), 22)}${s.club(m.ext)?.nom ?? m.ext}</span></span>`
    : ligneMatch(s, m);
const sansDonnees = {
  titre: 'Sélections',
  corps: vide('faEarthEurope', 'Les sélections ne sont pas disponibles dans cet espace.'),
};

/* ---------- Accueil des sélections ---------- */
const ONGLETS = [
  ['classement', 'Classement mondial'],
  ['competitions', 'Compétitions'],
  ['mondial', 'Mondial 2026'],
  ['histoire', 'Histoire'],
];
export function selections(ctx) {
  const { s } = ctx,
    I = s.international;
  if (!I) return sansDonnees;
  if (ctx.id) return s.estNation(ctx.id) ? nation(ctx) : edition(ctx);
  const o = ongletActif(ctx, ONGLETS),
    vues = {
      classement: () => classement(ctx),
      competitions: () => editions(ctx),
      mondial: () => mondial(ctx),
      histoire,
    };
  function histoire() {
    const l = I.archives(),
      f = I.journal();
    return h`<div class="grille"><div class="c5">${carte(
      'Palmarès de la carrière',
      l.length
        ? h`<ul class="simple">${l.map((a) => h`<li><span><a href="${lien('selections/' + a.id)}">${a.nom}</a></span>${N(s, a.vainqueur, { taille: 20 })}</li>`)}</ul>`
        : vide('faTrophy', 'Aucune compétition terminée pour l’instant.'),
      { ic: 'faTrophy' },
    )}</div><div class="c7">${carte(
      'Les faits',
      f.length
        ? h`<ul class="simple">${f.map((x) => h`<li><time>${date(x.date, 'courte')}</time><span>${x.texte}</span></li>`)}</ul>`
        : vide('faClockRotateLeft', 'Aucun grand fait pour l’instant.'),
      { ic: 'faClockRotateLeft' },
    )}</div></div>`;
  }
  return {
    titre: 'Sélections',
    actionsTete: s.selection ? bouton('Ma sélection', { href: lien('selection'), icone: 'faFlag', genre: 'fort' }) : '',
    corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`,
  };
}
function classement(ctx) {
  const { s, q } = ctx,
    I = s.international,
    t = (q.nom ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
    l = I.classement()
      .map((x) => ({ ...x, c: s.club(x.code) }))
      .filter(
        (x) =>
          (!q.zone || x.zone === q.zone) &&
          (!t || x.c.nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(t)),
      );
  return h`${filtres(
    recherche('nom', q.nom, 'Chercher une nation'),
    choix('zone', [['', 'Monde entier'], ...Object.entries(I.zones)], q.zone, 'Confédération'),
  )}${tableau(
    ctx,
    [
      { id: 'rang', nom: 'Rang', val: (x) => x.rang, rendu: (x) => x.rang },
      {
        id: 'nation',
        nom: 'Nation',
        cls: 'fige',
        val: (x) => x.c.nom,
        rendu: (x) => h`${nomClub(x.c)}${x.suspendue ? puce('Suspendue', 'mauvais') : ''}`,
      },
      { id: 'points', nom: 'Points', num: true, val: (x) => x.points, rendu: (x) => h`<b>${nombre(x.points)}</b>` },
      {
        id: 'evo',
        nom: 'Saison',
        titre: 'Places gagnées ou perdues cette saison',
        num: true,
        val: (x) => x.depart - x.rang,
        rendu: evolution,
      },
      {
        id: 'coach',
        nom: 'Sélectionneur',
        val: (x) => x.coach ?? '',
        rendu: (x) => (x.interim ? puce('Poste libre', 'accent') : x.coachId ? lienCoach(x.coachId, x.coach) : x.coach),
      },
    ],
    l,
    {
      defaut: 'rang:asc',
      legende: 'Classement mondial',
      limite: 50,
      attrsLigne: (x) => ({ class: x.code === s.equipeId ? 'nous' : null }),
    },
  )}`;
}
const TYPES = [
  ['', 'Toutes'],
  ['finales', 'Phases finales'],
  ['qualifs', 'Qualifications'],
];
function editions(ctx) {
  const { s, q } = ctx,
    I = s.international,
    l = I.editions().filter(
      (e) =>
        (!q.zone || e.zone === q.zone || (!e.zone && q.zone === 'FIFA')) &&
        (!q.genre || e.finale === (q.genre === 'finales')),
    );
  return h`${filtres(
    choix('zone', [['', 'Toutes'], ['FIFA', 'Monde'], ...Object.entries(I.zones)], q.zone, 'Confédération'),
    choix('genre', TYPES, q.genre, 'Genre'),
  )}${
    l.length
      ? h`<div class="grille-comp">${l.map(
          (e) =>
            h`<a class="carte comp" href="${lien('selections/' + e.id)}">${trophee('coupe', 56)}<div><b>${e.nom}</b><small>${e.vainqueur ? `Vainqueur : ${s.club(e.vainqueur).nom}` : e.etat}</small><small>${e.dates ? `${date(e.dates[0], 'courte')} – ${date(e.dates[1], 'courte')}` : e.qualifies ? `${pluriel(e.qualifies.length, 'qualifié')}` : ''}</small></div>${icone('faChevronRight')}</a>`,
        )}</div>`
      : vide('faTrophy', 'Aucune compétition dans ce périmètre.')
  }`;
}
function mondial(ctx) {
  const { s } = ctx,
    x = s.international.mondial2026(),
    tours = [...new Set(x.matchs.filter((m) => m.score).map((m) => m.tour))].reverse(),
    nom = (t) =>
      ({
        'Round of 32': 'Seizièmes de finale',
        'Round of 16': 'Huitièmes de finale',
        'Quarter-finals': 'Quarts de finale',
        'Semi-finals': 'Demi-finales',
        'Third place play-off': 'Troisième place',
        Final: 'Finale',
      })[t] ?? t.replace('Group ', 'Groupe ');
  return h`<div class="prix-mondial">${
    x.prix
      ? carte(
          'Les prix',
          fiche([
            ['Meilleur joueur', lienOuNom(s, x.prix.joueur)],
            ['Meilleur buteur', h`${lienOuNom(s, x.prix.buteur[0])}, ${pluriel(x.prix.buteur[1], 'but')}`],
            ['Meilleur gardien', lienOuNom(s, x.prix.gardien)],
            ['Meilleur jeune', lienOuNom(s, x.prix.jeune)],
          ]),
          { ic: 'faMedal' },
        )
      : ''
  }</div><div class="journees">${tours.map((t) => carte(nom(t), h`<div class="liste-matchs">${x.matchs.filter((m) => m.tour === t && m.score).map((m) => rencontre(s, m))}</div>`))}</div>`;
}
const lienOuNom = (s, id) => {
  const j = s.joueur(id);
  return j ? lienJoueur(j) : 'Inconnu';
};

/* ---------- Une compétition ---------- */
const tableGroupe = (ctx, g, { qualifies = [] } = {}) => {
  const { s } = ctx;
  return h`<div class="tableau-cadre"><table class="tableau mini"><caption class="invisible">${g.nom}</caption><thead><tr><th scope="col">Nation</th><th scope="col" class="num" title="Matchs joués">J</th><th scope="col" class="num">V</th><th scope="col" class="num">N</th><th scope="col" class="num">D</th><th scope="col" class="num" title="Différence de buts">Diff.</th><th scope="col" class="num">Pts</th></tr></thead><tbody>${g.lignes.map((x) => h`<tr class="${x.code === s.equipeId ? 'nous' : ''}"><td>${N(s, x.code, { taille: 20 })}${qualifies.includes(x.code) ? h`<span class="ton-bon" title="Qualifié">${icone('faCheck')}</span>` : ''}</td><td class="num">${x.mj}</td><td class="num">${x.v}</td><td class="num">${x.n}</td><td class="num">${x.d}</td><td class="num">${signe(x.bp - x.bc)}</td><td class="num"><b>${x.pts}</b></td></tr>`)}</tbody></table></div>`;
};
const tableauFinal = (ctx, tours) => {
  const { s } = ctx,
    camp = (m, id, i) =>
      h`<span class="${m.score ? (s.issue(m, id) === 'V' ? 'gagne' : 'perdu') : ''} ${id === s.equipeId ? 'nous' : ''}">${ecusson(s.club(id), 24)}<b>${s.club(id).nom}</b><em>${m.score ? m.score[i] : ''}${m.tab ? h`<small>(${m.tab[i]})</small>` : ''}</em></span>`;
  return h`<div class="tableau-cadre coupe-cadre" tabindex="0" role="region" aria-label="Tableau final"><div class="coupe">${tours.map(
    (t) =>
      h`<section><h3>${t.nom}<small>${date(t.matchs[0].date)}</small></h3><div>${t.matchs.map((m) => (m.archive ? h`<div class="affrontement">${camp(m, m.dom, 0)}${camp(m, m.ext, 1)}</div>` : h`<a class="affrontement ${[m.dom, m.ext].includes(s.equipeId) ? 'nous' : ''}" href="${lien((m.score ? 'rapport/' : 'rencontre/') + m.id)}">${camp(m, m.dom, 0)}${camp(m, m.ext, 1)}</a>`))}</div></section>`,
  )}</div></div>`;
};
const listeStats = (s, titre, l, cle, ic) =>
  carte(
    titre,
    l?.length
      ? h`<ol class="rang-liste">${l.map((x, i) => h`<li><i>${i + 1}</i><span class="qui">${ecusson(s.club(x.nation), 26)}<span>${s.joueur(x.id) ? lienJoueur(s.joueur(x.id), x.nom) : x.nom}<small>${s.club(x.nation).nom}</small></span></span><b>${nombre(x[cle])}</b></li>`)}</ol>`
      : vide('faChartSimple', 'Aucun match joué.'),
    { ic },
  );
function edition(ctx) {
  const { s, q } = ctx,
    e = s.international.edition(ctx.id);
  if (!e) return null;
  const O = [
      ...(e.groupes.length ? [['groupes', e.groupes.length > 1 ? 'Groupes' : 'Classement']] : []),
      ...(e.tours.length ? [['tableau', e.finale ? 'Tableau final' : 'Tours à élimination']] : []),
      ['matchs', 'Matchs'],
      ...(e.palmares ? [['joueurs', 'Joueurs']] : []),
      ...(e.qualifies ? [['qualifies', 'Qualifiés']] : []),
    ],
    o = ongletActif(ctx, O),
    jours = new Map();
  for (const m of e.matchs) jours.set(m.date, [...(jours.get(m.date) ?? []), m]);
  const dates = [...jours.keys()].sort(),
    vues = {
      groupes: () =>
        h`${e.finale && e.groupes.length > 1 ? h`<div class="rang fin">${bouton('Revoir le tirage', { action: 'tirage', icone: 'faShuffle', genre: 'petit' })}</div>` : ''}<div class="groupes-nations" data-tirage>${e.groupes.map((g) => carte(g.nom, tableGroupe(ctx, g, { qualifies: e.qualifies ?? [] })))}</div>`,
      tableau: () => tableauFinal(ctx, e.tours),
      matchs: () => {
        const max = Number(q.max) || 10,
          ordre =
            e.etat === 'Terminée'
              ? [...dates].reverse()
              : [...dates.filter((d) => d >= s.date), ...dates.filter((d) => d < s.date).reverse()];
        return ordre.length
          ? h`<div class="journees">${ordre.slice(0, max).map((d) => carte(date(d, 'longue'), h`<div class="liste-matchs">${jours.get(d).map((m) => rencontre(s, m))}</div>`, { sous: [...new Set(jours.get(d).map((m) => m.tour))].slice(0, 2).join(', ') }))}</div>${ordre.length > max ? h`<div class="suite">${bouton('Afficher plus', { action: 'plus', id: max + 10 })}</div>` : ''}`
          : vide('faCalendarDays', 'Aucune rencontre fixée.');
      },
      joueurs: () =>
        h`${
          e.prix?.joueur
            ? carte(
                'Les prix',
                fiche([
                  ['Meilleur joueur', e.prix.joueur && `${e.prix.joueur.nom} (${s.club(e.prix.joueur.nation).nom})`],
                  [
                    'Meilleur gardien',
                    e.prix.gardien && `${e.prix.gardien.nom} (${s.club(e.prix.gardien.nation).nom})`,
                  ],
                  ['Meilleur jeune', e.prix.jeune && `${e.prix.jeune.nom} (${s.club(e.prix.jeune.nation).nom})`],
                ]),
                { ic: 'faMedal' },
              )
            : ''
        }<div class="trois-cartes">${listeStats(s, 'Buteurs', e.palmares.buteurs, 'buts', 'faFutbol')}${listeStats(s, 'Passeurs', e.palmares.passeurs, 'passes', 'faShareNodes')}</div>`,
      qualifies: () =>
        h`<div class="grille-clubs">${[...e.qualifies].map((c) => h`<a class="choix-carte club ${c === s.equipeId ? 'nous' : ''}" href="${lien('selections/' + c)}">${ecusson(s.club(c), 48)}<span><b>${s.club(c).nom}</b></span></a>`)}</div>`,
    };
  return {
    titre: e.nom,
    fil: [
      ['Sélections', 'selections'],
      ['Compétitions', 'selections?onglet=competitions'],
    ],
    entete: h`<header class="bandeau-club">${trace()}${trophee('coupe', 80)}<div><h1 tabindex="-1">${e.nom}</h1><p>${e.etat}${e.dates ? ` · ${date(e.dates[0], 'courte')} – ${date(e.dates[1], 'courte')}` : ''}${e.hotes.length ? h` · Chez : ${e.hotes.map((c) => s.club(c).nom).join(', ')}` : ''}</p><p>${e.vainqueur ? puce(`Vainqueur : ${s.club(e.vainqueur).nom}`, 'accent', 'faTrophy') : ''} ${e.regle ? puce(e.regle) : ''} ${e.hoteFictif ? puce('Pays hôte fictif') : ''}</p></div></header>`,
    corps: h`${onglets(O, o)}${panneau(vues[o](), o)}`,
    actions: { tirage: () => revoirTirage(ctx, e) },
  };
}
/** Le tirage se rejoue à l'écran, équipe par équipe. Il est déjà enregistré : passer l'animation n'y change rien. */
async function revoirTirage(ctx, e) {
  const { s } = ctx,
    membres = e.groupes.map((g) => [...g.lignes].map((x) => x.code).sort((a, b) => rangDe(s, a) - rangDe(s, b))),
    total = membres.reduce((t, l) => t + l.length, 0);
  let k = mouvementReduit() ? total : 0,
    minuterie;
  const place = (i, j) =>
      membres.slice(0, i).reduce((t, l) => t + (l.length > j ? 1 : 0), 0) +
      membres.reduce((t, l) => t + Math.min(l.length, j), 0),
    corps = () =>
      h`<div class="groupes-nations tirage">${e.groupes.map((g, i) => h`<section><h3>${g.nom}</h3><ol>${membres[i].map((c, j) => h`<li class="${place(i, j) < k ? 'tire' : ''}">${place(i, j) < k ? h`${ecusson(s.club(c), 22)}<span>${s.club(c).nom}</span>` : h`<span class="doux">–</span>`}</li>`)}</ol></section>`)}</div>`;
  await ctx.fenetre({
    ...{ titre: `Tirage au sort : ${e.nom}`, large: true },
    corps: h`<div data-boules>${corps()}</div>`,
    boutons: [
      { id: 'passer', nom: 'Passer l’animation' },
      { id: 'fermer', nom: 'Fermer', genre: 'fort' },
    ],
    surAction: (id) => {
      if (id !== 'passer') return undefined;
      k = total;
      document.querySelector('[data-boules]').innerHTML = corps();
      return false;
    },
    monter: (el) => {
      minuterie = setInterval(
        () => {
          if (k >= total) return clearInterval(minuterie);
          k++;
          el.querySelector('[data-boules]').innerHTML = corps();
        },
        Math.max(90, Math.min(420, 14000 / Math.max(1, total))),
      );
    },
  });
  clearInterval(minuterie);
}
const rangDe = (s, c) => s.international.classement().find((x) => x.code === c)?.rang ?? 999;

/* ---------- Une nation ---------- */
function nation(ctx) {
  const { s } = ctx,
    I = s.international,
    n = I.fiche(ctx.id),
    O = [
      ['groupe', 'Groupe'],
      ['matchs', 'Matchs'],
      ['records', 'Records'],
      ['histoire', 'Histoire'],
    ],
    o = ongletActif(ctx, O);
  const vues = {
    groupe: () => {
      const g = I.groupe(n.id);
      return h`<p class="doux">${g.reuni ? `${g.objet}, jusqu’au ${date(g.jusque)}` : 'Groupe probable aujourd’hui'}</p>${tableGroupeJoueurs(ctx, g.joueurs)}`;
    },
    matchs: () => {
      const l = s.matchsDe(n.id),
        avenir = l.filter((m) => !m.score),
        joues = l.filter((m) => m.score).reverse();
      return h`<div class="grille"><div class="c6">${carte('À venir', avenir.length ? h`<div class="liste-matchs">${avenir.slice(0, 12).map((m) => rencontre(s, m))}</div>` : vide('faCalendarDays', 'Aucune rencontre fixée.'), { ic: 'faCalendarDays' })}</div><div class="c6">${carte('Résultats', joues.length ? h`<div class="liste-matchs">${joues.slice(0, 20).map((m) => rencontre(s, m))}</div>` : vide('faFutbol', 'Aucun match joué cette saison.'), { ic: 'faClockRotateLeft' })}</div></div>`;
    },
    records: () => {
      const liste = (titre, l, cle, ic) =>
        carte(
          titre,
          h`<ol class="rang-liste">${l.map((x, i) => h`<li><i>${i + 1}</i>${x.j ? lienJoueur(x.j, x.nom) : x.nom}<b>${nombre(x[cle])}</b></li>`)}</ol>`,
          { ic },
        );
      return h`<div class="trois-cartes">${liste('Sélections', n.capes, 'selections', 'faShirt')}${liste('Buteurs', n.buteurs, 'buts', 'faFutbol')}</div>`;
    },
    histoire: () =>
      h`<div class="grille"><div class="c6">${carte(
        'Titres et parcours',
        n.titres.length || n.parcours.length
          ? h`<ul class="simple">${n.titres.map((t) => h`<li>${icone('faTrophy')}<span>${t.nom}</span></li>`)}${n.parcours.map(([comp, fait]) => h`<li><span>${comp}</span><b>${fait}</b></li>`)}</ul>`
          : vide('faTrophy', 'Aucune phase finale jouée pour l’instant.'),
        { ic: 'faTrophy' },
      )}${carte('Anciens sélectionneurs', n.bancs.length ? h`<ul class="simple">${n.bancs.map((b) => h`<li><time>${date(b.fin, 'courte')}</time><span>${b.nom}</span><small>${b.motif}</small></li>`)}</ul>` : vide('faUserTie', 'Aucun changement pour l’instant.'), { ic: 'faUserTie' })}</div><div class="c6">${carte('Les faits', n.faits.length ? h`<ul class="simple">${n.faits.map((f) => h`<li><time>${date(f.date, 'courte')}</time><span>${f.texte}</span></li>`)}</ul>` : vide('faClockRotateLeft', 'Aucun grand fait pour l’instant.'), { ic: 'faClockRotateLeft' })}</div></div>`,
  };
  return {
    titre: n.nom,
    fil: [['Sélections', 'selections']],
    entete: h`<header class="bandeau-club" style="--club:${n.tenue.principale}">${trace()}${ecusson(n, 84)}<div><h1 tabindex="-1">${n.nom}</h1><p>${I.zones[n.zone]}${n.suspendue ? h` · ${puce('Suspendue', 'mauvais')}` : ''}</p><p>${n.interim ? puce('Poste de sélectionneur libre', 'accent') : h`Sélectionneur : <b>${n.coachId ? lienCoach(n.coachId, n.coach) : n.coach}</b>, ${n.formation}`}</p></div><dl><div><dt>Rang</dt><dd>${n.rang}<sup>${n.rang === 1 ? 'er' : 'e'}</sup></dd></div><div><dt>Points</dt><dd>${nombre(n.points)}</dd></div><div><dt title="Victoires, nuls, défaites">Bilan du mandat</dt><dd class="petit">${n.bilan.join(' – ')}</dd></div></dl></header>`,
    corps: h`${n.rivaux.length ? h`<p class="rang rivaux"><span class="doux">Rivaux</span>${n.rivaux.map((c) => N(s, c, { taille: 18 }))}</p>` : ''}${onglets(O, o)}${panneau(vues[o](), o)}`,
  };
}
const LIGNES = { G: 0, DD: 1, DC: 1, DG: 1, MDC: 2, MC: 2, MD: 2, MG: 2, MOC: 2, AD: 3, AG: 3, BU: 3 };
const tableGroupeJoueurs = (ctx, l, { extra = [] } = {}) =>
  tableau(
    ctx,
    [
      { id: 'num', nom: 'N°', val: (x) => x.j.numero ?? 99, rendu: (x) => x.j.numero ?? '–' },
      {
        id: 'joueur',
        nom: 'Joueur',
        cls: 'fige',
        val: (x) => x.j.nom,
        rendu: (x) =>
          h`<span class="qui"><span>${lienJoueur(x.j)}<small>${ctx.s.club(x.j.clubId)?.court ?? x.j.clubNom ?? 'Autre championnat'}</small></span></span>`,
      },
      { id: 'poste', nom: 'Poste', val: (x) => LIGNES[x.j.poste] ?? 9, rendu: (x) => x.j.poste },
      { id: 'age', nom: 'Âge', num: true, val: (x) => x.j.age, rendu: (x) => x.j.age },
      { id: 'moy', nom: 'MOY', num: true, val: (x) => x.j.moy, rendu: (x) => h`<b>${x.j.moy}</b>` },
      { id: 'sel', nom: 'Sél.', titre: 'Sélections', num: true, val: (x) => x.selections, rendu: (x) => x.selections },
      { id: 'buts', nom: 'Buts', num: true, val: (x) => x.buts, rendu: (x) => x.buts },
      ...extra,
    ],
    l,
    { defaut: 'poste:asc', legende: 'Groupe', limite: 90 },
  );

/* ---------- Ma sélection ---------- */
const MIENS = [
  ['apercu', 'Aperçu'],
  ['liste', 'Liste'],
  ['amicaux', 'Amicaux'],
];
/** Liste en préparation : gardée le temps de la visite, enregistrée seulement au clic. */
let brouillon = { cle: null, ids: new Set() };
export function selection(ctx) {
  const { s, q } = ctx,
    p = s.selection;
  if (!p)
    return {
      titre: 'Ma sélection',
      corps: vide(
        'faFlag',
        'Vous ne dirigez aucune sélection.',
        bouton('Voir les postes libres', { href: lien('emplois?onglet=selections'), genre: 'fort' }),
      ),
    };
  const I = s.international,
    o = ongletActif(ctx, MIENS),
    r = p.rassemblement,
    cle = `${p.nation.id}|${r?.debut ?? ''}`;
  if (brouillon.cle !== cle) brouillon = { cle, ids: new Set(p.liste ?? []) };
  const { ids } = brouillon;
  const vues = {
    apercu: () => {
      const g = I.groupe(p.nation.id),
        suite = s.prochains(p.nation.id, 5),
        res = s.resultats(p.nation.id, 6).reverse();
      return h`<div class="grille"><div class="c7">${r ? carte('Prochain rassemblement', h`<p><b>${r.objet}</b>, à partir du ${date(r.debut)}</p><p>${p.liste ? puce('Liste envoyée', 'bon', 'faCheck') : puce(`Liste à donner avant le ${date(r.limite)}`, 'moyen', 'faClipboardList')}</p><div class="rang">${bouton(p.liste ? 'Modifier la liste' : 'Faire la liste', { href: lien('selection?onglet=liste'), genre: 'fort', icone: 'faClipboardList' })}${bouton('Tactique', { href: lien('tactique'), icone: 'faChessBoard' })}</div>`, { ic: 'faFlag' }) : ''}${carte(
        'À venir',
        suite.length
          ? h`<div class="liste-matchs">${suite.map((m) => rencontre(s, m))}</div>`
          : vide('faCalendarDays', 'Aucune rencontre fixée.'),
        { ic: 'faCalendarDays' },
      )}${carte('Résultats', res.length ? h`<div class="liste-matchs">${res.map((m) => rencontre(s, m))}</div>` : vide('faFutbol', 'Aucun match joué.'), { ic: 'faClockRotateLeft' })}</div><div class="c5">${carte(
        'Votre contrat',
        fiche([
          ['Confiance de la fédération', p.confiance],
          ['Classement mondial', ordinal(p.rang, 'er')],
          ['Bilan', `${p.bilan[0]} V, ${p.bilan[1]} N, ${p.bilan[2]} D`],
          ['Fin du contrat', date(p.fin)],
          ['Salaire annuel', euros(p.salaire)],
        ]),
        { ic: 'faFileSignature' },
      )}${p.parcours.length ? carte('Parcours', h`<ul class="simple">${p.parcours.map(([comp, fait, but]) => h`<li><span>${comp}</span><b>${fait}</b><small>objectif : ${but}</small></li>`)}</ul>`, { ic: 'faTrophy' }) : ''}${
        g.reuni
          ? carte(
              'Groupe réuni',
              h`<ul class="simple">${g.joueurs.map((x) => h`<li><span>${x.j.numero}. ${lienJoueur(x.j)}</span>${etatJoueur(s, x.j)}${x.j.blessure ? bouton('Remplacer', { action: 'remplacer', id: x.j.id, genre: 'petit', raison: s.refus('remplacerAppele', { id: x.j.id }) }) : ''}</li>`)}</ul>`,
              { ic: 'faShirt' },
            )
          : ''
      }<div class="rang fin">${bouton('Quitter la sélection', { action: 'quitter', genre: 'danger-doux', raison: p.demission })}</div></div></div>`;
    },
    liste: () => {
      if (!r) return vide('faClipboardList', 'Aucun rassemblement n’est prévu.');
      const tous = I.vivier(),
        vus = new Set(tous.map((x) => x.j.id)),
        perdus = [...ids].filter((id) => !vus.has(id)),
        l = tous.filter(
          (x) => (!q.ligne || String(LIGNES[x.j.poste] ?? 2) === q.ligne) && (!q.seuls || ids.has(x.j.id)),
        ),
        gardiens = tous.filter((x) => ids.has(x.j.id) && x.j.poste === 'G').length,
        refus = s.refus('listeSelection', { ids: [...ids] });
      for (const id of perdus) ids.delete(id);
      return h`<div class="liste-barre"><p><b>${ids.size}</b> joueurs, dont ${pluriel(gardiens, 'gardien')}. ${r.objet}, à donner avant le ${date(r.limite)}.</p><div class="rang">${bouton('Proposition de l’adjoint', { action: 'proposer', icone: 'faWandMagicSparkles' })}${bouton('Vider', { action: 'vider', genre: 'discret' })}${bouton('Envoyer la liste', { action: 'envoyer', genre: 'fort', icone: 'faPaperPlane', raison: refus })}</div></div>${filtres(
        choix(
          'ligne',
          [
            ['', 'Tous'],
            ['0', 'Gardiens'],
            ['1', 'Défenseurs'],
            ['2', 'Milieux'],
            ['3', 'Attaquants'],
          ],
          q.ligne,
          'Ligne',
        ),
        choix(
          'seuls',
          [
            ['', 'Tout le vivier'],
            ['1', 'Retenus'],
          ],
          q.seuls,
          'Afficher',
        ),
      )}${tableGroupeJoueurs(
        ctx,
        l.map((x) => ({ ...x })),
        {
          extra: [
            {
              id: 'choisi',
              nom: 'Retenu',
              val: (x) => (ids.has(x.j.id) ? 1 : 0),
              rendu: (x) =>
                x.refus && !ids.has(x.j.id)
                  ? h`<small class="doux">${x.refus}</small>`
                  : h`<label class="case"><input type="checkbox" data-a-change="retenir" value="${x.j.id}"${ids.has(x.j.id) ? h` checked` : ''} /><span class="invisible">Retenir ${x.j.nom}</span></label>${x.refus ? h`<small class="ton-mauvais">${x.refus}</small>` : ''}`,
            },
          ],
        },
      )}`;
    },
    amicaux: () => {
      const c = I.creneaux(),
        l = I.classement().filter((x) => x.code !== p.nation.id && !x.suspendue);
      return c.length
        ? carte(
            'Dates libres',
            h`<ul class="simple">${c.map((x) => h`<li><time>${date(x.date)}</time>${x.demande ? h`<span>${N(s, x.demande.contre, { taille: 20 })}</span>${x.demande.etat === 'accepte' ? puce('Accepté', 'bon') : puce('Refusé', 'mauvais')}` : ''}${x.demande?.etat === 'accepte' ? '' : h`<label class="champ champ-court"><span class="invisible">Adversaire</span><select id="adv-${x.id}"><option value="">Adversaire</option>${l.map((y) => h`<option value="${y.code}">${y.rang}. ${s.club(y.code).nom}</option>`)}</select></label>${bouton('Proposer', { action: 'amical', id: x.id, genre: 'petit', icone: 'faPaperPlane' })}`}</li>`)}</ul>`,
            { ic: 'faHandshake' },
          )
        : vide('faHandshake', 'Aucune date FIFA libre pour l’instant.');
    },
  };
  const essayer = async (f) => {
    try {
      await f();
    } catch (e) {
      ctx.avis(e.message, 'mauvais');
    }
    ctx.redessiner();
  };
  return {
    titre: 'Ma sélection',
    entete: h`<header class="bandeau-club" style="--club:${p.nation.tenue.principale}">${trace()}${ecusson(p.nation, 84)}<div><h1 tabindex="-1">${p.nation.nom}</h1><p>${s.manager.nom}, sélectionneur depuis le ${date(p.depuis)}</p></div><dl><div><dt>Rang mondial</dt><dd>${p.rang}<sup>${p.rang === 1 ? 'er' : 'e'}</sup></dd></div></dl></header>`,
    corps: h`${onglets(MIENS, o)}${panneau(vues[o](), o)}`,
    actions: {
      retenir: (b) => {
        if (b.checked) ids.add(b.value);
        else ids.delete(b.value);
        ctx.redessiner();
      },
      vider: () => {
        ids.clear();
        ctx.redessiner();
      },
      proposer: () => {
        brouillon.ids = new Set(I.proposition().liste.map((x) => x.id));
        ctx.redessiner();
      },
      envoyer: () =>
        essayer(async () => {
          await ctx.agir('listeSelection', { ids: [...ids] });
          ctx.avis('Liste envoyée');
        }),
      remplacer: (b) =>
        essayer(async () => {
          const x = await ctx.agir('remplacerAppele', { id: b.dataset.id });
          ctx.avis(`${s.joueur(x.id)?.nom ?? 'Un remplaçant'} rejoint le groupe`);
        }),
      amical: (b) =>
        essayer(async () => {
          const contre = document.getElementById(`adv-${b.dataset.id}`)?.value,
            oui = await ctx.agir('amical', { creneau: b.dataset.id, contre });
          ctx.avis(oui ? `${s.club(contre).nom} accepte` : `${s.club(contre).nom} refuse`, oui ? undefined : 'mauvais');
        }),
      quitter: async () => {
        if (
          await ctx.confirmer({
            titre: 'Quitter la sélection',
            texte: 'Votre contrat prendra fin aujourd’hui.',
            oui: 'Quitter',
            danger: true,
          })
        )
          await essayer(async () => {
            await ctx.agir('quitterSelection');
            ctx.aller('quartier');
          });
      },
    },
  };
}
