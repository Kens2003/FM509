/** Ballon d'or : compte à rebours, nommés, cérémonie pas à pas, classement et éditions passées. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, nombre, ordinal, pluriel } from '../noyau/format.js';
import { mouvementReduit } from '../noyau/preferences.js';
import { ballonOr, ecusson, miniTerrain } from '../composants/dessins.js';
import { bouton, carte, lienJoueur, ligneJoueur, nomClub, puce, vide } from '../composants/elements.js';
import { ETAPES, ETAPE_LAUREAT, LIBELLES } from '../../carriere/recompenses/ballonOr.js';
import { GOLDEN, PRIX, SOULIER } from '../../carriere/recompenses/trophees.js';
import { FORMATIONS } from '../../tactique/formations.js';
import { POSTES } from '../../donnees/configuration/postes.js';
import { joursEntre } from '../../donnees/services/calculAge.js';

const FIL = [['Monde du football', 'monde']];
const DERNIERE = ETAPES.length - 1;
/** Rythme de la lecture automatique, en millisecondes. */
const CADENCE = { ouverture: 4500, rangs: 4200, rang: 2600, finalistes: 5200, laureat: 5200 };
let lecture = false;

const jourLong = (d) => date(d, 'longue').toLowerCase();
const nomDe = (s, n) => (s.joueur(n.id) ? lienJoueur(s.joueur(n.id), n.nom) : n.nom);
const clubDe = (s, c) => (s.club(c.id) ? nomClub(s.club(c.id)) : c.nom);
/** Clubs de la saison récompensée, et club d'aujourd'hui quand il a changé. */
function clubs(s, n, blason = true) {
  const [un, ...autres] = n.clubs,
    jour = n.clubJour ? n.clubJour.id : s.joueur(n.id)?.clubId;
  return h`<span class="bo-clubs">${blason ? clubDe(s, un) : un.nom}${autres.map((c) => h`<small>puis ${c.nom}</small>`)}${
    jour && !n.clubs.some((c) => c.id === jour) && h`<small>désormais à ${s.club(jour)?.nom ?? n.clubJour?.nom}</small>`
  }</span>`;
}
const poste = (n) => POSTES[n.poste]?.nom ?? '';
const rangee = (s, n, { points, cls = '', i = 0 } = {}) =>
  h`<li class="bo-rang ${cls} ${s.clubId && n.clubs[0].id === s.clubId ? 'nous' : ''}" style="--i:${i}"><i>${n.position}</i><div><b>${nomDe(s, n)}</b><small>${poste(n)}</small></div>${clubs(s, n)}${
    points
      ? h`<span class="bo-points"><b>${n.points}</b><small>${n.premieres ? pluriel(n.premieres, 'première place', 'premières places') : 'points'}</small></span>`
      : h`<span class="bo-fait">${n.faits.slice(0, 2).join(', ')}</span>`
  }</li>`;
const portrait = (s, n, { rang } = {}) =>
  h`<article class="bo-finaliste">${rang && h`<i>${ordinal(rang, 'er')}</i>`}${ecusson(s.club(n.clubs[0].id), 56)}<h3>${nomDe(s, n)}</h3><p class="doux">${poste(n)} · ${n.clubs[0].nom}</p><ul>${n.faits.map((f) => h`<li>${f}</li>`)}</ul></article>`;

export function ballonDor(ctx) {
  const { s } = ctx,
    editions = s.ballonDor ?? [];
  if (!editions.length)
    return {
      titre: LIBELLES.prix,
      fil: FIL,
      corps: vide(
        'faMedal',
        `Le premier ${LIBELLES.prix} récompensera la saison ${s.saison}.`,
        null,
        'La liste des trente nommés paraîtra le premier jeudi de septembre, la cérémonie aura lieu le dernier lundi d’octobre.',
      ),
    };
  const e = ctx.id ? editions.find((x) => x.annee === +ctx.id) : editions[0];
  if (!e) return null;
  return ctx.sous === 'ceremonie' && e.devoiles && ['ceremonie', 'revele', 'archive'].includes(e.etat)
    ? ceremonie(ctx, e)
    : accueil(ctx, e, editions);
}

