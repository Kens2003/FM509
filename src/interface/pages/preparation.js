/** Préparation : le manager choisit le programme de la semaine, le staff s'occupe du reste. */
import { brut, h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, JOURS, jourSemaine, majuscule, pluriel, signe, ecartJours, ans } from '../noyau/format.js';
import {
  bouton,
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
  puce,
} from '../composants/elements.js';
import { filtrePoste, auPoste } from './effectif.js';
import { evolution, gravite, plage, travailler } from './joueur.js';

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
/** Programme de la semaine : un modèle tout prêt, ou une séance choisie pour chaque jour. */
const programme = (s) => {
  const actuel = s.programme.join();
  return carte(
    'Mon programme',
    h`<div class="rang">${s.programmes.map((p) => bouton(p.nom, { action: 'programme', id: p.id, genre: p.jours.join() === actuel ? 'fort' : '', attrs: { 'aria-pressed': String(p.jours.join() === actuel) } }))}</div><div class="programme">${s.programme.map(
      (k, i) =>
        h`<label class="champ"><span>${majuscule(JOURS_SEMAINE[i])}</span><select data-a-change="seance" data-jour="${i}">${s.seances.map((x) => h`<option value="${x.id}"${x.id === k ? brut(' selected') : ''}>${x.nom}</option>`)}</select></label>`,
    )}</div><p class="doux">La veille d’un match, le jour même et le lendemain restent réservés. Une séance forte fatigue et fait progresser le physique ; le repos rend de la condition. La répartition choisie oriente la progression de fin de saison.</p>`,
    { ic: 'faDumbbell' },
  );
};
/** Habitudes de jeu travaillées joueur par joueur. */
const individuel = (s, ef) => {
  const pris = s.enTravail.map((id) => s.joueur(id));
  return carte(
    'Travail individuel',
    h`${
      pris.length
        ? h`<ul class="simple">${pris.map((j) => {
            const { travail: w, choix: c } = s.habitudes(j.id),
              t = [...c.apprendre, ...c.oublier].find((y) => y.id === w.id);
            return h`<li>${ligneJoueur(s, j, { sous: `${w.sens === 'oublier' ? 'Corrige' : 'Travaille'} : ${t?.nom.toLowerCase() ?? 'une habitude'}` })}<small>Palier dans ${pluriel(w.semaines, 'semaine')}</small>${bouton('Changer', { action: 'habitude', id: j.id })}</li>`;
          })}</ul>`
        : h`<p class="doux">Aucun joueur ne travaille son jeu à part.</p>`
    }${ef.length > 0 && pris.length < 5 && h`<label class="champ"><span>Ajouter un joueur</span><select data-a-change="habitude"><option value="">Choisir un joueur</option>${ef.filter((j) => !pris.includes(j) && !s.refus('habitude', { joueurId: j.id })).map((j) => h`<option value="${j.id}">${j.nom} (${j.poste})</option>`)}</select></label>`}`,
    { ic: 'faDumbbell', sous: `${pris.length} sur 5` },
  );
};
const JOURS_SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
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
            ? 'Le programme de la semaine n’a pas pu être lu.'
            : 'Le staff préparera la semaine quand vous aurez un club.',
        );
  const blesses = h`${
    s.medical.length
      ? h`<div class="tableau-cadre"><table class="tableau"><thead><tr><th class="fige">Joueur</th><th>Blessure</th><th>Gravité</th><th>Depuis</th><th>Retour estimé</th><th>Récupération</th></tr></thead><tbody>${s.medical.map((x) => h`<tr data-joueur="${x.joueurId}" data-lien="${lien('joueur/' + x.joueurId + '?onglet=sante')}"><td class="fige">${ligneJoueur(s, s.joueur(x.joueurId))}</td><td>${x.type}</td><td>${jauge('', x.gravite, { texte: gravite(x.gravite)[0], ton: gravite(x.gravite)[1], cls: 'courte' })}</td><td class="nowrap">${date(x.debut, 'courte')}</td><td>${plage(x)}</td><td>${jauge('', x.progres, { texte: `${x.progres} %`, ton: 'accent', cls: 'courte' })}</td></tr>`)}</tbody></table></div>`
      : ef.length && ef.every((j) => j.condition === null)
        ? vide('faKitMedical', 'Suivi médical non disponible.')
        : vide('faHeartCircleCheck', 'Aucun blessé.')
  }`;
  const soins = () => {
    const limites = (id, actuelle) =>
        h`<select data-a-change="limite" data-id="${id}" aria-label="Minutes à la reprise"><option value="">Sans limite</option>${[15, 30].map((n) => h`<option value="${n}"${actuelle === n ? brut(' selected') : ''}>${n} min</option>`)}</select>`,
      l = s.medical.filter((x) => s.joueur(x.joueurId)?.clubId === s.clubId && x.phase),
      r = s.reprises ?? [];
    return h`${
      l.length
        ? carte(
            'Décisions de soins',
            h`<ul class="simple">${l.map((x) => h`<li>${ligneJoueur(s, s.joueur(x.joueurId), { sous: `${x.phase} · rechute : risque ${x.risque}` })}<div class="rang">${['normal', 'prudent', 'anticipe'].map((k) => bouton({ normal: 'Normal', prudent: 'Prudent', anticipe: 'Anticipé' }[k], { action: 'soin', id: `${x.joueurId}:${k}`, genre: (x.protocole ?? 'normal') === k ? 'petit fort' : 'petit', raison: k === 'anticipe' && !x.anticipable && x.protocole !== 'anticipe' ? 'Pas encore possible' : null }))}${limites(x.joueurId, x.limite)}</div></li>`)}</ul>`,
            { ic: 'faHeartPulse' },
          )
        : ''
    }${
      r.length
        ? carte(
            'En reprise',
            h`<ul class="simple">${r.map((x) => h`<li>${ligneJoueur(s, s.joueur(x.joueurId), { sous: `Jusqu’au ${date(x.jusque, 'courte')}` })}${limites(x.joueurId, x.limite)}</li>`)}</ul>`,
            { ic: 'faHeartCircleCheck' },
          )
        : ''
    }`;
  };
  const conseils = () =>
    s.rotation?.length
      ? carte(
          'Rotation conseillée',
          h`<ul class="simple">${s.rotation.map((x) => h`<li><time>${date(x.date, 'courte')}</time><span><b>${s.club(x.dom)?.nom ?? 'À désigner'} – ${s.club(x.ext)?.nom ?? 'À désigner'}</b><small>${x.menager.length ? x.menager.map((y) => `${s.joueur(y.id)?.nom ?? 'Un joueur'} (${y.raison})`).join(', ') : 'Rien à signaler'}</small></span>${puce(x.enjeu, x.enjeu === 'fort' ? 'accent' : '')}</li>`)}</ul>`,
          { ic: 'faCalendarWeek' },
        )
      : '';
  const vues = {
    ensemble: () => {
      const suivi = ef.some((j) => j.condition !== null),
        g = groupes(ef),
        p = ef
          .map((j) => [j, gain(s, j)])
          .filter(([, v]) => v > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4);
      return h`${carte('La semaine', jours(true), { ic: 'faCalendarWeek', action: lienCarte('Détail', lien('preparation?onglet=entrainement')) })}${conseils()}<div class="grille"><div class="c4">${carte('Disponibilité', suivi ? h`<ul class="groupes-court">${g.map(([n, ic, t, l]) => h`<li><i class="${t}">${icone(ic)}</i><span>${n}</span><b>${l.length}</b></li>`)}</ul>` : vide('faHeartPulse', ef.length ? 'Condition des joueurs non disponible.' : 'Aucun effectif.'), { action: lienCarte('Condition', lien('preparation?onglet=condition')) })}</div><div class="c4">${carte('En progrès', p.length ? h`<ul class="simple">${p.map(([j, v]) => h`<li>${ligneJoueur(s, j, { sous: `${ans(j)}` })}<b class="ton-bon">${signe(v, 1)}</b></li>`)}</ul>` : vide('faArrowTrendUp', 'Aucune progression mesurée.'), { sous: 'Moyenne sur 100, depuis la saison passée', action: lienCarte('Tout voir', lien('preparation?onglet=progression')) })}</div><div class="c4">${carte('Prochaine échéance', m ? h`<p class="gros-texte">${ecartJours(s.date, m.date) ? `Dans ${pluriel(ecartJours(s.date, m.date), 'jour')}` : 'Aujourd’hui'}</p><p>${s.club(m.dom).nom} – ${s.club(m.ext).nom}</p>${lienCarte('Préparer', lien('match/' + m.id))}` : vide('faCalendarDays', 'Aucun match à venir.'))}</div></div>`;
    },
    entrainement: () =>
      h`${jours(false)}${s.programme ? programme(s) : h`<p class="doux">Le staff organise les séances.</p>`}${s.enTravail && individuel(s, ef)}`,
    condition: () => {
      const l = ef.filter((j) => auPoste(j, ctx.q.poste));
      if (ef.length && ef.every((j) => j.condition === null))
        return vide('faHeartPulse', 'Condition des joueurs non disponible.');
      return ef.length
        ? h`<div class="filtres">${filtrePoste(ctx.q)}</div><div class="colonnes-dispo">${groupes(l).map(([n, ic, t, x]) => carte(n, x.length ? h`<ul class="simple">${x.sort((a, b) => a.condition - b.condition).map((j) => h`<li>${ligneJoueur(s, j, { sous: j.blessure ? `Retour vers le ${date(j.blessure.retourMin, 'courte')}` : j.poste })}${condition(j)}</li>`)}</ul>` : h`<p class="doux">Personne.</p>`, { ic, sous: String(x.length), cls: `dispo ${t}` }))}</div>`
        : vide('faHeartPulse', 'Aucun effectif à suivre.');
    },
    medical: () => h`${carte('Blessés', blesses, { ic: 'faKitMedical' })}${s.reprises && soins()}`,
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
  const choisir = async (jours) => {
    await ctx.agir('programme', { jours });
    ctx.avis('Programme enregistré');
    ctx.redessiner();
  };
  return {
    titre: 'Préparation',
    corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`,
    actions: {
      soin: async (b) => {
        const [joueurId, protocole] = b.dataset.id.split(':');
        await ctx.agir('soin', { joueurId, protocole });
        ctx.redessiner();
      },
      limite: async (c) => {
        await ctx.agir('soin', { joueurId: c.dataset.id, limite: c.value ? +c.value : null });
        ctx.redessiner();
      },
      seance: (c) => choisir(s.programme.map((k, i) => (i === +c.dataset.jour ? c.value : k))),
      habitude: async (b) => {
        const id = b.dataset.id ?? b.value;
        if (id && !(await travailler(ctx, s.joueur(id)))) ctx.redessiner();
      },
      programme: (b) => choisir(s.programmes.find((p) => p.id === b.dataset.id).jours),
    },
  };
}
