/** Personnel et académie. Dans une carrière, le manager recrute son staff et peut s'en séparer. */
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { date, euros, nombre, salaire } from '../noyau/format.js';
import { avatar, drapeau, nomPays, trace } from '../composants/dessins.js';
import {
  bouton,
  carte,
  vide,
  onglets,
  ongletActif,
  panneau,
  jauge,
  fiche,
  tableau,
  choix,
  filtres,
  nomClub,
  chiffre,
} from '../composants/elements.js';
import { COLONNES, attrsJoueur, filtrePoste, auPoste } from './effectif.js';

const ONGLETS = [
  ['staff', 'Staff'],
  ['recruteurs', 'Recruteurs'],
  ['academie', 'Académie'],
];
const GROUPES = {
  adjoints: 'Adjoints',
  preparateurs: 'Préparateurs',
  medical: 'Médical',
  administratif: 'Administratif',
  recruteurs: 'Recruteurs',
};
const carteStaff = (p) =>
  h`<a class="carte staff" href="${lien('staff/' + p.id)}">${avatar(p, 60)}<div><b>${p.nom}</b><small>${p.fonction}</small></div><div class="staff-notes">${Object.entries(
    p.competences,
  )
    .slice(0, 2)
    .map(([k, v]) => jauge(k, v))}</div></a>`;
/** Poste vacant et ses candidats. */
const poste = (s, x) =>
  carte(
    `Poste à pourvoir : ${x.nom.toLowerCase()}`,
    x.candidats.length
      ? h`<ul class="candidats">${x.candidats.map(
          (p) =>
            h`<li>${avatar(p, 48)}<div><b>${p.nom}</b><small>${p.age} ans · ${nomPays(p.nationalite)}</small><small>${salaire(p.contrat.salaire)}</small></div><div class="staff-notes">${Object.entries(p.competences).map(([k, v]) => jauge(k, v))}</div>${bouton('Embaucher', { action: 'embaucher', id: p.id, genre: 'fort', raison: s.refus('embaucher', { id: p.id }) })}</li>`,
        )}</ul>`
      : vide('faPeopleGroup', 'Aucun candidat ce mois-ci.', null, 'De nouveaux profils arrivent chaque mois.'),
    { sous: x.role },
  );