/* ---------- Page d'une édition ---------- */
function accueil(ctx, e, editions) {
  const { s } = ctx,
    fini = Boolean(e.laureat),
    vers = `ballon-dor/${e.annee}/ceremonie`,
    attente = (jour) => joursEntre(s.date, jour),
    entame = e.etape > 0 && e.etape < DERNIERE;
  const tete = {
    incomplet: () =>
      h`<h2>Pas d’édition cette saison</h2><p>Trop peu de joueurs ont une saison mesurable pour attribuer le prix.</p>`,
    prepare: () =>
      h`<h2>Les nommés seront annoncés le ${jourLong(e.dateNomination)}</h2><p class="bo-rebours"><b>${attente(e.dateNomination)}</b> ${attente(e.dateNomination) > 1 ? 'jours' : 'jour'} avant la liste des trente</p>`,
    nommes: () =>
      h`<h2>Cérémonie le ${jourLong(e.dateCeremonie)}, à 20 h</h2><p class="bo-rebours"><b>${attente(e.dateCeremonie)}</b> ${attente(e.dateCeremonie) > 1 ? 'jours' : 'jour'} avant la remise du trophée</p>`,
    ceremonie: () =>
      h`<h2>Le lauréat est désigné</h2><p>Cent jurés ont voté. Le résultat se découvre pendant la cérémonie.</p><footer>${bouton(entame ? 'Reprendre la cérémonie' : 'Voir la cérémonie', { href: lien(vers), genre: 'fort', icone: 'faPlay' })}${bouton('Passer et afficher les résultats', { action: 'passer' })}</footer>`,
  };
  const resultat = () => {
    const n = e.laureat;
    return h`<p class="bo-sur">Lauréat de la saison ${e.saison}</p><h2>${nomDe(s, n)}</h2><p>${poste(n)}${n.age ? `, ${n.age} ans` : ''}, récompensé pour sa saison avec ${n.clubs.map((c) => c.nom).join(' puis ')}.</p><ul class="bo-faits">${n.faits.map((f) => h`<li>${f}</li>`)}</ul><footer>${bouton(entame ? 'Reprendre la cérémonie' : 'Revoir la cérémonie', { href: lien(entame ? vers : `${vers}?etape=0`), icone: 'faPlay' })}</footer>`;
  };
  return {
    titre: LIBELLES.prix,
    fil: FIL,
    corps: h`<section class="bo-tete">${ballonOr(fini ? 132 : 104)}<div>${!fini && h`<p class="bo-sur">${LIBELLES.prix} ${e.saison}</p>`}${fini ? resultat() : tete[e.etat]()}</div></section>${
      fini
        ? carte(
            'Classement intégral',
            h`<ol class="bo-liste">${e.devoiles.map((n) => rangee(s, n, { points: true, cls: n.position <= 3 ? 'podium' : '' }))}</ol>`,
            { ic: 'faTrophy', id: 'classement' },
          )
        : e.nommes.length > 0 &&
          carte(
            'Les trente nommés',
            h`<ul class="bo-nommes">${e.nommes.map((n) => h`<li class="${s.clubId && s.joueur(n.id)?.clubId === s.clubId ? 'nous' : ''}">${ecusson(s.club(n.clubs[0].id), 34)}<div><b>${nomDe(s, n)}</b><small>${poste(n)}</small>${clubs(s, n, false)}<p>${n.faits.slice(0, 3).join(', ')}</p></div></li>`)}</ul>`,
            { ic: 'faListUl', sous: 'Ordre alphabétique' },
          )
    }${
      fini && e.coachs?.length
        ? carte(
            'Coach de l’année',
            h`<ol class="simple">${e.coachs.map((c, i) => h`<li><time>${i + 1}</time><span><b>${c.nom}</b> · ${c.club}</span><small>${c.nation ? [`${c.matchs} matchs`, c.bilan].filter(Boolean).join(' · ') : `${c.rang === 1 ? '1er' : `${c.rang}e`} · ${c.points} pts en ${c.matchs} matchs`}</small></li>`)}</ol>`,
            { ic: 'faTrophy', id: 'coach' },
          )
        : ''
    }${autresPrix(s, e)}${
      editions.length > 1 &&
      carte(
        'Toutes les éditions',
        h`<ul class="simple">${editions.map((x) => h`<li><time>${x.saison}</time><a href="${lien(`ballon-dor/${x.annee}`)}"${x === e ? h` aria-current="page"` : ''}>${x.laureat ? x.laureat.nom : x.etat === 'incomplet' ? 'Non attribué' : 'À venir'}</a><b>${x.laureat ? x.laureat.clubs[0].nom : ''}</b></li>`)}</ul>`,
        { ic: 'faClockRotateLeft' },
      )
    }`,
    actions: {
      passer: async () => {
        const oui = await ctx.confirmer({
          titre: 'Passer la cérémonie',
          texte:
            'Le lauréat et le classement complet s’afficheront tout de suite. Vous pourrez revoir la cérémonie plus tard.',
          oui: 'Afficher les résultats',
        });
        if (!oui) return;
        await ctx.agir('passerCeremonie', { annee: e.annee });
        ctx.redessiner();
      },
    },
  };
}

