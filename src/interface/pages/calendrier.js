/** Calendrier : grille du mois et liste, fiche d'une rencontre, journées. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, ajouterJours, jourSemaine, lundiDe, majuscule, MOIS, JOURS, ordinal } from '../noyau/format.js';
import { ecusson } from '../composants/dessins.js';
import {
  bouton,
  carte,
  vide,
  onglets,
  ongletActif,
  panneau,
  choix,
  filtres,
  ligneMatch,
  lettre,
  STATUTS,
  ligneJoueur,
  nomClub,
  scoreDe,
  fiche,
  boutonIcone,
  forme,
} from '../composants/elements.js';
import { faitDeLaSaison } from '../composants/actions.js';
import { affiche } from './quartier.js';

const VUES = [
  ['saison', 'Saison'],
  ['mois', 'Mois'],
];
const TYPES = [
  ['', 'Tout'],
  ['match', 'Rencontres'],
  ['blessure', 'Retours de blessure'],
  ['transfert', 'Transferts'],
  ['club', 'Vie du club'],
];
const lienEvenement = (e) =>
  e.joueurId ? lien('joueur/' + e.joueurId + '?onglet=sante') : e.lien ? lien(e.lien) : null;
const evt = (e) => {
  const c = h`${icone(e.ic || 'faCircleInfo')}<span>${e.titre}</span>`,
    l = lienEvenement(e);
  return l ? h`<a class="evt ${e.type}" href="${l}">${c}</a>` : h`<span class="evt ${e.type}">${c}</span>`;
};

const LIEUX = [
  ['', 'Partout'],
  ['dom', 'Domicile'],
  ['ext', 'Extérieur'],
];
const ETATS = [
  ['', 'Tous'],
  ['joue', 'Joués'],
  ['venir', 'À venir'],
];
export function calendrier(ctx) {
  const { s, q } = ctx,
    vue = ongletActif(ctx, VUES, 'vue'),
    club = q.club || s.equipeId,
    /* sans mois choisi, celui de la prochaine rencontre */
    mois = /^\d{4}-\d{2}$/.test(q.mois) ? q.mois : ((club && s.prochains(club, 1)[0]?.date) || s.date).slice(0, 7),
    comps = !club
      ? []
      : s.estNation(club)
        ? [...new Set(s.matchsDe(club).map((m) => m.comp))].map((id) => s.competition(id))
        : s.competitionsDe(club);
  const matchs =
      !club || (q.type && q.type !== 'match')
        ? []
        : s
            .matchsDe(club)
            .filter(
              (m) =>
                (!q.comp || m.comp === q.comp) &&
                (!q.lieu || (m.dom === club) === (q.lieu === 'dom')) &&
                (!q.etat || Boolean(m.score) === (q.etat === 'joue')),
            ),
    evts =
      q.type === 'match' || club !== s.equipeId || q.comp || q.lieu || q.etat
        ? []
        : s.evenements.filter((e) => !q.type || e.type === q.type);
  const decaler = (n) => {
    const [a, m] = mois.split('-').map(Number),
      t = a * 12 + m - 1 + n;
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
  };
  const nomMois = `${majuscule(MOIS[+mois.slice(5) - 1])} ${mois.slice(0, 4)}`,
    joues = matchs.filter((m) => m.score).length;
  const barre = h`<div class="barre-cal">${onglets(VUES, vue, 'vue', 'Vue du calendrier')}${
    vue === 'mois'
      ? h`<div class="nav-mois">${boutonIcone('faChevronLeft', 'Mois précédent', { action: 'mois', id: decaler(-1) })}<h2 aria-live="polite">${nomMois}</h2>${boutonIcone('faChevronRight', 'Mois suivant', { action: 'mois', id: decaler(1) })}${bouton('Aujourd’hui', { action: 'mois', id: s.date.slice(0, 7), genre: 'discret' })}</div>`
      : h`<p class="doux">Saison ${s.saison} : ${joues} joués, ${matchs.length - joues} à venir</p>${bouton('Prochain match', { action: 'prochain', genre: 'discret', icone: 'faCalendarDay' })}`
  }${filtres(
    choix('comp', [['', 'Toutes'], ...comps.map((c) => [c.id, c.nom])], q.comp, 'Compétition'),
    choix('lieu', LIEUX, q.lieu, 'Lieu'),
    choix('etat', ETATS, q.etat, 'Matchs'),
    choix('type', TYPES, q.type, 'Événement'),
    s.clubs.length > 0 &&
      choix(
        'club',
        [
          ...(s.equipeId ? [[s.equipeId, s.selection ? 'Ma sélection' : 'Mon club']] : [['', 'Choisir']]),
          ...s.clubs
            .filter((c) => c.id !== s.equipeId && (!s.monClub || c.comp === s.monClub?.comp))
            .map((c) => [c.id, c.nom]),
        ],
        club,
        'Équipe',
      ),
  )}</div>`;
  const contenu = vue === 'mois' ? grille(s, mois, matchs, evts, club) : saison(s, matchs, evts, club);
  /* la saison s'ouvre sur la prochaine date, sans animation au premier affichage */
  const viser = (el, doux) =>
    el
      .querySelector('.saison-liste .prochain')
      ?.scrollIntoView({ block: 'center', behavior: doux ? 'smooth' : 'auto' });
  return {
    titre: 'Calendrier',
    corps: h`${barre}${panneau(contenu, vue, 'vue')}${semaineEnBref(s)}`,
    actions: {
      mois: (b, c) => c.maj({ mois: b.dataset.id }),
      prochain: () => viser(document, true),
    },
    monter: (el) => {
      const cle = `${ctx.q.vue ?? ''}|${club}|${s.date}`;
      if (vue !== 'mois' && vuePour !== cle) requestAnimationFrame(() => viser(el));
      vuePour = cle;
    },
  };
}
/** Dernière liste déjà placée : un filtre ou un tri ne ramène pas de force au prochain match. */
let vuePour = null;
/** Toute la saison d'un seul tenant, mois après mois, une ligne par date. */
function saison(s, matchs, evts, club) {
  const l = [...matchs.map((m) => ({ date: m.date, m })), ...evts.map((e) => ({ date: e.date, e }))].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : a.m ? -1 : 1,
  );
  if (!l.length) return vide('faCalendarDays', 'Aucune date avec ces filtres.', null, 'Changez de filtre ou d’équipe.');
  const suivant = l.find((x) => x.m && !x.m.score && x.date >= s.date) ?? l.find((x) => x.date >= s.date),
    mois = new Map();
  for (const x of l) {
    const k = x.date.slice(0, 7);
    if (!mois.has(k)) mois.set(k, []);
    mois.get(k).push(x);
  }
  const autre = (m) => s.club(m.dom === club ? m.ext : m.dom);
  return h`<div class="saison-liste">${[...mois].map(
    ([k, xs]) =>
      h`<section><h3>${majuscule(MOIS[+k.slice(5) - 1])} ${k.slice(0, 4)}</h3><ol>${xs.map((x) => {
        const { date: d, m, e } = x,
          c = m && s.competition(m.comp),
          jour = h`<time datetime="${d}">${JOURS[jourSemaine(d)].slice(0, 3)}. <b>${+d.slice(8)}</b></time>`,
          cls = `${d === s.date ? 'auj' : ''} ${x === suivant ? 'prochain' : ''}`;
        if (!m) return h`<li class="ligne-evt ${cls}">${jour}${evt(e)}</li>`;
        const chez = m.dom === club,
          adv = autre(m);
        return h`<li class="${cls}">${jour}<a class="sl-comp" href="${lien('competition/' + c.id)}" title="${c.nom}"><i class="type-${c.type}"></i>${c.court ?? c.nom}</a><span class="sl-tour">${m.tour || `J${m.journee}`}</span><span class="sl-lieu" title="${m.neutre ? 'Terrain neutre' : chez ? 'Domicile' : 'Extérieur'}">${icone(m.neutre ? 'faLocationDot' : chez ? 'faHouse' : 'faPlane')}</span><a class="sl-adv" href="${lien('club/' + adv.id)}">${ecusson(adv, 24)}<b>${adv.nom}</b></a><a class="sl-res" href="${lien((m.score ? 'rapport/' : 'rencontre/') + m.id)}">${m.score ? h`${lettre(s.issue(m, club))}<b>${scoreDe(m)}</b>` : h`<span>${m.dateInitiale ? h`<s>${date(m.dateInitiale, 'courte')}</s> ` : ''}${STATUTS[m.statut]?.[0] ?? m.heure ?? 'À fixer'}</span>`}${icone('faChevronRight')}</a></li>`;
      })}</ol></section>`,
  )}</div>`;
}
function grille(s, mois, matchs, evts, club) {
  const debut = lundiDe(mois + '-01'),
    n =
      Math.ceil(
        (jourSemaine(mois + '-01') + new Date(Date.UTC(+mois.slice(0, 4), +mois.slice(5), 0)).getUTCDate()) / 7,
      ) * 7;
  const jours = Array.from({ length: n }, (_, i) => ajouterJours(debut, i));
  return h`<div class="cal" role="table" aria-label="Mois"><div class="cal-tete" role="row">${JOURS.map((j) => h`<span role="columnheader"><abbr title="${j}">${j.slice(0, 3)}</abbr></span>`)}</div><div class="cal-corps">${jours.map(
    (d) => {
      const m = matchs.filter((x) => x.date === d),
        ini = matchs.filter((x) => x.dateInitiale === d),
        e = evts.filter((x) => x.date === d),
        hors = d.slice(0, 7) !== mois;
      return h`<div role="cell" class="jour ${hors ? 'hors' : ''} ${d === s.date ? 'auj' : ''} ${m.length ? 'a-match' : ''}"><time datetime="${d}">${+d.slice(8)}</time>${m.map(
        (x) => {
          const chez = x.dom === club,
            adv = s.club(chez ? x.ext : x.dom);
          return h`<a class="cal-match ${chez ? 'dom' : 'ext'}" href="${lien((x.score ? 'rapport/' : 'rencontre/') + x.id)}" aria-label="${adv.nom}, ${chez ? 'domicile' : 'extérieur'}, ${x.score ? x.score.join(' à ') : x.heure || 'horaire à fixer'}">${ecusson(adv, 30)}<span class="cm-nom">${adv.court}</span><span class="cm-info">${x.score ? h`${lettre(s.issue(x, club))}<b>${x.score.join('–')}</b>` : h`${icone(chez ? 'faHouse' : 'faPlane')}${x.heure || 'À fixer'}`}</span>${STATUTS[x.statut] && h`<small>${STATUTS[x.statut][0]}</small>`}</a>`;
        },
      )}${ini.map((x) => h`<a class="evt barre" href="${lien('rencontre/' + x.id)}"><s>${s.club(x.dom === club ? x.ext : x.dom).court}</s></a>`)}${e.map(evt)}</div>`;
    },
  )}</div></div><ul class="legende-cal"><li>${icone('faHouse')} Domicile</li><li>${icone('faPlane')} Extérieur</li><li>${lettre('V')} Victoire</li><li>${lettre('N')} Nul</li><li>${lettre('D')} Défaite</li></ul>`;
}
const semaineEnBref = (s) =>
  s.semaine &&
  carte(
    'Cette semaine',
    h`<ol class="semaine-bref">${s.semaine.map((j) => h`<li class="${j.date === s.date ? 'auj' : ''}"><b>${JOURS[jourSemaine(j.date)].slice(0, 3)}. ${+j.date.slice(8)}</b>${icone(j.ic)}<span>${j.type}</span></li>`)}</ol>`,
    { ic: 'faCalendarWeek' },
  );

