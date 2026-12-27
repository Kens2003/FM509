/** Fiche joueur, la même partout. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { ABSENT, date, euros, nombre, salaire, ecartJours, ans } from '../noyau/format.js';
import { maillot, drapeau, nomPays, miniTerrain, trace, ecusson } from '../composants/dessins.js';
import {
  bouton,
  carte,
  vide,
  fiche,
  jauge,
  onglets,
  ongletActif,
  panneau,
  choix,
  filtres,
  chiffre,
  condition,
  etatJoueur,
  nomClub,
  menuJoueur,
  ligneMatch,
  puce,
} from '../composants/elements.js';
import { courbe } from '../composants/graphiques.js';
import { PRIMES_JOUEUR } from '../../carriere/clauses.js';
import { STATUTS } from '../../carriere/joueurs.js';
import { INTERETS } from './transferts.js';
import { POSTES, LIEUX } from '../tactique/formations.js';
import { aptitude } from '../tactique/composition.js';
import { FAMILLES, INTENSITES } from '../../tactique/traits.js';
import { NOMS_MOY } from '../../donnees/services/calculMoyenne.js';

const ONGLETS = [
  ['presentation', 'Présentation'],
  ['statistiques', 'Statistiques'],
  ['carriere', 'Carrière'],
  ['contrat', 'Contrat'],
  ['sante', 'Santé'],
  ['historique', 'Historique'],
];
export function joueur(ctx) {
  const { s } = ctx,
    j = s.joueur(ctx.id);
  if (!j) return null;
  const c = s.club(j.clubId),
    mien = j.clubId === s.clubId && s.clubId !== null,
    o = ongletActif(ctx, ONGLETS),
    offre = s.refus('offre', { joueurId: j.id }),
    vu = s.observation?.(j.id),
    enPretAilleurs = Boolean(j.enPret && j.proprietaireId === s.clubId && s.clubId);
  const actions = h`${bouton('Comparer', { href: lien('comparer/' + j.id), icone: 'faCodeCompare' })}${mien ? (j.jeune ? '' : bouton(j.surListe ? 'Retirer de la liste' : 'Liste des transferts', { action: 'listeTransferts', id: j.id, icone: 'faTag', raison: s.refus('liste', { joueurId: j.id }) })) : bouton('Faire une offre', { href: lien('proposer/' + j.id), icone: 'faHandshake', genre: 'fort', raison: offre })}${vu ? bouton(vu.suivi ? 'Ne plus suivre' : 'Suivre', { action: 'suivre', id: j.id, icone: 'faBinoculars', raison: vu.suivi ? null : s.refus('suivre', { joueurId: j.id }) }) : ''}${mien && !j.jeune && s.destinations ? bouton('Prêter', { action: 'preter', id: j.id, icone: 'faPlane', raison: s.refus('pret', { joueurId: j.id }) }) : ''}${enPretAilleurs ? bouton('Rappeler de prêt', { action: 'rappeler', id: j.id, icone: 'faRotateLeft', raison: s.refus('rappel', { joueurId: j.id }) }) : ''}${menuJoueur(j)}`;
  return {
    titre: j.nom,
    fil: mien
      ? [j.jeune ? ['Académie', 'personnel?onglet=academie'] : ['Effectif', 'effectif']]
      : c
        ? [[c.nom, 'club/' + c.id]]
        : [['Transferts', 'transferts']],
    entete: h`<header class="tete-joueur" data-joueur="${j.id}" style="--club:${c?.tenue?.principale ?? '#ddd'}">${trace()}${maillot(c?.tenue, j.numero, { taille: 124, titre: `Maillot numéro ${j.numero}` })}<div class="tj-id"><h1 tabindex="-1">${j.nom}</h1><p>${nomClub(c)}<span>${drapeau(j.nationalite)} ${nomPays(j.nationalite)}</span><span>${ans(j)}</span></p><p>${puce(POSTES[j.poste], 'accent')}${(j.autresPostes || []).map((p) => puce(POSTES[p]))}${(j.condition !== null || j.enPret) && etatJoueur(s, j)}${j.surListe && puce('Sur la liste des transferts', 'moyen', 'faTag')}</p></div><dl class="tj-cles"><div class="tj-moy"><dt><abbr title="Note générale sur 100, au poste naturel">MOY</abbr></dt><dd>${j.moy ?? ABSENT}</dd></div><div><dt>Valeur</dt><dd>${euros(j.valeur)}</dd></div><div><dt>Contrat</dt><dd>${j.contrat?.fin ? `Juin ${j.contrat.fin.slice(0, 4)}` : ABSENT}</dd></div><div><dt>Condition</dt><dd>${condition(j)}</dd></div></dl><div class="tj-actions">${actions}</div>${
      j.moyennes &&
      h`<ul class="tj-moyennes" aria-label="Moyennes sur 100">${Object.entries(NOMS_MOY)
        .filter(([k]) => k in j.moyennes)
        .map(([k, n]) => h`<li><abbr title="${n}">${k}</abbr><b>${j.moyennes[k] ?? '–'}</b></li>`)}</ul>`
    }</header>`,
    corps: h`${onglets(ONGLETS, o)}${panneau(VUES[o](ctx, s, j, c, mien), o)}`,
    actions: {
      suivre: async () => {
        await ctx.agir('suivre', { joueurId: j.id });
        ctx.avis(s.observation(j.id).suivi ? 'Nos recruteurs vont observer ses matchs' : 'Suivi arrêté');
        ctx.redessiner();
      },
      habitude: () => travailler(ctx, j),
      preter: () => preter(ctx, j),
      rappeler: async () => {
        if (
          !(await ctx.confirmer({
            titre: 'Rappeler le joueur',
            texte: `${j.nom} revient au club dès aujourd’hui.`,
            oui: 'Rappeler',
          }))
        )
          return;
        await ctx.agir('rappel', { joueurId: j.id });
        ctx.avis(`${j.nom} est de retour`);
        ctx.redessiner();
      },
    },
  };
}
/** Clubs prêts à l'accueillir aujourd'hui, avec le rôle qu'ils lui donnent. */
export async function preter(ctx, j) {
  const { s } = ctx,
    l = s.destinations(j.id);
  if (!l.length) return ctx.avis('Aucun club ne lui offre assez de temps de jeu pour le moment.');
  const choisi = await ctx.fenetre({
    titre: `Prêter ${j.nom}`,
    corps: h`<p>Ces clubs lui promettent du temps de jeu jusqu’en juin. Son salaire est partagé.</p><ul class="simple">${l.map((x) => h`<li>${nomClub(s.club(x.clubId))}<small>${STATUTS.find((y) => y.cle === x.statut)?.nom}</small></li>`)}</ul>`,
    boutons: [
      { id: 'non', nom: 'Annuler' },
      ...l.map((x) => ({ id: x.clubId, nom: s.club(x.clubId).court, genre: x === l[0] ? 'fort' : '' })),
    ],
  });
  if (!l.some((x) => x.clubId === choisi)) return;
  await ctx.agir('pret', { joueurId: j.id, clubId: choisi });
  ctx.avis(`${j.nom} est prêté à ${s.club(choisi).nom}`);
  ctx.redessiner();
}
export const attributs = (j) =>
  h`<div class="attributs">${[
    ['gardien', 'Gardien'],
    ['technique', 'Technique'],
    ['physique', 'Physique'],
    ['mental', 'Mental'],
  ]
    .filter(([g]) => g !== 'gardien' || j.attributs?.gardien)
    .map(
      ([g, n]) =>
        h`<details class="carte repliable" open><summary>${n}${icone('faChevronDown')}</summary><div class="carte-corps">${Object.entries(j.attributs?.[g] || {}).map(([k, v]) => jauge(k, v))}</div></details>`,
    )}</div><ul class="echelle" aria-label="Échelle des attributs, sur 100">${[
    ['n1', '0 – 34'],
    ['n2', '35 – 49'],
    ['n3', '50 – 64'],
    ['n4', '65 – 79'],
    ['n5', '80 – 100'],
  ].map(([c, t]) => h`<li><i class="${c}"></i>${t}</li>`)}</ul>`;
