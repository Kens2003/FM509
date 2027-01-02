/** Monde du football : actualités, classements européens, mouvements, palmarès. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, euros, nombre, ordinal, pluriel } from '../noyau/format.js';
import { ballonOr, ecusson, maillot, trophee, trace } from '../composants/dessins.js';
import {
  bouton,
  carte,
  fiche,
  vide,
  choix,
  filtres,
  riche,
  lienCarte,
  ligneMatch,
  lienJoueur,
  nomClub,
  puce,
  onglets,
  ongletActif,
  panneau,
  jauge,
} from '../composants/elements.js';
import { meilleursListe } from './competitions.js';
import { bandeauBallonDor } from './ballonDor.js';

const visuel = (s, a, t = 64) =>
  h`<span class="visuel-article" aria-hidden="true">${(a.joueurs || []).slice(0, 1).map((id) => maillot(s.club(s.joueur(id)?.clubId)?.tenue, s.joueur(id)?.numero, { taille: t }))}${(a.clubs || []).slice(0, a.joueurs ? 1 : 2).map((id) => ecusson(s.club(id), t))}</span>`;
export function monde(ctx) {
  const { s, q } = ctx;
  if (!s.competitions.length && !s.articles.length)
    return {
      titre: 'Monde du football',
      corps: vide(
        'faEarthEurope',
        'Aucune actualité pour l’instant.',
        null,
        'Les résultats et les mouvements des clubs apparaîtront ici.',
      ),
    };
  const [une, ...autres] = s.articles,
    comps = s.competitions.filter(
      (c) => (!q.pays || c.pays === q.pays) && (!q.niveau || c.niveau === +q.niveau) && (!q.comp || c.id === q.comp),
    ),
    ids = new Set(comps.map((c) => c.id)),
    res = s.matchs
      .filter((m) => m.score && ids.has(m.comp))
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 7),
    mouv = [...s.transferts]
      .filter((t) => !q.pays || s.club(t.vers).pays === q.pays || s.club(t.de).pays === q.pays)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 6),
    opt = { comp: q.comp || undefined, pays: q.pays || undefined, niveau: q.niveau || undefined, n: 8 };
  return {
    titre: 'Monde du football',
    actionsTete: h`<div class="rang">${s.international ? bouton('Sélections', { href: lien('selections'), icone: 'faFlagCheckered' }) : ''}${bouton('Palmarès', { href: lien('palmares'), icone: 'faTrophy' })}</div>`,
    corps: h`${une && h`<div class="actualites"><a class="une" href="${lien('article/' + une.id)}">${trace()}${visuel(s, une, 104)}<div>${puce(une.categorie, 'accent')}<h2>${une.titre}</h2><p>${une.resume}</p><small>${date(une.date)}</small></div></a><div class="breves">${autres.slice(0, 4).map((a) => h`<a href="${lien('article/' + a.id)}">${visuel(s, a, 38)}<div><small>${a.categorie} · ${date(a.date, 'courte')}</small><b>${a.titre}</b></div></a>`)}</div></div>`}${bandeauBallonDor(s)}
    ${filtres(
      choix('saison', [['', s.saison]], '', 'Saison'),
      choix('pays', [['', 'Tous'], ...s.pays.map((p) => [p.id, p.nom])], q.pays, 'Pays'),
      choix(
        'comp',
        [['', 'Toutes'], ...s.competitions.filter((c) => !q.pays || c.pays === q.pays).map((c) => [c.id, c.nom])],
        q.comp,
        'Compétition',
      ),
      choix(
        'niveau',
        [
          ['', 'Toutes'],
          ['1', 'D1'],
          ['2', 'D2'],
        ],
        q.niveau,
        'Division',
      ),
    )}
    <div class="trois-cartes">${meilleursListe(s, 'Meilleurs buteurs', 'buts', opt, { ic: 'faFutbol' })}${meilleursListe(s, 'Meilleurs passeurs', 'passes', opt, { ic: 'faShareNodes' })}<div class="pile">${carte('Derniers résultats', res.length ? h`<div class="liste-matchs">${res.map((m) => ligneMatch(s, m))}</div>` : vide('faFutbol', 'Aucun résultat dans ce périmètre.'), { ic: 'faClockRotateLeft' })}</div></div>
    <div class="grille"><div class="c7">${carte('Mouvements', mouv.length ? h`<ul class="simple">${mouv.map((t) => h`<li><time>${date(t.date, 'courte')}</time>${lienJoueur(s.joueur(t.joueurId))}<span class="de-vers">${ecusson(s.club(t.de), 24)}${icone('faArrowRight')}${ecusson(s.club(t.vers), 24)}${s.club(t.vers).court}</span><b>${t.montant ? euros(t.montant) : t.type}</b></li>`)}</ul>` : vide('faRightLeft', 'Aucun mouvement.'), { ic: 'faRightLeft', action: lienCarte('Historique', lien('transferts?onglet=historique')) })}</div><div class="c5">${carte('Accès rapide', h`<ul class="acces">${comps.map((c) => h`<li><a href="${lien('competition/' + c.id)}">${trophee(c.type, 26)}<span>${c.nom}</span>${icone('faChevronRight')}</a></li>`)}</ul>`, { ic: 'faTrophy' })}</div></div>`,
  };
}
export function article(ctx) {
  const { s } = ctx,
    a = s.articles.find((x) => x.id === ctx.id);
  if (!a) return null;
  const [chapo, ...suite] = a.corps;
  return {
    titre: a.titre,
    fil: [['Monde du football', 'monde']],
    entete: h``,
    corps: h`<article class="article"><header>${trace()}${visuel(s, a, 120)}</header><p class="doux">${puce(a.categorie, 'accent')} ${date(a.date, 'longue')}</p><h1 tabindex="-1">${a.titre}</h1><blockquote>${a.resume}</blockquote><p>${riche(s, chapo)}</p>${suite.map((p) => h`<p>${riche(s, p)}</p>`)}${a.lien && h`<p>${bouton('Ouvrir la page', { href: lien(a.lien), icone: 'faArrowRight' })}</p>`}<footer>${(a.joueurs || []).map((id) => h`<a class="encart" data-joueur="${id}" href="${lien('joueur/' + id)}">${maillot(s.club(s.joueur(id).clubId)?.tenue, s.joueur(id).numero, { taille: 42 })}<b>${s.joueur(id).nom}</b></a>`)}${(a.clubs || []).map((id) => h`<a class="encart" href="${lien('club/' + id)}">${ecusson(s.club(id), 42)}<b>${s.club(id).nom}</b></a>`)}</footer></article>`,
  };
}
/** Les faits enregistrés de la carrière, filtrés par club, joueur ou saison. */
function histoireDuMonde(s, q) {
  const h2 = s.chronique,
    faits = h2.faits.filter(
      (f) =>
        (!q.club || f.clubs.includes(q.club)) &&
        (!q.joueur || f.joueurs.includes(q.joueur)) &&
        (!q.an || f.annee === +q.an),
    ),
    clubs = [...new Set(h2.faits.flatMap((f) => f.clubs))].filter((id) => s.club(id)),
    joueurs = [...new Set(h2.faits.flatMap((f) => f.joueurs))].filter((id) => s.joueur(id)),
    annees = [...new Set(h2.faits.map((f) => f.annee))];
  return h`${filtres(
    choix('club', [['', 'Tous les clubs'], ...clubs.map((id) => [id, s.club(id).nom])], q.club, 'Club'),
    choix('joueur', [['', 'Tous les joueurs'], ...joueurs.map((id) => [id, s.joueur(id).nom])], q.joueur, 'Joueur'),
    choix('an', [['', 'Toutes les saisons'], ...annees.map((a) => [String(a), `${a}-${a + 1}`])], q.an, 'Saison'),
  )}<div class="grille"><div class="c8">${carte(
    'Les faits',
    faits.length
      ? h`<ul class="simple">${faits.slice(0, 80).map((f) => h`<li><time>${date(f.date, 'courte')}</time><span>${f.texte}</span></li>`)}</ul>`
      : vide('faClockRotateLeft', 'Aucun grand fait pour l’instant.'),
    { ic: 'faClockRotateLeft' },
  )}</div><div class="c4">${carte(
    'Rivalités',
    h2.rivalites.length
      ? h`<ul class="simple">${h2.rivalites.map((r) => h`<li><span>${s.club(r.clubs[0])?.nom} – ${s.club(r.clubs[1])?.nom}</span>${jauge('', Math.round((r.force / 40) * 100), { texte: '', cls: 'courte' })}</li>`)}</ul>`
      : vide('faBolt', 'Aucune nouvelle rivalité.'),
    { ic: 'faTrophy' },
  )}${carte(
    'Trajectoires des clubs',
    h2.trajectoires.length
      ? h`<ul class="simple">${h2.trajectoires.slice(0, 20).map((x) => h`<li><span>${nomClub(s.club(x.id))}</span><b>${x.phase}</b></li>`)}</ul>`
      : vide('faArrowTrendUp', 'Aucune trajectoire marquante.'),
    { ic: 'faArrowTrendUp' },
  )}</div></div>`;
}
export function palmares(ctx) {
  const { s, q } = ctx,
    O = [
      ['titres', 'Titres'],
      ['records', 'Records'],
      ...(s.musee ? [['musee', 'Musée']] : []),
      ...(s.ballonDor ? [['prix', 'Ballon d’or']] : []),
      ...(s.chronique ? [['histoire', 'Histoire du monde']] : []),
    ],
    o = ongletActif(ctx, O),
    l = s.palmares.filter((p) => (!q.comp || p.comp === q.comp) && (!q.club || p.clubId === q.club)),
    saisons = [...new Set(l.map((p) => p.saison))].sort().reverse();
  const nb = new Map();
  for (const p of s.palmares) nb.set(p.clubId, (nb.get(p.clubId) || 0) + 1);
  const records = [...nb].sort((a, b) => b[1] - a[1]).slice(0, 6),
    large = s.matchs
      .filter((m) => m.score)
      .sort((a, b) => Math.abs(b.score[0] - b.score[1]) - Math.abs(a.score[0] - a.score[1]))
      .slice(0, 5),
    buteur = s.meilleurs('buts', { n: 1 })[0];
  const vues = {
    titres: () =>
      h`${filtres(choix('comp', [['', 'Toutes'], ...s.competitions.map((c) => [c.id, c.nom])], q.comp, 'Compétition'), choix('club', [['', 'Tous'], ...(s.monClub ? [[s.clubId, 'Mon club']] : []), ...[...nb.keys()].filter((id) => id !== s.clubId).map((id) => [id, s.club(id).nom])], q.club, 'Club'))}${
        saisons.length
          ? saisons.map(
              (x) =>
                h`<h2 class="titre-groupe">${x}</h2><div class="vitrine">${l.filter((p) => p.saison === x).map((p) => h`<div class="carte titre-gagne ${p.clubId === s.clubId ? 'nous' : ''}">${trophee(s.competition(p.comp).type, 64)}<b>${s.competition(p.comp).nom}</b>${nomClub(s.club(p.clubId))}</div>`)}</div>`,
            )
          : vide('faTrophy', 'Aucun titre dans ce périmètre.')
      }`,
    histoire: () => histoireDuMonde(s, q),
    musee: () =>
      s.musee.length
        ? h`${s.musee.map(
            (a) =>
              h`<h2 class="titre-groupe">Saison ${a.saison}</h2><div class="trois-cartes">${carte(
                'Notre saison',
                a.clubId
                  ? h`${fiche([
                      ['Club', nomClub(s.club(a.clubId))],
                      [
                        'Championnat',
                        a.rang ? `${ordinal(a.rang.place, 'er')}, ${s.competition(a.rang.ligue)?.nom}` : null,
                      ],
                      ['Coupes gagnées', a.titres.join(', ') || 'Aucune'],
                      [
                        'Meilleur buteur',
                        a.buteur?.buts
                          ? h`${lienJoueur(s.joueur(a.buteur.id))}, ${pluriel(a.buteur.buts, 'but')}`
                          : null,
                      ],
                      ['Ballon d’or', a.prix ? h`${lienJoueur(s.joueur(a.prix.id))}, ${a.prix.club}` : null],
                      [
                        'Joueur de la saison',
                        a.note
                          ? h`${lienJoueur(s.joueur(a.note.id))}, ${pluriel(a.note.matchs, 'match', 'matchs')}`
                          : null,
                      ],
                    ])}`
                  : h`<p class="doux">Vous n’aviez pas de club.</p>`,
                { ic: 'faTrophy' },
              )}${carte('Onze le plus utilisé', a.onze.length ? h`<ul class="simple">${a.onze.map((x) => h`<li>${lienJoueur(s.joueur(x.id))}<b>${nombre(x.minutes)}′</b></li>`)}</ul>` : vide('faShirt', 'Aucun match joué.'), { ic: 'faShirt' })}${carte(
                'Finales',
                a.finales.length
                  ? h`<div class="finales">${a.finales.map((f) => h`<details><summary><small>${f.nom}</small><b>${f.noms[0]} ${f.score.join(' – ')} ${f.noms[1]}</b>${f.tab && h`<small>${f.tab.join(' – ')} aux tirs au but</small>`}</summary><p class="doux">${date(f.date)}</p>${f.buts.length > 0 && h`<ul>${f.buts.map(([camp, qui, min]) => h`<li>${min}′ ${qui} (${f.noms[camp]})</li>`)}</ul>`}</details>`)}</div>`
                  : vide('faTrophy', 'Aucune finale enregistrée.'),
                { ic: 'faMedal' },
              )}</div>`,
          )}`
        : vide('faTrophy', 'Le musée ouvrira après votre première saison.'),
    prix: () => {
      const l = s.ballonDor.filter((e) => e.laureat);
      return l.length
        ? h`<div class="vitrine">${l.map((e) => h`<a class="carte titre-gagne ${e.laureat.clubs[0].id === s.clubId ? 'nous' : ''}" href="${lien('ballon-dor/' + e.annee)}">${ballonOr(64)}<b>${e.laureat.nom}</b><span>${e.laureat.clubs[0].nom}</span><small>${e.saison}</small></a>`)}</div>`
        : vide('faMedal', 'Aucun lauréat pour l’instant.', bouton('Voir le prix', { href: lien('ballon-dor') }));
    },
    records: () =>
      h`<div class="trois-cartes">${carte('Clubs les plus titrés', records.length ? h`<ol class="rang-liste">${records.map(([id, n], i) => h`<li><i>${i + 1}</i>${nomClub(s.club(id))}<b>${n}</b></li>`)}</ol>` : vide('faTrophy', 'Aucun titre enregistré.'))}${carte('Plus larges scores de la saison', large.length ? h`<div class="liste-matchs">${large.map((m) => ligneMatch(s, m))}</div>` : vide('faFutbol', 'Aucun match joué.'))}${carte('Votre parcours', s.manager.carriere?.length ? h`<ul class="simple">${s.manager.carriere.map((x) => h`<li><time>${x.saison}</time><span>${s.club(x.clubId)?.nom}</span><b>${x.resultat}</b></li>`)}</ul>` : vide('faIdCard', 'Aucune saison terminée.'))}</div>${buteur && h`<p class="doux">Meilleur buteur de la saison : ${lienJoueur(buteur.j)}, ${pluriel(buteur.v, 'but')}.</p>`}`,
  };
  return {
    titre: 'Palmarès',
    fil: [['Monde du football', 'monde']],
    corps: h`${onglets(O, o)}${panneau(vues[o](), o)}`,
  };
}
