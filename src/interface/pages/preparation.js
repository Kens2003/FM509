/** Préparation : lecture seule. Le staff organise, le manager consulte. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, JOURS, jourSemaine, majuscule, pluriel, signe, ecartJours, ans } from '../noyau/format.js';
import {
  carte,
  vide,
  onglets,
  ongletActif,
  panneau,
  ligneJoueur,
  condition,
  jauge,
  indisponible,
  lienCarte,
  choix,
  filtres,
} from '../composants/elements.js';
import { filtrePoste, auPoste } from './effectif.js';
import { evolution, gravite, plage } from './joueur.js';

const ONGLETS = [
  ['ensemble', 'Vue d’ensemble'],
  ['entrainement', 'Entraînement'],
  ['condition', 'Condition'],
  ['medical', 'Centre médical'],
  ['progression', 'Progression'],
];
const INTENSITES = ['Repos', 'Légère', 'Moyenne', 'Forte'];
export const intensite = (n) =>
  h`<span class="intensite i${n}" title="Intensité : ${INTENSITES[n]}">${[1, 2, 3].map((k) => h`<i class="${k <= n ? 'plein' : ''}"></i>`)}<small>${INTENSITES[n]}</small></span>`;
const groupes = (l) => [
  ['Disponibles', 'faCheck', 'n5', l.filter((j) => !indisponible(j) && j.condition >= 80)],
  ['À surveiller', 'faEye', 'n3', l.filter((j) => !indisponible(j) && j.condition < 80 && j.condition >= 65)],
  ['Fatigués', 'faBatteryQuarter', 'n2', l.filter((j) => !indisponible(j) && j.condition < 65)],
  ['Blessés', 'faKitMedical', 'n1', l.filter(indisponible)],
];
/** Progression mesurée entre la saison passée et la saison en cours. */
const gain = (s, j) => {
  const e = s.evolution(j.id);
  if (!e || e.saisons.length < 2) return null;
  const m = (k) => (e.technique.at(k) + e.physique.at(k) + e.mental.at(k)) / 3;
  return m(-1) - m(-2);
};
export function preparation(ctx) {
  const { s } = ctx,
    o = ongletActif(ctx, ONGLETS),
    ef = s.effectif(),
    m = s.prochains(s.clubId, 1)[0];
  const jours = (court) =>
    s.semaine
      ? h`<ol class="semaine ${court ? 'courte' : ''}">${s.semaine.map((j) => {
          const c = h`<b>${majuscule(JOURS[jourSemaine(j.date)])}</b><small>${date(j.date, 'courte')}</small><span class="sem-ic">${icone(j.ic)}</span><strong>${j.type}</strong>${intensite(j.intensite)}`;
          return h`<li class="${j.date === s.date ? 'auj' : ''} t${j.intensite}">${court ? c : h`<details open><summary>${c}</summary><p>${j.detail}</p>${j.matchId && lienCarte('La rencontre', lien('rencontre/' + j.matchId))}</details>`}</li>`;
        })}</ol>`
      : vide(
          'faDumbbell',
          'Aucune séance prévue.',
          null,
          s.monClub
            ? 'Le programme du staff n’est pas encore disponible.'
            : 'Le staff préparera la semaine quand vous aurez un club.',
        );
  const blesses = h`${
    s.medical.length
      ? h`<div class="tableau-cadre"><table class="tableau"><thead><tr><th class="fige">Joueur</th><th>Blessure</th><th>Gravité</th><th>Depuis</th><th>Retour estimé</th><th>Récupération</th></tr></thead><tbody>${s.medical.map((x) => h`<tr data-joueur="${x.joueurId}" data-lien="${lien('joueur/' + x.joueurId + '?onglet=sante')}"><td class="fige">${ligneJoueur(s, s.joueur(x.joueurId))}</td><td>${x.type}</td><td>${jauge('', x.gravite, { texte: gravite(x.gravite)[0], ton: gravite(x.gravite)[1], cls: 'courte' })}</td><td class="nowrap">${date(x.debut, 'courte')}</td><td>${plage(x)}</td><td>${jauge('', x.progres, { texte: `${x.progres} %`, ton: 'accent', cls: 'courte' })}</td></tr>`)}</tbody></table></div>`
      : ef.length && ef.every((j) => j.condition === null)
        ? vide('faKitMedical', 'Suivi médical non disponible.')
        : vide('faHeartCircleCheck', 'Aucun blessé.')
  }`;
  const vues = {
    ensemble: () => {
      const suivi = ef.some((j) => j.condition !== null),
        g = groupes(ef),
        p = ef
          .map((j) => [j, gain(s, j)])
          .filter(([, v]) => v > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4);
      return h`${carte('La semaine', jours(true), { ic: 'faCalendarWeek', action: lienCarte('Détail', lien('preparation?onglet=entrainement')) })}<div class="grille"><div class="c4">${carte('Disponibilité', suivi ? h`<ul class="groupes-court">${g.map(([n, ic, t, l]) => h`<li><i class="${t}">${icone(ic)}</i><span>${n}</span><b>${l.length}</b></li>`)}</ul>` : vide('faHeartPulse', ef.length ? 'Condition des joueurs non disponible.' : 'Aucun effectif.'), { action: lienCarte('Condition', lien('preparation?onglet=condition')) })}</div><div class="c4">${carte('En progrès', p.length ? h`<ul class="simple">${p.map(([j, v]) => h`<li>${ligneJoueur(s, j, { sous: `${ans(j)}` })}<b class="ton-bon">${signe(v, 1)}</b></li>`)}</ul>` : vide('faArrowTrendUp', 'Aucune progression mesurée.'), { sous: 'Moyenne sur 100, depuis la saison passée', action: lienCarte('Tout voir', lien('preparation?onglet=progression')) })}</div><div class="c4">${carte('Prochaine échéance', m ? h`<p class="gros-texte">${ecartJours(s.date, m.date) ? `Dans ${pluriel(ecartJours(s.date, m.date), 'jour')}` : 'Aujourd’hui'}</p><p>${s.club(m.dom).nom} – ${s.club(m.ext).nom}</p>${lienCarte('Préparer', lien('match/' + m.id))}` : vide('faCalendarDays', 'Aucun match à venir.'))}</div></div>`;
    },
    entrainement: () => h`${jours(false)}<p class="doux">Le staff organise les séances. </p>`,
    condition: () => {
      const l = ef.filter((j) => auPoste(j, ctx.q.poste));
      if (ef.length && ef.every((j) => j.condition === null))
        return vide('faHeartPulse', 'Condition des joueurs non disponible.');
      return ef.length
        ? h`<div class="filtres">${filtrePoste(ctx.q)}</div><div class="colonnes-dispo">${groupes(l).map(([n, ic, t, x]) => carte(n, x.length ? h`<ul class="simple">${x.sort((a, b) => a.condition - b.condition).map((j) => h`<li>${ligneJoueur(s, j, { sous: j.blessure ? `Retour vers le ${date(j.blessure.retourMin, 'courte')}` : j.poste })}${condition(j)}</li>`)}</ul>` : h`<p class="doux">Personne.</p>`, { ic, sous: String(x.length), cls: `dispo ${t}` }))}</div>`
        : vide('faHeartPulse', 'Aucun effectif à suivre.');
    },
    medical: () => carte('Blessés', blesses, { ic: 'faKitMedical' }),
    progression: () => {
      const tous = [...ef, ...s.academie];
      if (!tous.length) return vide('faChartLine', 'Aucune progression à suivre.');
      if (!s.evolution(tous[0].id)) return vide('faChartLine', 'Aucune progression mesurée pour l’instant.');
      const l = tous
          .map((j) => [j, gain(s, j)])
          .filter(([, v]) => v !== null)
          .sort((a, b) => b[1] - a[1]),
        choisi = s.joueur(ctx.q.joueur) || l[0]?.[0] || tous[0],
        jeunes = l.filter(([j]) => j.age >= 17 && j.age <= 25).slice(0, 8);
      return h`${filtres(
        choix(
          'joueur',
          tous.map((j) => [j.id, j.nom]),
          choisi.id,
          'Joueur',
        ),
      )}<div class="grille"><div class="c8">${carte(choisi.nom, evolution(s.evolution(choisi.id)), { sous: `${ans(choisi)}, moyennes sur 100`, action: lienCarte('Fiche', lien('joueur/' + choisi.id)) })}</div><div class="c4">${carte('Jeunes en progrès', h`<ul class="simple">${jeunes.map(([j, v]) => h`<li>${ligneJoueur(s, j, { sous: `${ans(j)} · ${j.poste}` })}<b class="${v > 0 ? 'ton-bon' : ''}">${signe(v, 1)}</b></li>`)}</ul>`, { sous: '17 à 25 ans' })}</div></div>`;
    },
  };
  return { titre: 'Préparation', corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}` };
}