/* ---------- Fiche d'une rencontre à venir ---------- */
export function rencontre(ctx) {
  const { s } = ctx,
    m = s.match(ctx.id);
  if (!m) return null;
  if (m.score) return (ctx.remplacer(`rapport/${m.id}`), { titre: 'Rapport', corps: '' });
  const nous = m.dom === s.equipeId || m.ext === s.equipeId,
    adv = nous ? (m.dom === s.equipeId ? m.ext : m.dom) : m.ext,
    jouable = nous && m.date === s.date && !['annule', 'reporte', 'aconfirmer'].includes(m.statut);
  const suivre = (id) => s.meilleurs('decisif', { clubId: id, n: 3 });
  return {
    titre: `${s.club(m.dom).court} – ${s.club(m.ext).court}`,
    fil: [['Calendrier', 'calendrier']],
    corps: h`${affiche(s, m, {
      actions: h`${nous && !jouable ? bouton('Préparer', { href: lien(`match/${m.id}`), icone: 'faChessBoard', genre: 'fort', raison: m.statut === 'annule' ? 'Ce match est annulé.' : null }) : ''}${bouton(nous ? 'Voir l’adversaire' : m.comp && s.estNation(m.dom) ? 'Voir la sélection' : 'Voir le club', { href: lien('club/' + adv), icone: 'faShieldHalved' })}${jouable ? bouton('Jouer', { href: lien(`match/${m.id}`), genre: 'fort', icone: 'faFutbol' }) : ''}`,
    })}
    <div class="grille"><div class="c4">${carte(
      'Informations pratiques',
      fiche([
        ['Compétition', h`<a href="${lien('competition/' + m.comp)}">${s.competition(m.comp).nom}</a>`],
        [
          'Tour',
          h`<a href="${lien(`journee/${m.comp}/${m.journee}`)}">${m.tour || `${ordinal(m.journee, 're')} journée`}</a>`,
        ],
        [
          'Date',
          h`${m.dateInitiale && h`<s class="doux">${date(m.dateInitiale)}</s> `}${m.statut === 'aconfirmer' ? 'À confirmer' : date(m.date, 'longue')}`,
        ],
        ['Heure', m.heure || 'À fixer'],
        [
          'Lieu',
          m.neutre
            ? 'Terrain neutre'
            : s.club(m.dom).stade
              ? `${s.club(m.dom).stade.nom}, ${s.club(m.dom).ville}`
              : null,
        ],
      ]),
      { ic: 'faCircleInfo' },
    )}</div>
    <div class="c4">${carte(
      'Forme',
      h`<div class="formes">${[m.dom, m.ext].map(
        (id) =>
          h`<div>${nomClub(s.club(id))}${forme(s.forme(id))}<div class="mini-matchs">${s
            .resultats(id, 3)
            .reverse()
            .map((x) => ligneMatch(s, x))}</div></div>`,
      )}</div>`,
      { ic: 'faChartLine' },
    )}</div>
    <div class="c4">${carte('Joueurs à suivre', [m.dom, m.ext].some((id) => suivre(id).length) ? h`<div class="formes">${[m.dom, m.ext].map((id) => h`<div>${nomClub(s.club(id))}<ul class="simple">${suivre(id).map((x) => h`<li>${ligneJoueur(s, x.j, { sous: x.j.poste })}<small>${faitDeLaSaison(x)}</small></li>`)}</ul></div>`)}</div>` : vide('faStar', 'Personne ne s’est encore signalé.'), { ic: 'faStar', sous: 'Depuis le début de la saison' })}</div></div>`,
  };
}