const VUES = {
  presentation: (ctx, s, j) =>
    h`<div class="grille"><div class="c8">${attributs(j)}</div><div class="c4">${profil(s, j)}${carte(
      'Postes',
      h`${miniTerrain(
        Object.entries(LIEUX).map(([p, [x, y]]) => {
          const a = aptitude(j, p);
          return {
            x,
            y,
            texte: p,
            r: 5.4,
            cls: a === 100 ? 'naturel' : a >= 85 ? 'secondaire' : a >= 60 ? 'possible' : 'faible',
          };
        }),
        { titre: `Postes de ${j.nom}`, cls: 'postes' },
      )}<ul class="legende-postes"><li><i class="naturel"></i>Principal</li><li><i class="secondaire"></i>Secondaire</li><li><i class="possible"></i>Dépannage</li></ul>`,
    )}${carte(
      'Identité',
      fiche([
        ['Naissance', j.naissance ? date(j.naissance) : null],
        ['Taille', j.taille ? `${j.taille} cm` : null],
        ['Pied', j.pied],
        ['Numéro', j.numero],
      ]),
    )}</div></div>${s.mode === 'carriere' && h`<p class="doux">Notes, valeur et salaire estimés par le jeu, sans lien avec le joueur.</p>`}`,
  statistiques(ctx, s, j) {
    const comps = s.competitionsDe(j.clubId),
      passe =
        ctx.q.saison && ctx.q.saison !== s.saison ? s.saisonsJoueur(j.id).find((x) => x.saison === ctx.q.saison) : null,
      st = passe || s.statsJoueur(j.id, { comp: ctx.q.comp }),
      l = passe ? [] : (s.matchsJoueur?.(j.id) || []).filter((y) => !ctx.q.comp || y.m.comp === ctx.q.comp);
    return h`${filtres(choix('saison', [[s.saison, s.saison], ...s.saisonsJoueur(j.id).map((x) => [x.saison, x.saison])], ctx.q.saison || s.saison, 'Saison'), !passe && choix('comp', [['', 'Toutes'], ...comps.map((c) => [c.id, c.nom])], ctx.q.comp, 'Compétition'))}${
      st
        ? h`<div class="chiffres">${chiffre('Matchs', st.matchs)}${chiffre('Minutes', st.minutes)}${chiffre('Buts', st.buts)}${chiffre('Passes décisives', st.passes)}${chiffre('Note moyenne', st.note, { dec: 2, ton: 'accent' })}${chiffre('Cartons jaunes', st.jaunes)}</div>${
            l.length > 1
              ? h`<div class="grille"><div class="c7">${carte(
                  'Notes match après match',
                  courbe(
                    l.map((y) => date(y.m.date, 'courte')),
                    [{ nom: 'Note', valeurs: l.map((y) => y.x.note) }],
                    { titre: `Notes de ${j.nom}`, dec: 1, min: 4, max: 10 },
                  ),
                )}</div><div class="c5">${carte(
                  'Derniers matchs',
                  h`<ul class="simple">${l
                    .slice(-6)
                    .reverse()
                    .map((y) => h`<li>${ligneMatch(s, y.m)}<b class="note">${nombre(y.x.note, 1)}</b></li>`)}</ul>`,
                )}</div></div>`
              : ''
          }`
        : vide('faChartSimple', 'Aucun match joué dans ce périmètre.')
    }`;
  },
  carriere(ctx, s, j, c) {
    const st = s.statsJoueur(j.id),
      l = [
        ...(c
          ? [
              {
                saison: s.saison,
                clubId: j.clubId,
                matchs: st?.matchs ?? 0,
                buts: st?.buts ?? 0,
                passes: st?.passes ?? 0,
                note: st?.note ?? null,
              },
            ]
          : []),
        ...s.saisonsJoueur(j.id),
      ],
      e = s.evolution(j.id);
    return h`<div class="grille"><div class="c6">${carte('Saisons', h`<div class="tableau-cadre"><table class="tableau"><thead><tr><th>Saison</th><th>Club</th><th class="num">Matchs</th><th class="num">Buts</th><th class="num">Passes d.</th><th class="num">Note</th></tr></thead><tbody>${l.map((x) => h`<tr><td class="nowrap">${x.saison}</td><td>${x.clubNom ? x.clubNom : nomClub(s.club(x.clubId), { court: true })}</td><td class="num">${x.matchs ?? '–'}</td><td class="num">${x.buts ?? '–'}</td><td class="num">${x.passes ?? '–'}</td><td class="num">${x.note === null ? '–' : nombre(x.note, 2)}</td></tr>`)}</tbody></table></div>`)}</div><div class="c6">${carte('Évolution des attributs', e ? evolution(e) : vide('faChartLine', 'Aucune évolution enregistrée.'), { sous: 'Moyennes sur 100' })}</div></div>`;
  },
  contrat(ctx, s, j, c, mien) {
    if (!j.contrat) return vide('faFileSignature', 'Aucun contrat connu.');
    const reste = j.contrat.fin ? ecartJours(s.date, j.contrat.fin) : Infinity,
      clause = (v) => (v === undefined ? ABSENT : v ? euros(v) : 'Aucune');
    return h`<div class="grille"><div class="c7">${carte(
      'Contrat actuel',
      h`${fiche([
        ['Club', nomClub(c)],
        ...(j.enPret ? [['Prêté par', nomClub(s.club(j.proprietaireId))]] : []),
        ['Salaire', salaire(j.contrat.salaire)],
        ['Début', date(j.contrat.debut)],
        ['Fin', date(j.contrat.fin)],
        ...(j.pret
          ? [
              ['Fin du prêt', date(j.pret.fin)],
              [
                'Option d’achat',
                j.pret.option
                  ? `${euros(j.pret.option)}${j.pret.obligation ? (j.pret.condition ? `, obligatoire après ${j.pret.condition} matchs (${j.pret.joues} joués)` : ', obligatoire') : ''}`
                  : 'Aucune',
              ],
            ]
          : []),
        ['Prime de match', clause(j.contrat.prime)],
        ...Object.entries(j.contrat.primes ?? {}).map(([k, v]) => [PRIMES_JOUEUR[k], euros(v)]),
        ['Clause de départ', clause(j.contrat.liberation)],
      ])}${reste < 200 && h`<p class="alerte">${icone('faTriangleExclamation')}Le contrat se termine dans ${reste} jours.</p>`}`,
    )}${tempsDeJeu(s, j)}</div>${mien && !j.jeune && h`<div class="c5">${carte('Prolongation', h`<p>Proposez un nouveau salaire annuel et une nouvelle durée.</p>${bouton('Négocier', { href: lien('contrat/' + j.id), genre: 'fort', icone: 'faFileSignature', raison: s.refus('contrat', { joueurId: j.id }) })}`)}</div>`}</div>`;
  },
  sante(ctx, s, j) {
    const m = s.medical.find((x) => x.joueurId === j.id);
    return h`<div class="grille"><div class="c5">${carte('Condition physique', j.condition === null ? vide('faHeartPulse', ABSENT) : h`${jauge('Condition', j.condition, { texte: `${j.condition} %` })}<p class="doux">${j.blessure ? 'Indisponible jusqu’à la fin des soins.' : j.condition >= 80 ? 'Prêt à jouer.' : j.condition >= 65 ? 'Fatigue modérée.' : 'Très fatigué, repos conseillé.'}</p>`)}</div><div class="c7">${carte(
      'Blessure',
      j.blessure
        ? h`${fiche([
            ['Type', j.blessure.type],
            ['Depuis', date(j.blessure.debut)],
            ['Retour estimé', plage(j.blessure)],
          ])}${m ? h`${jauge('Récupération', m.progres, { texte: `${m.progres} %`, ton: 'accent' })}${jauge('Gravité', j.blessure.gravite, { texte: gravite(j.blessure.gravite)[0], ton: gravite(j.blessure.gravite)[1] })}` : ''}`
        : j.condition === null
          ? vide('faKitMedical', 'Suivi médical non disponible.')
          : vide('faHeartCircleCheck', 'Aucune blessure en cours.'),
    )}</div></div>`;
  },
  historique(ctx, s, j) {
    const t = s.transferts.filter((x) => x.joueurId === j.id),
      passees = s.saisonsJoueur(j.id) || [];
    // Les changements de club des saisons passées, quand le mouvement lui-même n'est pas enregistré.
    if (!t.length)
      passees.forEach((x, k) => {
        const avant = passees[k + 1];
        if (avant && avant.clubId !== x.clubId && !t.some((y) => y.date.slice(0, 4) === x.saison.slice(0, 4)))
          t.push({ date: `${x.saison.slice(0, 4)}-07-01`, de: avant.clubId, vers: x.clubId, type: 'Transfert' });
      });
    const distinctions = [...(s.prixDuJoueur?.(j.id) ?? []), ...(j.distinctions ?? [])];
    return h`<div class="grille"><div class="c7">${carte('Transferts', t.length ? h`<ul class="simple">${[...t].sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => h`<li><time>${date(x.date)}</time><span class="de-vers">${ecusson(s.club(x.de), 24)}${s.club(x.de)?.court ?? 'Non connu'}${icone('faArrowRight')}${ecusson(s.club(x.vers), 24)}${s.club(x.vers)?.court ?? 'Non connu'}</span><b>${x.montant ? euros(x.montant) : x.type}</b></li>`)}</ul>` : vide('faRightLeft', 'Aucun transfert enregistré.'))}</div><div class="c5">${carte('Distinctions', distinctions.length ? h`<ul class="simple">${distinctions.map((d) => h`<li>${icone('faMedal')}<span>${d.nom}</span><small>${d.saison}</small></li>`)}</ul>` : vide('faMedal', 'Aucune distinction.'))}</div></div>`;
  },
};
/** Traits de comportement par famille : trois points disent à quelle fréquence. */
const traitsGroupes = (l) =>
  h`${Object.entries(FAMILLES)
    .map(([k, nom]) => [nom, l.filter((t) => t.famille === k)])
    .filter(([, t]) => t.length)
    .map(
      ([nom, t]) =>
        h`<h3 class="trait-famille">${nom}</h3><ul class="traits">${t.map((y) => h`<li>${y.nom}<span class="trait-force" role="img" aria-label="${INTENSITES[y.niveau]}" title="${INTENSITES[y.niveau]}">${[1, 2, 3].map((n) => h`<i class="${n <= y.niveau ? 'plein' : ''}"></i>`)}</span></li>`)}</ul>`,
    )}`;