/* ---------- Les autres trophées ---------- */
const laureat = (s, x, texte) =>
  s.joueur(x.id)
    ? ligneJoueur(s, s.joueur(x.id), { sous: `${x.club}${texte ? ` · ${texte}` : ''}` })
    : h`<span class="qui">${x.nom}<small>${x.club}</small></span>`;
const chiffresDe = (x) =>
  x.poste === 'GK'
    ? pluriel(x.inviolables, 'match sans encaisser', 'matchs sans encaisser')
    : [x.buts && pluriel(x.buts, 'but'), x.passes && pluriel(x.passes, 'passe décisive', 'passes décisives')]
        .filter(Boolean)
        .join(', ') || pluriel(x.matchs, 'match', 'matchs');
function autresPrix(s, e) {
  if (!e.soulier) return '';
  const nous = (x) => (s.clubId && x.clubId === s.clubId ? 'nous' : '');
  return h`${
    e.onze &&
    h`<div class="grille"><div class="c5">${carte(
      'L’équipe de l’année',
      miniTerrain(
        FORMATIONS[e.onze.formation].postes.map((p, i) => ({
          ...{ x: p.x, y: p.y, r: 4.6, fort: true },
          texte: e.onze.joueurs[i].nom.split(' ').at(-1).slice(0, 11),
        })),
        { titre: `Équipe de l’année en ${e.onze.formation}`, cls: 'onze-annee' },
      ),
      { ic: 'faStar', sous: e.onze.formation },
    )}</div><div class="c7">${carte('Les onze élus', h`<ul class="simple">${e.onze.joueurs.map((x) => h`<li class="${nous(x)}"><abbr>${x.place}</abbr>${laureat(s, x)}<small>${chiffresDe(x)}</small></li>`)}</ul>`)}${carte('Trophées de la saison', h`<ul class="simple">${Object.entries(PRIX).map(([k, nom]) => e.prix[k] && h`<li class="${nous(e.prix[k])}"><b class="nom-prix">${nom}</b>${laureat(s, e.prix[k], chiffresDe(e.prix[k]))}</li>`)}${e.golden && h`<li class="${nous(e.golden)}"><b class="nom-prix">${GOLDEN}</b>${laureat(s, e.golden, chiffresDe(e.golden))}</li>`}</ul>`, { ic: 'faTrophy' })}</div></div>`
  }${europeens(s, e)}${carte(
    SOULIER,
    h`<ol class="rang-liste">${e.soulier.map((x, i) => h`<li class="${nous(x)}"><i>${i + 1}</i>${laureat(s, x)}<small>${pluriel(x.buts, 'but')}</small><b>${nombre(x.points, x.points % 1 ? 1 : 0)} pts</b></li>`)}</ol><p class="doux">Un but vaut 2 points dans les cinq championnats les plus relevés, 1,5 dans les autres et 1 en deuxième division.</p>`,
    { ic: 'faFutbol', sous: `Saison ${e.saison}` },
  )}${carte(
    'Récompenses des championnats',
    h`<div class="tableau-cadre" tabindex="0" role="region" aria-label="Récompenses des championnats"><table class="tableau"><thead><tr><th>Championnat</th><th>Joueur de la saison</th><th>Meilleur buteur</th><th>Meilleur passeur</th><th>Meilleur gardien</th><th>Meilleur jeune</th>${e.coachsLigues?.length ? h`<th>Entraîneur</th>` : ''}</tr></thead><tbody>${e.championnats.map((c) => h`<tr><td><a href="${lien(`competition/${c.ligue}`)}">${c.nom}</a></td>${['joueur', 'buteur', 'passeur', 'gardien', 'jeune'].map((k) => h`<td>${c[k] ? h`${nomDe(s, c[k])}<small>${c[k].club}${k === 'buteur' ? `, ${c[k].buts}` : k === 'passeur' ? `, ${c[k].passes}` : ''}</small>` : '–'}</td>`)}${e.coachsLigues?.length ? h`<td>${coachDe(e, c.ligue)}</td>` : ''}</tr>`)}</tbody></table></div>`,
    { ic: 'faMedal' },
  )}`;
}

