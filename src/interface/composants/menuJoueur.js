/**
 * Menu d'un joueur : tout ce que l'on peut faire de lui, rangé par sujet. La même liste sert au clic droit, à l'appui
 * long et au bouton « Actions ». Une action impossible reste visible avec sa raison.
 */
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { euros, pluriel } from '../noyau/format.js';
import { fiche, indisponible, puce } from './elements.js';
import { INTERETS } from '../pages/transferts.js';
import { preter, travailler } from '../pages/joueur.js';
import { confier } from '../pages/mandats.js';
import { compoCourante, compoDuMatch } from '../pages/tactique.js';
import { POSTES } from '../tactique/formations.js';
import * as C from '../tactique/composition.js';

/** Composition que ces actions modifient : le plan du prochain match s'il existe, sinon celle de la saison. */
function compoVisee(s) {
  const m = s.equipeId ? s.prochains(s.equipeId, 1)[0] : null,
    special = m && s.planMatch?.matchId === m.id;
  return {
    compo: special ? compoDuMatch(s, m) : compoCourante(s),
    garder: (ctx, compo) => ctx.agir(...(special ? ['planMatch', { matchId: m.id, compo }] : ['compo', compo])),
  };
}
async function changerCompo(ctx, faire, texte) {
  const { compo, garder } = compoVisee(ctx.s);
  await garder(ctx, faire(compo));
  ctx.avis(texte);
  ctx.redessiner();
}
const valeur = (j, poste) => C.aptitude(j, poste) * 10 + (j.moy ?? 0);
const options = (l, choisi) =>
  l.map(([v, t]) => h`<option value="${v}"${v === choisi ? h` selected` : ''}>${t}</option>`);

/** Une question, une liste : rend la valeur choisie ou null. */
async function choisir(ctx, { titre, texte, champs, oui, autres = [] }) {
  let r = null;
  const id = await ctx.fenetre({
    titre,
    corps: h`${texte && h`<p>${texte}</p>`}${champs.map(
      ([cle, nom, l, defaut]) =>
        h`<label class="champ"><span>${nom}</span><select name="${cle}">${options(l, defaut)}</select></label>`,
    )}`,
    boutons: [{ id: 'non', nom: 'Annuler' }, ...autres, { id: 'oui', nom: oui, genre: 'fort' }],
    surAction(x, d) {
      r = Object.fromEntries([...d.querySelectorAll('select')].map((y) => [y.name, y.value]));
    },
  });
  return id === 'oui' ? r : id && autres.some((x) => x.id === id) ? { autre: id } : null;
}