/* ---------- Journée ou tour ---------- */
export function journee(ctx) {
  const { s } = ctx,
    c = s.competition(ctx.id),
    tous = c && s.matchs.filter((m) => m.comp === c.id);
  if (c?.international) return (ctx.remplacer(`competition/${c.id}`), { titre: c.nom, corps: '' });
  if (!tous?.length) return null;
  const n = Number(ctx.sous) || 1,
    max = Math.max(...tous.map((m) => m.journee)),
    l = tous.filter((m) => m.journee === n).sort((a, b) => (a.date + a.heure < b.date + b.heure ? -1 : 1)),
    jours = [...new Set(l.map((m) => m.date))];
  return {
    titre: l[0]?.tour || `${ordinal(n, 're')} journée`,
    fil: [
      ['Compétitions', 'competitions'],
      [c.nom, 'competition/' + c.id],
    ],
    actionsTete: h`<div class="rang">${n > 1 ? bouton('Précédente', { href: lien(`journee/${c.id}/${n - 1}`), icone: 'faArrowLeft' }) : ''}${n < max ? bouton('Suivante', { href: lien(`journee/${c.id}/${n + 1}`), icone: 'faArrowRight' }) : ''}</div>`,
    corps: h`<div class="grille"><div class="c7">${jours.map((d) => carte(date(d, 'longue'), h`<div class="liste-matchs">${l.filter((m) => m.date === d).map((m) => ligneMatch(s, m, { avecDate: false }))}</div>`))}</div><div class="c5">${carte('Accès rapide', h`<div class="rang">${bouton(c.type === 'coupe' ? 'Tableau' : 'Classement', { href: lien('competition/' + c.id), icone: 'faTableList' })}</div>`)}</div></div>`,
  };
}