const coachDe = (e, ligue) => {
  const x = e.coachsLigues.find((c) => c.ligue === ligue);
  return x ? h`${x.nom}<small>${x.club}</small>` : '–';
};
const europeens = (s, e) =>
  e.europe?.length
    ? carte(
        'Récompenses européennes',
        h`<div class="tableau-cadre" tabindex="0" role="region" aria-label="Récompenses européennes"><table class="tableau"><thead><tr><th>Compétition</th><th>Meilleur joueur</th><th>Meilleur buteur</th><th>Meilleur passeur</th></tr></thead><tbody>${e.europe.map((c) => h`<tr><td>${c.nom}</td>${['joueur', 'buteur', 'passeur'].map((k) => h`<td>${c[k] ? h`${nomDe(s, c[k])}<small>${c[k].club}${k === 'buteur' ? `, ${c[k].buts}` : k === 'passeur' ? `, ${c[k].passes}` : ''}</small>` : '–'}</td>`)}</tr>`)}</tbody></table></div>`,
        { ic: 'faTrophy' },
      )
    : '';

/* ---------- Cérémonie ---------- */
/** Une seule étape à l'écran ; l'étape atteinte est enregistrée, on la retrouve après un rechargement. */
function ceremonie(ctx, e) {
  const { s, q } = ctx,
    fini = Boolean(e.laureat),
    limite = fini ? DERNIERE : e.etape,
    voulue = /^\d+$/.test(q.etape ?? '') ? +q.etape : Math.min(e.etape, DERNIERE),
    k = Math.min(voulue, limite),
    { nom, seuil } = ETAPES[k],
    /* en revoyant une ancienne cérémonie, l'écran suit aussi le déroulé */
    visibles = e.devoiles.filter((n) => n.position >= seuil && n.position > (nom === 'podium' ? 0 : 3)),
    avant = k ? ETAPES[k - 1].seuil : 31,
    neufs = visibles.filter((n) => n.position < avant),
    tous = [...visibles].reverse(),
    calme = mouvementReduit();
  const liste = () =>
    h`<ol class="bo-liste">${tous.filter((n) => n.position < avant).map((n, i) => rangee(s, n, { cls: 'neuf', i }))}</ol>${
      tous.some((n) => n.position >= avant) &&
      h`<h3 class="bo-deja">Déjà dévoilés</h3><ol class="bo-liste compacte">${tous
        .filter((n) => n.position >= avant)
        .reverse()
        .map((n) => rangee(s, n))}</ol>`
    }`;
  const trois = fini ? e.devoiles.slice(0, 3) : [];
  const vues = {
    ouverture: () =>
      h`<p class="bo-sur">Saison ${e.saison}</p><h1 tabindex="-1">${LIBELLES.prix}</h1><p>Trente nommés, cent jurés, un seul lauréat. Trois critères ont guidé les votes.</p><ul class="bo-criteres"><li>${icone('faStar')}<b>Excellence individuelle</b><span>Les performances de toute la saison, poste par poste.</span></li><li>${icone('faTrophy')}<b>Succès collectifs</b><span>Les titres, selon la part que chacun y a prise.</span></li><li>${icone('faHandshake')}<b>Classe et fair-play</b><span>Le comportement et l’influence sur le terrain.</span></li></ul>`,
    rangs: () => h`<h1 tabindex="-1">De la ${avant - 1}e à la ${seuil}e place</h1>${liste()}`,
    rang: () => h`<h1 tabindex="-1">${seuil}e place</h1>${liste()}`,
    finalistes: () =>
      h`<h1 tabindex="-1">IL N’EN RESTE QUE TROIS</h1><p>L’un d’eux succède au palmarès. Présentation par ordre alphabétique.</p><div class="bo-trois">${e.finalistes.map((n) => portrait(s, n))}</div>`,
    laureat: () =>
      h`<div class="bo-remise">${!calme && h`<div class="bo-pluie" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => h`<i style="--x:${(i * 41) % 100}%;--d:${((i * 17) % 24) / 10}s;--h:${3 + ((i * 7) % 5)}px"></i>`)}</div>`}${ballonOr(168)}<p class="bo-sur">Le ${LIBELLES.prix} ${e.saison} est attribué à</p><h1 tabindex="-1">${e.laureat.nom}</h1><p>${poste(e.laureat)}, ${e.laureat.clubs[0].nom}</p><ul class="bo-faits">${e.laureat.faits.map((f) => h`<li>${f}</li>`)}</ul></div>`,
    podium: () =>
      h`<h1 tabindex="-1">Le podium</h1><div class="bo-trois podium">${trois.map((n) => portrait(s, n, { rang: n.position }))}</div>`,
  };
  const annonce =
    nom === 'laureat' ? `${e.laureat.nom} remporte le prix.` : neufs.map((n) => `${n.position}e : ${n.nom}`).join('. ');
  const avancer = async () => {
    if (k >= DERNIERE) return;
    if (k + 1 > e.etape) await ctx.agir('ceremonie', { annee: e.annee, etape: k + 1 });
    ctx.maj({ etape: k + 1 });
    scrollTo({ top: 0 });
  };
  const reculer = () => k > 0 && ctx.maj({ etape: k - 1 });
  const arreter = () => {
    lecture = false;
  };
  let minuteur = null;
  if (lecture && k < DERNIERE)
    minuteur = setTimeout(() => document.querySelector('.bo-commandes [data-a="suivant"]')?.click(), CADENCE[nom]);
  else arreter();
  return {
    titre: `Cérémonie du ${LIBELLES.prix}`,
    entete: h``,
    fil: FIL,
    corps: h`<section class="bo-scene etape-${nom} ${calme ? 'calme' : ''}"><div class="bo-corps">${vues[nom]()}</div><p class="bo-annonce" role="status">${annonce}</p><nav class="bo-commandes" aria-label="Déroulé de la cérémonie">${bouton('Précédent', { action: 'precedent', icone: 'faArrowLeft', attrs: k ? {} : { disabled: '' } })}${
      k < DERNIERE
        ? h`${bouton('Continuer', { action: 'suivant', genre: 'fort', icone: 'faArrowRight' })}${bouton(lecture ? 'Arrêter la lecture' : 'Lecture automatique', { action: 'lecture', icone: lecture ? 'faPause' : 'faPlay', attrs: { 'aria-pressed': String(lecture) } })}`
        : ''
    }${k >= ETAPE_LAUREAT ? bouton('Voir le classement intégral', { href: lien(`ballon-dor/${e.annee}`), genre: k < DERNIERE ? '' : 'fort', icone: 'faTrophy' }) : ''}${k < ETAPE_LAUREAT ? bouton('Quitter', { href: lien(`ballon-dor/${e.annee}`) }) : ''}<progress max="${DERNIERE}" value="${k}" aria-label="Avancement">${k}</progress></nav></section>`,
    quitter: () => clearTimeout(minuteur),
    clavier: (ev) => {
      if (ev.target.closest('input, select, textarea, dialog') || !['ArrowRight', 'ArrowLeft'].includes(ev.key))
        return false;
      ev.preventDefault();
      document.querySelector(`.bo-commandes [data-a="${ev.key === 'ArrowRight' ? 'suivant' : 'precedent'}"]`)?.click();
      return true;
    },
    actions: {
      suivant: avancer,
      precedent: () => {
        arreter();
        reculer();
      },
      lecture: () => {
        lecture = !lecture;
        ctx.redessiner();
      },
    },
  };
}
/** Accès depuis « Monde du football ». */
export function bandeauBallonDor(s) {
  const e = s.ballonDor?.[0];
  if (!e || e.etat === 'incomplet') return '';
  const [texte, action] = {
    prepare: [`Les trente nommés seront connus le ${jourLong(e.dateNomination)}.`, 'Ouvrir'],
    nommes: [`Trente nommés, cérémonie le ${jourLong(e.dateCeremonie)}.`, 'Voir les nommés'],
    ceremonie: ['Le lauréat est désigné, la cérémonie vous attend.', 'Voir la cérémonie'],
    revele: [e.laureat && `${e.laureat.nom} est le lauréat.`, 'Voir les résultats'],
    archive: [e.laureat && `${e.laureat.nom} est le lauréat.`, 'Voir les résultats'],
  }[e.etat];
  return h`<a class="bo-bandeau" href="${lien('ballon-dor')}">${ballonOr(44)}<span><b>${LIBELLES.prix} ${e.saison}</b><small>${texte}</small></span>${puce(action, 'accent')}</a>`;
}