/* ---------- Onze ---------- */
async function placer(ctx, j) {
  const { s } = ctx,
    { compo } = compoVisee(s),
    ici = compo.xi.indexOf(j.id),
    l = C.postesDe(compo)
      .map((p, i) => ({ i, p, occupant: s.joueur(compo.xi[i]) }))
      .filter((x) => x.i !== ici)
      .sort((a, b) => C.aptitude(j, b.p) - C.aptitude(j, a.p));
  const r = await choisir(ctx, {
    titre: ici < 0 ? `Titulariser ${j.court}` : `Changer ${j.court} de poste`,
    texte: ici < 0 ? null : `Il joue ${POSTES[C.postesDe(compo)[ici].poste].toLowerCase()} en ce moment.`,
    champs: [
      [
        'place',
        'Place',
        l.map(({ i, p, occupant }) => [
          String(i),
          `${POSTES[p.poste]}${occupant ? `, à la place de ${occupant.court}` : ', place libre'}${C.mentionDePlace(j, p) ? ` (${C.mentionDePlace(j, p)})` : ''}`,
        ]),
        String(l[0].i),
      ],
    ],
    oui: ici < 0 ? 'Titulariser' : 'Changer',
  });
  if (!r) return;
  await changerCompo(
    ctx,
    (c) => {
      const i = c.xi.indexOf(j.id);
      return C.deplacer(c, i < 0 ? { zone: 'banc', i: c.banc.indexOf(j.id) } : { zone: 'xi', i }, {
        ...{ zone: 'xi', i: +r.place },
      });
    },
    `${j.court} : ${POSTES[C.postesDe(compo)[+r.place].poste].toLowerCase()}`,
  );
}
async function sortir(ctx, j) {
  const { s } = ctx,
    { compo } = compoVisee(s),
    poste = C.postesDe(compo)[compo.xi.indexOf(j.id)].poste,
    l = compo.banc
      .map((id) => s.joueur(id))
      .filter((x) => x && !indisponible(x))
      .sort((a, b) => valeur(b, poste) - valeur(a, poste));
  const r = await choisir(ctx, {
    titre: `Retirer ${j.court} du onze`,
    champs: [
      ['id', `Nouveau titulaire (${POSTES[poste].toLowerCase()})`, l.map((x) => [x.id, `${x.nom}, ${x.poste}`])],
    ],
    oui: 'Remplacer',
  });
  if (!r) return;
  await changerCompo(
    ctx,
    (c) => C.deplacer(c, { zone: 'banc', i: c.banc.indexOf(r.id) }, { zone: 'xi', i: c.xi.indexOf(j.id) }),
    `${s.joueur(r.id).court} remplace ${j.court} dans le onze`,
  );
}
const MINUTES = [
  ['45', 'À la mi-temps'],
  ['55', 'Vers la 55e minute'],
  ['60', 'Vers l’heure de jeu'],
  ['70', 'Vers la 70e minute'],
  ['80', 'Vers la 80e minute'],
];
async function prevoir(ctx, j) {
  const { s } = ctx,
    { compo } = compoVisee(s),
    deja = compo.prevus.find((x) => x.sort === j.id),
    poste = C.postesDe(compo)[compo.xi.indexOf(j.id)].poste,
    l = compo.banc
      .map((id) => s.joueur(id))
      .filter(
        (x) =>
          x &&
          !indisponible(x) &&
          (x.poste === 'G') === (j.poste === 'G') &&
          !compo.prevus.some((y) => y.entre === x.id && y.sort !== j.id),
      )
      .sort((a, b) => valeur(b, poste) - valeur(a, poste));
  if (!l.length) return ctx.avis('Aucun remplaçant disponible pour ce poste.', 'mauvais');
  const r = await choisir(ctx, {
    titre: `Prévoir la sortie de ${j.court}`,
    texte: 'Le changement se fait au premier arrêt de jeu après ce moment, à chaque match, tant que vous le gardez.',
    champs: [
      ['entre', 'Entrant', l.map((x) => [x.id, `${x.nom}, ${x.poste}`]), deja?.entre],
      ['min', 'Moment', MINUTES, String(deja?.min ?? 70)],
    ],
    oui: 'Prévoir',
    autres: deja ? [{ id: 'retirer', nom: 'Ne plus prévoir' }] : [],
  });
  if (!r) return;
  await changerCompo(
    ctx,
    (c) => {
      const reste = c.prevus.filter((x) => x.sort !== j.id);
      return { ...c, prevus: r.autre ? reste : [...reste, { sort: j.id, entre: r.entre, min: +r.min }] };
    },
    r.autre ? 'Changement annulé' : `${s.joueur(r.entre).court} est prévu à la place de ${j.court}`,
  );
}
async function consigner(ctx, j) {
  const { s } = ctx,
    l = s.consignesIndividuelles(j.id),
    { compo } = compoVisee(s),
    actuelle = compo.individuelles[j.id] ?? '';
  if (!l.length) return ctx.avis('Aucune consigne ne changerait son jeu.');
  const r = await choisir(ctx, {
    titre: `Consigne pour ${j.court}`,
    texte: `Rôle actuel : ${s.signature(j.id)?.role.toLowerCase() ?? 'libre'}. La consigne vaut à chaque match, tant que vous la gardez.`,
    champs: [
      [
        'id',
        'Consigne',
        [['', 'Jouer selon ses habitudes'], ...l.map((x) => [x.id, `${x.nom} : ${x.effet}`])],
        actuelle,
      ],
    ],
    oui: 'Enregistrer',
  });
  if (!r) return;
  await changerCompo(
    ctx,
    (c) => {
      const { [j.id]: _, ...reste } = c.individuelles;
      return { ...c, individuelles: r.id ? { ...reste, [j.id]: r.id } : reste };
    },
    r.id ? `${j.court} : ${l.find((x) => x.id === r.id).nom.toLowerCase()}` : 'Il suit de nouveau ses habitudes',
  );
}