export function personnel(ctx) {
  const { s, q } = ctx,
    o = ongletActif(ctx, ONGLETS),
    C = COLONNES(s);
  const groupe = (g) => s.staff.filter((p) => p.groupe === g);
  const vues = {
    staff: () =>
      s.staff.length || s.postesLibres?.length
        ? h`${s.finances?.staff && h`<p class="doux">Coût du staff : ${salaire(s.finances.staff.cout)}, pour un plafond de ${salaire(s.finances.staff.plafond)}. Pour changer quelqu’un, ouvrez sa fiche, puis choisissez parmi les candidats du mois.</p>`}${(s.postesLibres ?? []).map((x) => poste(s, x))}${Object.keys(
            GROUPES,
          )
            .filter((g) => g !== 'recruteurs' && groupe(g).length)
            .map(
              (g) =>
                h`<h2 class="titre-groupe">${GROUPES[g]}</h2><div class="grille-staff">${groupe(g).map(carteStaff)}</div>`,
            )}`
        : vide('faPeopleGroup', 'Aucun membre du staff.', null, 'Le club présentera son équipe ici.'),
    recruteurs: () =>
      groupe('recruteurs').length
        ? h`<div class="grille-staff">${groupe('recruteurs').map(carteStaff)}</div><p class="doux">Le club décide de leurs missions. Leurs observations sont dans <a href="${lien('transferts?onglet=rapports')}">les rapports</a>.</p>`
        : vide('faBinoculars', 'Aucun recruteur.'),
    academie: () => {
      if (!s.academie.length) return vide('faSeedling', 'Aucun jeune à l’académie.');
      const l = s.academie.filter((j) => auPoste(j, q.poste) && (!q.age || j.age === +q.age)),
        prog = {
          id: 'prog',
          nom: 'Progrès',
          titre: 'Écart moyen des attributs depuis la saison passée',
          num: true,
          val: gain,
          rendu: (j) => (gain(j) === null ? '–' : `${gain(j) > 0 ? '+' : ''}${nombre(gain(j), 1)}`),
        };
      function gain(j) {
        const e = s.evolution(j.id);
        return e?.saisons.length > 1
          ? ['technique', 'physique', 'mental'].reduce((t, k) => t + e[k].at(-1) - e[k].at(-2), 0) / 3
          : null;
      }
      return h`<div class="chiffres quatre">${chiffre('Jeunes joueurs', s.academie.length)}${chiffre('Âge moyen', s.academie.reduce((t, j) => t + j.age, 0) / s.academie.length, { dec: 1, suffixe: ' ans' })}${chiffre('Nationalités', new Set(s.academie.map((j) => j.nationalite)).size)}${chiffre('Blessés', s.academie.filter((j) => j.blessure).length)}</div>${filtres(filtrePoste(q), choix('age', [['', 'Tous'], ...[...new Set(s.academie.map((j) => j.age))].sort().map((a) => [a, `${a} ans`])], q.age, 'Âge'))}${tableau(ctx, [C.joueur, C.poste, C.age, C.nat, C.condition, prog, C.menu], l, { defaut: 'age:desc', attrsLigne: attrsJoueur, legende: 'Académie' })}`;
    },
  };
  return {
    titre: 'Personnel & Académie',
    corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`,
    actions: {
      embaucher: async (b) => {
        const p = s.postesLibres.flatMap((x) => x.candidats).find((x) => x.id === b.dataset.id);
        if (
          !p ||
          !(await ctx.confirmer({
            titre: `Embaucher ${p.nom} ?`,
            texte: `${p.fonction}, ${salaire(p.contrat.salaire)}, contrat jusqu’au ${date(p.contrat.fin)}.`,
            oui: 'Embaucher',
          }))
        )
          return;
        await ctx.agir('embaucher', { id: p.id });
        ctx.avis(`${p.nom} rejoint le staff`);
        ctx.redessiner();
      },
    },
  };
}
const FICHE = [
  ['presentation', 'Présentation'],
  ['competences', 'Compétences'],
  ['contrat', 'Contrat'],
  ['historique', 'Historique'],
];
export function staff(ctx) {
  const { s } = ctx,
    p = s.staff.find((x) => x.id === ctx.id);
  if (!p) return null;
  const o = ongletActif(ctx, FICHE),
    c = s.club(p.clubId),
    /* l'aperçu se consulte seulement */
    separable = p.indemnite !== undefined;
  const vues = {
    presentation: () =>
      fiche([
        ['Fonction', p.fonction],
        ['Club', nomClub(c)],
        ['Âge', `${p.age} ans`],
        ['Nationalité', nomPays(p.nationalite)],
        ...(p.role ? [['Effet', p.role]] : []),
      ]),
    competences: () => h`${Object.entries(p.competences).map(([k, v]) => jauge(k, v))}`,
    contrat: () =>
      fiche([
        ['Salaire', salaire(p.contrat.salaire)],
        ['Début', date(p.contrat.debut)],
        ['Fin', date(p.contrat.fin)],
        ...(separable ? [['Indemnité de départ', euros(p.indemnite)]] : []),
      ]),
    historique: () =>
      p.parcours?.length
        ? h`<ul class="simple">${p.parcours.map((x) => h`<li><time>${x.annees}</time><span>${x.poste}, ${x.lieu}</span></li>`)}</ul>`
        : vide('faClockRotateLeft', 'Aucun parcours connu.'),
  };
  return {
    titre: p.nom,
    fil: [['Personnel & Académie', p.groupe === 'recruteurs' ? 'personnel?onglet=recruteurs' : 'personnel']],
    entete: h`<header class="bandeau-club">${trace()}${avatar(p, 88)}<div><h1 tabindex="-1">${p.nom}</h1><p>${drapeau(p.nationalite)} ${p.fonction} · ${c?.nom ?? 'Sans club'}</p></div></header>`,
    corps: h`${onglets(FICHE, o)}${panneau(h`<div class="pile etroite">${carte(FICHE.find(([k]) => k === o)[1], vues[o]())}${separable && bouton('Se séparer', { action: 'separer', id: p.id, icone: 'faUserMinus', raison: s.refus('separer', { id: p.id }) })}</div>`, o)}`,
    actions: {
      separer: async () => {
        const accord = await ctx.confirmer({
          titre: `Se séparer de ${p.nom} ?`,
          texte: `Une indemnité de ${euros(p.indemnite)} sera versée. Le poste restera vacant jusqu’à une embauche.`,
          oui: 'Se séparer',
          danger: true,
        });
        if (!accord) return;
        await ctx.agir('separer', { id: p.id });
        ctx.avis(`${p.nom} quitte le staff`);
        ctx.remplacer('personnel');
      },
    },
  };
}
