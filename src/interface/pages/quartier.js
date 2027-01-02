/** Quartier général : le prochain match d'abord, puis la situation du club. */
import { encartDiplome, postesOuverts, postuler } from '../composants/postes.js';
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { argent, date, ecartJours, euros, pluriel, signe, ordinal } from '../noyau/format.js';
import { ecusson, avatar, trace, drapeau } from '../composants/dessins.js';
import {
  bouton,
  carte,
  lienCarte,
  vide,
  forme,
  nomClub,
  ligneMatch,
  lettre,
  riche,
  puce,
  statutMatch,
  jauge,
  teinte,
  indisponible,
} from '../composants/elements.js';

import { badgeZone, zoneDe } from '../composants/zones.js';

/** Quatre équipes devant et cinq derrière, décalées près du haut ou du bas. */
export function fenetreClassement(l, clubId, avant = 4, apres = 5) {
  const i = l.findIndex((x) => x.clubId === clubId),
    n = avant + apres + 1;
  if (i < 0) return l.slice(0, n);
  const a = Math.max(0, Math.min(i - avant, l.length - n));
  return l.slice(a, a + n);
}

export const affiche = (s, m, { actions, cls = '' } = {}) => {
  const c = s.competition(m.comp),
    n = ecartJours(s.date, m.date),
    camp = (id) =>
      h`<div class="affiche-club"><a href="${lien((s.club(id).nation ? 'selections/' : 'club/') + id)}" tabindex="-1" aria-hidden="true">${ecusson(s.club(id), 92)}</a><a class="affiche-nom" href="${lien((s.club(id).nation ? 'selections/' : 'club/') + id)}">${s.club(id).nom}</a>${forme(s.forme(id))}</div>`;
  return h`<section class="affiche ${cls}" aria-label="Rencontre"><svg class="affiche-courbe" viewBox="0 0 800 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 250Q400 150 800 232V300H0Z"/></svg><header><span>${icone('faTrophy')}<a href="${lien('competition/' + m.comp)}">${c?.nom}</a> · ${m.tour || `${ordinal(m.journee, 're')} journée`}</span>${statutMatch(m)}</header><div class="affiche-duel">${camp(m.dom)}<div class="affiche-centre"><b>${m.heure || 'À fixer'}</b><span>${n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : date(m.date, 'jour')}</span><small>${m.neutre ? 'Terrain neutre' : [s.club(m.dom).stade?.nom, s.club(m.dom).ville].filter(Boolean).join(', ')}</small></div>${camp(m.ext)}</div>${actions && h`<footer>${actions}</footer>`}</section>`;
};