/* ---------- Groupe et centre de formation ---------- */
/** Envoie un joueur du groupe chez les jeunes : une raison, puis sa réaction. */
export async function ecarter(ctx, j) {
  const { s } = ctx,
    r = await choisir(ctx, {
      titre: `Envoyer ${j.court} avec les jeunes`,
      texte:
        'Il s’entraînera et jouera avec l’équipe des jeunes jusqu’à ce que vous le rappeliez. Une raison que les faits ne confirment pas se paie dans le vestiaire et devant la presse.',
      champs: [['motif', 'Raison annoncée', s.motifsEcart.map((x) => [x.id, x.nom])]],
      oui: 'L’envoyer',
    });
  if (!r) return;
  const texte = await ctx.agir('envoyerJeunes', { joueurId: j.id, motif: r.motif });
  await ctx.fenetre({ titre: j.nom, corps: h`<p>${texte}</p>` });
  ctx.redessiner();
}
export async function reintegrer(ctx, j) {
  const texte = await ctx.agir('revenirPro', { joueurId: j.id });
  ctx.avis(typeof texte === 'string' ? texte : `${j.court} rejoint le groupe professionnel`);
  ctx.redessiner();
}
async function proteger(ctx, j) {
  const oui = !j.intransferable;
  await ctx.agir('intransferable', { joueurId: j.id, oui });
  ctx.avis(oui ? `${j.court} est intransférable : les clubs sont prévenus` : 'Les clubs peuvent de nouveau appeler');
  ctx.redessiner();
}
/* ---------- Échanges et rapports ---------- */
async function parler(ctx, j, sujet) {
  const texte = await ctx.agir('parler', { joueurId: j.id, sujet });
  await ctx.fenetre({ titre: j.nom, corps: h`<p>${texte}</p>` });
  ctx.redessiner();
}
async function discuter(ctx, j, sujets) {
  const r = await ctx.fenetre({
    titre: `Parler à ${j.court}`,
    corps: h`<p>Sa réaction dépend de ses derniers matchs et de son temps de jeu. Vous pourrez lui reparler dans douze jours.</p>`,
    boutons: [{ id: 'non', nom: 'Annuler' }, ...Object.entries(sujets).map(([id, nom]) => ({ id, nom }))],
  });
  if (sujets[r]) await parler(ctx, j, r);
}
const TEMPS = {
  promettre: 'Lui promettre plus de minutes',
  expliquer: 'Lui expliquer la concurrence',
};
const SUJETS = { feliciter: 'Le féliciter', critiquer: 'Lui dire ce qui ne va pas', ...TEMPS };
async function rapportDuStaff(ctx, j) {
  const { s } = ctx,
    r = s.rapportDuStaff(j.id),
    x = s.signature(j.id);
  await ctx.fenetre({
    titre: `Rapport du staff : ${j.court}`,
    corps: fiche([
      ['Rôle', x?.role ?? 'Pas de rôle marqué'],
      [
        'Points forts',
        x?.liste
          ?.slice(0, 3)
          .map((t) => t.nom)
          .join(', ') || 'Jeu simple, sans habitude marquée',
      ],
      ['Dernières prestations', r.prestations ?? 'Pas encore joué'],
      ['Minutes jouées', r.temps === null ? 'Trop tôt pour le dire' : `${r.temps} % du temps possible`],
      [
        'Face au contrat',
        { moins: 'Il joue moins que promis', plus: 'Il joue plus que promis', conforme: 'Conforme' }[r.promesse],
      ],
      ['État', j.blessure ? `Blessé : ${j.blessure.type}` : j.suspendu ? 'Suspendu' : 'Disponible'],
    ]),
  });
}
async function disponibilite(ctx, j) {
  const { s } = ctx,
    vu = s.observation(j.id),
    avis = s.interet(j.id);
  await ctx.fenetre({
    titre: `Rapport de recrutement : ${j.court}`,
    corps: fiche([
      ['Observation', `${vu.nom}${vu.vus ? `, ${pluriel(vu.vus, 'match vu', 'matchs vus')}` : ''}`],
      ['Prix probable', vu.prix ? `${euros(vu.prix[0])} à ${euros(vu.prix[1])}` : 'Joueur sans club'],
      ['Intérêt', avis ? puce(...INTERETS[avis.etat]) : 'Inconnu'],
      ['Raison', avis?.motif ?? 'Nos recruteurs doivent encore l’observer.'],
    ]),
  });
}