function caracteristiques(s, j) {
  const x = s.habitudes?.(j.id);
  if (!x) return '';
  const w = x.travail && nomTrait(x, x.travail.id);
  return h`${x.liste.length ? traitsGroupes(x.liste) : h`<p class="doux">Jeu simple, sans habitude marquée.</p>`}${w && h`<p class="alerte info">${icone('faDumbbell')}<span>${x.travail.sens === 'oublier' ? 'Il corrige' : 'Il travaille'} : ${w.toLowerCase()}. Prochain palier dans ${x.travail.semaines} semaine${x.travail.semaines > 1 ? 's' : ''} environ.</span></p>`}${x.choix && bouton(w ? 'Changer le travail' : 'Travailler une habitude', { action: 'habitude', id: j.id, icone: 'faDumbbell', raison: s.refus('habitude', { joueurId: j.id }) })}`;
}
const nomTrait = (x, id) => [...x.choix.apprendre, ...x.choix.oublier].find((t) => t.id === id)?.nom ?? 'habitude';
/** Choix du travail individuel. Rend vrai si quelque chose a changé. */
export async function travailler(ctx, j) {
  const { s } = ctx,
    x = s.habitudes(j.id),
    options = (l) =>
      Object.entries(FAMILLES)
        .map(([k, nom]) => [nom, l.filter((t) => t.famille === k)])
        .filter(([, t]) => t.length)
        .map(
          ([nom, t]) =>
            h`<optgroup label="${nom}">${t.map((y) => h`<option value="${y.id}">${y.nom}${y.niveau ? ` (${INTENSITES[y.niveau].toLowerCase()})` : ''}</option>`)}</optgroup>`,
        );
  let choix = null;
  const r = await ctx.fenetre({
    titre: `Travail individuel de ${j.court}`,
    corps: h`<p>Une habitude s’installe ou s’efface en quelques mois. L’âge, le caractère et l’adjoint comptent.</p><label class="champ"><span>Installer ou renforcer</span><select name="apprendre"><option value="">Rien</option>${options(x.choix.apprendre)}</select></label>${x.choix.oublier.length > 0 && h`<label class="champ"><span>Ou réduire une habitude</span><select name="oublier"><option value="">Rien</option>${options(x.choix.oublier)}</select></label>`}`,
    boutons: [
      { id: 'non', nom: 'Annuler' },
      ...(x.travail ? [{ id: 'arreter', nom: 'Arrêter le travail' }] : []),
      { id: 'oui', nom: 'Commencer', genre: 'fort' },
    ],
    monter(d) {
      const l = [...d.querySelectorAll('select')];
      l.forEach((a) => a.addEventListener('change', () => a.value && l.forEach((b) => b !== a && (b.value = ''))));
    },
    async surAction(id, d) {
      if (id === 'non') return true;
      const a = d.querySelector('[name=apprendre]').value,
        o = d.querySelector('[name=oublier]')?.value;
      if (id === 'oui' && !a && !o) throw new Error('Choisissez une habitude.');
      choix = id === 'arreter' ? {} : { id: a || o, sens: a ? 'apprendre' : 'oublier' };
      await ctx.agir('habitude', { joueurId: j.id, ...choix });
      return true;
    },
  });
  if (!choix || !r) return false;
  ctx.avis(choix.id ? 'Le travail individuel commence lundi' : 'Travail individuel arrêté');
  ctx.redessiner();
  return true;
}
/** Rôle et habitudes déduits des qualités, puis ce que savent nos recruteurs. */
const profil = (s, j) => {
  const x = s.signature?.(j.id),
    vu = s.observation?.(j.id),
    avis = vu && s.interet(j.id);
  return h`${x && carte('Son jeu', h`<p class="gros-texte">${x.role}</p>${caracteristiques(s, j)}`)}${
    vu &&
    carte(
      'Recrutement',
      fiche([
        ['Observation', `${vu.nom}${vu.vus ? `, ${vu.vus} ${vu.vus > 1 ? 'matchs vus' : 'match vu'}` : ''}`],
        ['Prix probable', vu.prix ? `${euros(vu.prix[0])} à ${euros(vu.prix[1])}` : 'Joueur sans club'],
        ['Intérêt', puce(...INTERETS[avis.etat])],
        ['Raison', avis.motif],
      ]),
    )
  }`;
};
/** Minutes promises et minutes jouées depuis l'arrivée ou le début de saison, avec la raison des absences. */
function tempsDeJeu(s, j) {
  const r = STATUTS.find((x) => x.cle === j.contrat?.statutId);
  if (!r) return '';
  const total = (j.matchsClub ?? 0) * 90,
    part = total ? Math.min(100, Math.round((100 * j.minutesClub) / total)) : null,
    promis = Math.round(r.part * 100),
    devant = s.effectif(j.clubId).filter((x) => x.id !== j.id && x.poste === j.poste && x.moy > j.moy).length,
    raison = j.blessure
      ? 'Il est blessé.'
      : j.suspendu
        ? 'Il est suspendu.'
        : j.condition < 65
          ? 'Il manque de fraîcheur.'
          : devant
            ? `${pluriel(devant, 'coéquipier mieux noté', 'coéquipiers mieux notés')} à son poste.`
            : 'Le système ou la rotation l’écarte.';
  return carte(
    'Temps de jeu',
    h`<p class="gros-texte">${r.nom}</p>${jauge('Minutes promises', promis, { texte: `${promis} %` })}${part === null ? h`<p class="doux">Aucun match joué par le club depuis son arrivée.</p>` : h`${jauge('Minutes jouées', part, { texte: `${part} %`, ton: part >= promis - 10 ? 'n5' : 'n2' })}${part < promis - 10 && h`<p>${raison}</p>`}`}`,
  );
}
export const gravite = (g) =>
  g < 25 ? ['Légère', 'n5'] : g < 50 ? ['Modérée', 'n3'] : g < 75 ? ['Sérieuse', 'n2'] : ['Grave', 'n1'];
export function plage(b) {
  const a = Math.max(1, ecartJours(b.debut, b.retourMin)),
    z = ecartJours(b.debut, b.retourMax);
  const t =
    z <= 14
      ? `${a} à ${z} jours`
      : z <= 70
        ? `${Math.round(a / 7)} à ${Math.round(z / 7)} semaines`
        : `${Math.round(a / 30)} à ${Math.round(z / 30)} mois`;
  return `${t}, entre le ${date(b.retourMin, 'courte')} et le ${date(b.retourMax, 'courte')}`;
}
export const evolution = (e) => {
  const v = [...e.technique, ...e.physique, ...e.mental],
    min = Math.floor(Math.min(...v) / 5) * 5,
    max = Math.ceil(Math.max(...v) / 5) * 5;
  return h`<div class="trois-courbes">${[
    ['technique', 'Technique'],
    ['physique', 'Physique'],
    ['mental', 'Mental'],
  ].map(
    ([k, n]) =>
      h`<div><h3>${n} <b>${nombre(e[k].at(-1), 1)}</b></h3>${courbe(e.saisons, [{ nom: n, valeurs: e[k] }], { titre: `Évolution ${n}`, min, max, hauteur: 150, dec: 0 })}</div>`,
  )}</div>`;
};