export function quartier(ctx) {
  const { s } = ctx,
    c = s.monClub;
  if (s.selection) return avecSelection(ctx);
  if (!c) return sansClub(ctx);
  const comp = s.competitionsDe(c.id).find((x) => x.type === 'championnat'),
    cl = comp && s.classement(comp.id),
    nous = cl?.find((x) => x.clubId === c.id),
    proch = s.prochains(c.id, 6),
    m = proch[0],
    res = s.resultats(c.id, 8).reverse(),
    ef = s.effectif(),
    fin = s.finances;
  const groupes = [
    ['Prêts', ef.filter((j) => !indisponible(j) && j.condition >= 80).length, 'n5'],
    ['À surveiller', ef.filter((j) => !indisponible(j) && j.condition < 80).length, 'n3'],
    ['Indisponibles', ef.filter(indisponible).length, 'n1'],
  ];
  const bandeau = h`<header class="bandeau-club" style="--club:${c.tenue?.principale ?? '#ddd'}">${trace()}${ecusson(c, 72)}<div><h1 tabindex="-1">${c.nom}</h1><p>${s.manager.nom} · ${comp?.nom ?? 'Sans championnat'} · Saison ${s.saison}</p></div>${
    nous?.mj
      ? h`<dl><div><dt>Place</dt><dd>${nous.place}<sup>${nous.place === 1 ? 'er' : 'e'}</sup></dd></div><div><dt>Points</dt><dd>${nous.pts}</dd></div><div><dt>Bilan</dt><dd class="petit">${nous.v} V ${nous.n} N ${nous.d} D</dd></div></dl>`
      : ''
  }</header>`;
  return {
    titre: 'Quartier général',
    entete: bandeau,
    corps: h`${s.defi && carteDefi(s.defi)}${discussions(s)}<div class="grille">
      <div class="c8">${
        m
          ? affiche(s, m, {
              /* « Jouer » n'apparaît que le jour du match */
              actions:
                m.date === s.date
                  ? bouton('Jouer', { href: lien(`match/${m.id}`), icone: 'faFutbol', genre: 'fort' })
                  : bouton('Préparer', { href: lien(`match/${m.id}`), icone: 'faChessBoard', genre: 'fort' }),
            })
          : carte(
              null,
              vide(
                'faCalendarCheck',
                s.bilanSaison ? 'La saison est terminée.' : 'Aucun match à venir.',
                s.bilanSaison ? bouton('Voir le bilan', { href: lien('bilan'), genre: 'fort', icone: 'faTrophy' }) : '',
              ),
            )
      }
      ${
        proch.length > 1 &&
        h`<ol class="frise" aria-label="Rencontres suivantes">${proch.slice(1, 6).map((x) => {
          const chez = x.dom === c.id,
            adv = s.club(chez ? x.ext : x.dom);
          return h`<li><a href="${lien('rencontre/' + x.id)}"><time>${date(x.date, 'courte')}</time>${ecusson(adv, 34)}<b>${adv.court}</b><small>${chez ? 'Domicile' : 'Extérieur'}</small>${statutMatch(x)}</a></li>`;
        })}</ol>`
      }
      ${carte(
        'Résultats récents',
        res.length
          ? h`<div class="bande-resultats">${res.map((x) => {
              const i = x.dom === c.id ? 0 : 1,
                adv = s.club(i ? x.dom : x.ext);
              return h`<a href="${lien('rapport/' + x.id)}">${lettre(s.issue(x, c.id))}<b>${x.score.join(' – ')}</b>${ecusson(adv, 28)}<span>${adv.court}</span><small>${date(x.date, 'courte')}</small></a>`;
            })}</div>`
          : vide('faFutbol', 'Aucun match joué cette saison.'),
        { ic: 'faClockRotateLeft', action: lienCarte('Calendrier', lien('calendrier')) },
      )}</div>
      <div class="c4">${carte(comp?.nom || 'Classement', cl ? h`<table class="tableau mini"><thead><tr><th scope="col">Place</th><th scope="col">Club</th><th scope="col" class="num">Points</th><th scope="col" class="num">Diff.</th></tr></thead><tbody>${fenetreClassement(cl, c.id).map((x) => h`<tr class="${x.clubId === c.id ? 'nous' : ''}"><td><span class="place-zone">${badgeZone(zoneDe(s, comp, x))}${x.mj ? x.place : '–'}</span></td><td>${nomClub(s.club(x.clubId), { court: true, taille: 20 })}</td><td class="num"><b>${x.pts}</b></td><td class="num">${signe(x.diff)}</td></tr>`)}</tbody></table>` : vide('faTableList', 'Classement non disponible.'), { ic: 'faTableList', action: comp && lienCarte('Complet', lien('competition/' + comp.id)) })}
      ${carte('Condition du groupe', ef.some((j) => j.condition !== null) ? h`<div class="trio">${groupes.map(([n, v, t]) => h`<div><strong>${v}</strong><i class="${t}"></i><span>${n}</span></div>`)}</div>` : vide('faHeartPulse', ef.length ? 'Condition des joueurs non disponible.' : 'Aucun effectif.'), { ic: 'faHeartPulse', action: lienCarte('Détail', lien('preparation?onglet=condition')) })}</div>
      <div class="c12">${matchsDuJour(s)}</div>
      <div class="c5">${carte('À surveiller', s.conseils.length ? h`<ul class="conseils">${s.conseils.slice(0, 4).map((x) => h`<li class="${x.priorite}">${icone(x.ic)}<div><b>${x.titre}</b><p>${riche(s, x.texte)}</p></div>${lienCarte(x.action, lien(x.lien))}</li>`)}</ul>` : vide('faClipboardCheck', 'Le staff n’a rien à signaler.'), { ic: 'faClipboardList', sous: 'Conseils du staff' })}</div>
      <div class="c4">${carte('Compétitions', competitions(s, c), { ic: 'faTrophy' })}</div>
      <div class="c3">${carte('Finances', fin ? h`<div class="pile-serree"><div class="gros-chiffre"><small>Marge pour les transferts</small><strong>${euros(fin.transferts.initial - fin.transferts.utilise - fin.transferts.engage)}</strong></div>${jauge('Masse salariale', fin.salaires.utilise, { max: fin.salaires.plafond, texte: euros(fin.salaires.utilise), ton: 'accent' })}<small class="doux">Plafond : ${euros(fin.salaires.plafond)} par an</small></div>` : vide('faCoins', 'Finances non disponibles.'), { ic: 'faCoins', action: lienCarte('Détail', lien('finances')) })}</div>
    </div>`,
  };
}
/** Les rencontres du jour dans tous les championnats suivis, ou celles de la prochaine journée de notre championnat. */
export function matchsDuJour(s, { sauf } = {}) {
  const ici = s.matchs.filter((m) => m.date === s.date && m.id !== sauf),
    ligue = s.competitionsDe(s.clubId).find((c) => c.type === 'championnat'),
    suivante = !ici.length && s.matchs.filter((m) => m.comp === ligue?.id && !m.score && m.date > s.date),
    jour = ici.length ? s.date : suivante?.reduce((d, m) => (!d || m.date < d ? m.date : d), null),
    l = ici.length ? ici : (suivante || []).filter((m) => m.date === jour);
  if (!l.length) return '';
  const g = new Map(),
    rang = (c) => (c.id === ligue?.id ? 0 : c.type === 'europe' ? 1 : (c.niveau ?? 3) + 1);
  for (const m of l) g.set(m.comp, [...(g.get(m.comp) ?? []), m]);
  const groupes = [...g].map(([id, ms]) => ({ c: s.competition(id), ms })).sort((a, b) => rang(a.c) - rang(b.c));
  return carte(
    ici.length ? 'Les matchs du jour' : `Prochains matchs, ${date(jour, 'jour').toLowerCase()}`,
    h`<div class="jour-matchs">${groupes.slice(0, 6).map(({ c, ms }) => h`<section><h3><a href="${lien('competition/' + c.id)}">${c.nom}</a></h3><div class="liste-matchs">${ms.slice(0, 10).map((m) => ligneMatch(s, m, { avecDate: false }))}</div></section>`)}</div>`,
    { ic: 'faCalendarDay', sous: groupes.length > 6 ? `et ${groupes.length - 6} autres compétitions` : undefined },
  );
}
const carteDefi = (d) =>
  carte(
    d.nom,
    h`<div class="suivi-defi"><p>${d.objectif}</p><ul class="simple">${d.etapes.map((e) => h`<li class="${e.fait || e.rate ? '' : 'a-faire'}">${icone(e.fait ? 'faCheck' : e.rate ? 'faXmark' : 'faCircle')}<span>${e.nom}</span></li>`)}</ul><p>${
      { reussi: puce('Défi réussi', 'bon', 'faCheck'), manque: puce('Défi manqué', 'mauvais', 'faXmark') }[d.statut] ??
      puce(d.reste > 1 ? `${d.reste} saisons pour réussir` : 'Dernière saison pour réussir', 'accent')
    }${d.statut !== 'encours' && h` <span class="doux">Votre carrière continue librement.</span>`}</p></div>`,
    { ic: 'faBullseye', sous: 'Défi' },
  );