/**
 * Groupes du menu : [{ nom, entrees: [{ nom, ic, href | faire, raison }] }].
 * `ctx` : contexte de la page ; `autre` : joueur déjà choisi sur l'écran de comparaison.
 */
export function actionsJoueur(ctx, j, { enMatch = false, autre = null, basculerListe }) {
  const { s } = ctx,
    mien = Boolean(s.clubId) && j.clubId === s.clubId,
    vivant = Boolean(s.monde),
    refus = (a) => s.refus(a, { joueurId: j.id }),
    page = (o) => lien(`joueur/${j.id}${o ? `?onglet=${o}` : ''}`),
    voir = (nom, ic, href, raison = null) => (raison ? { nom, ic, raison } : { nom, ic, href }),
    faire = (nom, ic, f, raison = null) => ({ nom, ic, raison, faire: f });
  const comparer = autre
      ? voir('Placer à droite', 'faCodeCompare', lien(`comparer/${autre}/${j.id}`))
      : voir('Comparer', 'faCodeCompare', lien(`comparer/${j.id}`)),
    profil = [
      voir('Ouvrir la fiche', 'faIdCard', page()),
      comparer,
      voir('Statistiques', 'faChartSimple', page('statistiques')),
      voir('Historique', 'faClockRotateLeft', page('historique')),
    ];
  if (!mien) {
    const suivi = s.observation?.(j.id),
      offre = refus('offre'),
      l = [
        { nom: 'Profil', entrees: profil },
        {
          nom: 'Contrat',
          entrees: [voir('Contrat et valeur', 'faFileSignature', page('contrat'))],
        },
        {
          nom: 'Transfert',
          entrees: [
            voir(
              j.clubId ? 'Faire une offre ou demander un prêt' : 'Proposer un contrat',
              'faHandshake',
              lien(`proposer/${j.id}`),
              offre,
            ),
            faire('Confier au directeur sportif', 'faBriefcase', () => confier(ctx, j), refus('mandat')),
            ...(suivi && s.interet ? [faire('Disponibilité et prix', 'faTag', () => disponibilite(ctx, j))] : []),
          ],
        },
        {
          nom: 'Suivi',
          entrees: [
            ...(suivi
              ? [
                  faire(
                    suivi.suivi ? 'Ne plus l’observer' : 'Observer et suivre',
                    'faBinoculars',
                    async () => {
                      await ctx.agir('suivre', { joueurId: j.id });
                      ctx.avis(s.observation(j.id).suivi ? 'Nos recruteurs vont observer ses matchs' : 'Suivi arrêté');
                      ctx.redessiner();
                    },
                    suivi.suivi ? null : refus('suivre'),
                  ),
                  voir('Ma liste de suivi', 'faListUl', lien('transferts?statut=suivi')),
                ]
              : []),
            voir('Rapports des recruteurs', 'faClipboardList', lien('transferts?onglet=rapports')),
            ...(j.clubId ? [voir(`Voir ${s.club(j.clubId).court}`, 'faShieldHalved', lien(`club/${j.clubId}`))] : []),
          ],
        },
      ];
    if (j.enPret && j.proprietaireId === s.clubId && s.clubId)
      l[2].entrees = [voir('Rappeler de prêt', 'faRotateLeft', page(), refus('rappel'))];
    return l;
  }
  if (j.jeune)
    return [
      { nom: 'Profil', entrees: profil },
      {
        nom: 'Formation',
        entrees: [
          faire(
            j.ecarte ? 'Le réintégrer au groupe' : 'L’appeler dans le groupe professionnel',
            'faRotateLeft',
            () => reintegrer(ctx, j),
            refus('revenirPro'),
          ),
          voir('Voir l’équipe des jeunes', 'faSeedling', lien('formation')),
        ],
      },
    ];
  const { compo } = compoVisee(s),
    titulaire = compo.xi.includes(j.id),
    absent = indisponible(j) ? 'Il est indisponible.' : null,
    match = enMatch ? 'Un match est en cours.' : null,
    offres = s.offres.filter((x) => x.joueurId === j.id && x.sens === 'recue').length,
    muet = vivant ? refus('parler') : s.refus('parler');
  return [
    { nom: 'Profil', entrees: profil },
    {
      nom: 'Sportif',
      entrees: [
        titulaire
          ? faire(
              'Changer de poste',
              'faChessBoard',
              () => placer(ctx, j),
              match ?? (j.poste === 'G' ? 'Un gardien garde son but.' : null),
            )
          : faire('Ajouter au onze', 'faPlus', () => placer(ctx, j), match ?? absent),
        ...(titulaire
          ? [
              faire(
                'Retirer du onze',
                'faMinus',
                () => sortir(ctx, j),
                match ?? (compo.banc.length ? null : 'Le banc est vide.'),
              ),
              faire('Prévoir son remplacement', 'faRightLeft', () => prevoir(ctx, j), match ?? absent),
            ]
          : []),
        faire('Rôle et consigne individuelle', 'faBullseye', () => consigner(ctx, j), match),
        faire(
          'Travailler un trait',
          'faDumbbell',
          () => travailler(ctx, j),
          s.habitudes?.(j.id)?.choix ? refus('habitude') : s.refus('habitude'),
        ),
        voir('Entraînement de l’équipe', 'faCalendarWeek', lien('preparation?onglet=entrainement')),
        faire('Envoyer avec les jeunes', 'faSeedling', () => ecarter(ctx, j), match ?? refus('envoyerJeunes')),
      ],
    },
    {
      nom: 'Interactions',
      entrees: [
        faire('Discuter', 'faComments', () => discuter(ctx, j, SUJETS), muet),
        faire('Féliciter', 'faStar', () => parler(ctx, j, 'feliciter'), muet),
        faire('Critiquer pour l’aider', 'faBullhorn', () => parler(ctx, j, 'critiquer'), muet),
        faire('Parler du temps de jeu', 'faClock', () => discuter(ctx, j, TEMPS), muet),
      ],
    },
    {
      nom: 'Contrat',
      entrees: [
        voir('Voir le contrat', 'faFileSignature', page('contrat')),
        voir('Prolonger', 'faPen', lien(`contrat/${j.id}`), refus('contrat')),
      ],
    },
    {
      nom: 'Transfert',
      entrees: [
        faire(
          j.surListe ? 'Retirer de la liste des transferts' : 'Placer sur la liste des transferts',
          'faTag',
          () => basculerListe(j.id, ctx),
          refus('liste'),
        ),
        faire(
          j.intransferable ? 'Écouter de nouveau les offres' : 'Le déclarer intransférable',
          'faLock',
          () => proteger(ctx, j),
          refus('intransferable'),
        ),
        faire('Prêter', 'faPlane', () => preter(ctx, j), s.destinations ? refus('pret') : s.refus('pret')),
        voir(
          offres ? `Voir ${pluriel(offres, 'offre reçue', 'offres reçues')}` : 'Offres reçues',
          'faHandshake',
          lien('transferts?onglet=offres'),
          offres ? null : 'Aucune offre pour lui.',
        ),
      ],
    },
    {
      nom: 'Suivi',
      entrees: [
        voir('Condition et blessures', 'faHeartPulse', page('sante')),
        ...(s.rapportDuStaff?.(j.id)
          ? [faire('Rapport du staff', 'faClipboardList', () => rapportDuStaff(ctx, j))]
          : []),
      ],
    },
  ];
}