const competitions = (s, c) => {
  const l = s.competitionsDe(c.id);
  if (!l.length) return vide('faTrophy', 'Aucune compétition engagée.');
  return h`<ul class="liste-comp">${l.map((k) => {
    const cl = s.classement(k.id)?.find((x) => x.clubId === c.id),
      tous = s.resultats(c.id).filter((m) => m.comp === k.id),
      der = tous[tous.length - 1],
      pro = s.prochains(c.id, 60).find((m) => m.comp === k.id),
      ob = s.objectifs.find((o) => o.comp === k.id);
    const etat = cl
      ? cl.mj
        ? `${ordinal(cl.place, 'er')}, ${pluriel(cl.pts, 'point')}`
        : 'Pas commencé'
      : pro
        ? pro.tour
        : der
          ? s.issue(der, c.id) === 'D'
            ? `Éliminé : ${der.tour.toLowerCase()}`
            : `Vainqueur : ${der.tour.toLowerCase()}`
          : 'Pas commencé';
    return h`<li><a href="${lien('competition/' + k.id)}"><b>${k.nom}</b>${icone('faChevronRight')}</a><p>${etat}${cl?.mj ? h` ${forme(cl.forme)}` : ''}</p>${der && h`<small>Dernier : ${s.club(der.dom).court} ${der.score.join(' – ')} ${s.club(der.ext).court}</small>`}${pro && h`<small>Prochain : ${date(pro.date)}</small>`}${ob && h`<small>Objectif : ${ob.nom.charAt(0).toLowerCase() + ob.nom.slice(1)}</small>`}</li>`;
  })}</ul>`;
};

/** Une discussion ouverte passe avant le reste : elle a une date limite. */
const discussions = (s) => {
  const l = s.dossiers.filter((d) => d.etape !== 'clos');
  return (
    l.length > 0 &&
    h`<ul class="rappel-dossiers">${l.map((d) => h`<li>${icone('faHandshake')}<span><b>${s.club(d.clubId).nom}</b> ${d.nomEtape.toLowerCase()}, ${d.etape === 'reflexion' ? 'réponse' : 'avant'} le ${date(d.echeance)}</span>${bouton('Ouvrir', { href: lien('emplois/' + d.id), genre: 'petit fort' })}</li>`)}</ul>`
  );
};
/** Quartier général d'un sélectionneur : prochain match, rassemblement, nouvelles. */
function avecSelection(ctx) {
  const { s } = ctx,
    p = s.selection,
    n = p.nation,
    [m, ...suite] = s.prochains(n.id, 5),
    r = p.rassemblement;
  return {
    titre: 'Quartier général',
    entete: h`<header class="bandeau-club" style="--club:${n.tenue.principale}">${trace()}${ecusson(n, 72)}<div><h1 tabindex="-1">${n.nom}</h1><p>${s.manager.nom} · ${ordinal(p.rang, 'er')} au classement mondial</p></div><dl><div><dt>Confiance</dt><dd class="petit">${p.confiance}</dd></div><div><dt>Bilan</dt><dd class="petit">${p.bilan.join(' – ')}</dd></div></dl></header>`,
    corps: h`<div class="grille"><div class="c8">${
      m
        ? affiche(s, m, {
            actions: bouton(m.date === s.date ? 'Jouer' : 'Préparer', {
              href: lien(`match/${m.id}`),
              icone: m.date === s.date ? 'faFutbol' : 'faChessBoard',
              genre: 'fort',
            }),
          })
        : carte(null, vide('faCalendarCheck', 'Aucun match à venir.'))
    }${suite.length ? carte('Ensuite', h`<div class="liste-matchs">${suite.map((x) => ligneMatch(s, x))}</div>`, { ic: 'faCalendarDays', action: lienCarte('Calendrier', lien('calendrier')) }) : ''}</div><div class="c4">${
      r
        ? carte(
            r.objet,
            h`<p>${p.liste ? puce('Liste envoyée', 'bon', 'faCheck') : puce(`Liste avant le ${date(r.limite)}`, 'moyen', 'faClipboardList')}</p>${bouton(p.liste ? 'Modifier la liste' : 'Faire la liste', { href: lien('selection?onglet=liste'), genre: 'fort' })}`,
            { ic: 'faFlag' },
          )
        : ''
    }${
      s.international.journal().length
        ? carte(
            'Actualité des sélections',
            h`<ul class="simple">${s.international
              .journal()
              .slice(0, 6)
              .map((f) => h`<li><time>${date(f.date, 'courte')}</time><span>${f.texte}</span></li>`)}</ul>`,
            { ic: 'faEarthEurope', action: lienCarte('Histoire', lien('selections?onglet=histoire')) },
          )
        : ''
    }</div><div class="c12">${matchsDuJour(s)}</div></div>`,
  };
}
function sansClub(ctx) {
  const { s } = ctx;
  return {
    titre: 'Quartier général',
    entete: h`<header class="bandeau-club">${trace()}${avatar(s.manager, 72)}<div><h1 tabindex="-1">${s.manager.nom}</h1><p>${puce('Sans club', 'accent')} Saison ${s.saison}</p></div></header>`,
    corps: h`${s.pro ? encartDiplome(s.pro) : ''}${discussions(s)}<div class="grille">
      <div class="c8">${carte('Clubs à la recherche d’un entraîneur', postesOuverts(s), { ic: 'faBriefcase', action: lienCarte(s.pro ? 'Emplois et discussions' : 'Messagerie', lien(s.pro ? 'emplois' : 'messagerie')) })}</div>
      <div class="c4">${carte('Votre profil', h`<dl class="fiche"><div><dt>Nationalité</dt><dd>${drapeau(s.manager.nationalite)}</dd></div><div><dt>Âge</dt><dd>${s.manager.age} ans</dd></div><div><dt>Date</dt><dd>${date(s.date)}</dd></div>${s.pro && h`<div><dt>Solde personnel</dt><dd>${argent(s.pro.compte.solde)}</dd></div><div><dt>Autonomie</dt><dd>${s.pro.compte.autonomie === null ? 'Solde stable' : pluriel(s.pro.compte.autonomie, 'mois', 'mois')}</dd></div>`}</dl>`, { ic: 'faIdCard', action: lienCarte(s.pro ? 'Espace professionnel' : 'Profil', lien(s.pro ? 'professionnel' : 'manager')) })}</div>
      <div class="c8"><a class="carte amical-carte" href="${lien('amical')}"><span class="nations">${drapeau('FRA', 54)}${drapeau('BRE', 54)}</span><span><b>Match amical France – Brésil</b><small>Onze contre onze, en direct. Deux clubs peuvent aussi être choisis sur le terrain.</small></span>${icone('faArrowRight')}</a></div>
      <div class="c4">${carte('Préparer votre tactique', h`<p>Vous pouvez déjà choisir une formation et enregistrer vos consignes.</p>${bouton('Ouvrir la tactique', { href: lien('tactique'), icone: 'faChessBoard' })}`)}</div>
    </div>`,
    actions: { postuler: postuler(ctx) },
  };
}
