/** Espace professionnel : l'argent, la réputation, les compétences, l'agent, les formations et le parcours du manager. */
import { brut, h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { argent, date, majuscule, MOIS, MOIS_COURTS, nombre, pluriel, signe } from '../noyau/format.js';
import { nomPays } from '../composants/dessins.js';
import {
  bouton,
  carte,
  chiffre,
  fiche,
  jauge,
  nomClub,
  onglets,
  ongletActif,
  panneau,
  puce,
  vide,
} from '../composants/elements.js';
import { estimation, texteBourse } from '../composants/patrimoine.js';
import { ISSUES, tableauTour } from '../composants/negociation.js';
import { raisons } from '../composants/postes.js';
import { courbe } from '../composants/graphiques.js';

const ONGLETS = [
  ['situation', 'Argent et contrat'],
  ['reputation', 'Réputation'],
  ['competences', 'Compétences'],
  ['formations', 'Formations'],
  ['agent', 'Agent'],
  ['parcours', 'Parcours'],
];
const nomMois = (m) => `${majuscule(MOIS[+m.slice(5, 7) - 1])} ${m.slice(0, 4)}`;
const plus = (v) => (v > 0 ? `+${argent(v)}` : v < 0 ? `−${argent(-v)}` : argent(0));
/** Première lettre seulement : « diplôme B » garde sa lettre. */
const bas = (t) => t[0].toLowerCase() + t.slice(1);
const TYPES = {
  ...{ salaire: 'Salaire', prime: 'Prime', indemnite: 'Indemnité', preavis: 'Préavis', vie: 'Frais de vie' },
  ...{ agent: 'Agent', formation: 'Formation', voyage: 'Voyage' },
};

/* ---------- Argent ---------- */
/** Le calcul du mois, ligne par ligne : rien n'est caché dans un total. */
const calcul = (p) => {
  const v = p.compte.previsions,
    lignes = [
      ['Salaire brut du mois', v.brut],
      [`Prélèvements (${nombre(p.compte.taux * 100)} %, taux unique du jeu)`, -v.prelevement],
      ['Salaire net', v.net, 'total'],
      ['Frais de vie', -v.vie],
      ['Honoraires de l’agent', -v.agent],
      ['Variation du solde', v.variation, 'total'],
    ];
  return h`<table class="tableau calcul"><tbody>${lignes.filter(([, x, t]) => x || t).map(([n, x, t]) => h`<tr class="${t ?? ''}"><th scope="row">${n}</th><td class="num ${x < 0 ? 'moins' : ''}">${t === 'total' && n === 'Salaire net' ? argent(x) : plus(x)}</td></tr>`)}</tbody></table>`;
};
const contrat = (s, p) =>
  p.contrat
    ? h`${fiche([
        ['Club', nomClub(s.club(p.contrat.clubId))],
        ['Durée', `${date(p.contrat.debut)} au ${date(p.contrat.fin)}`],
        ['Salaire', `${argent(p.contrat.salaire)} brut par an`],
        p.contrat.primes && ['Prime d’Europe ou de montée', argent(p.contrat.primes.europe)],
        p.contrat.primes && ['Prime de titre', argent(p.contrat.primes.titre)],
        ['Si le club vous renvoie aujourd’hui', `${argent(p.contrat.indemnite)} brut`],
        [
          'Si vous partez aujourd’hui',
          p.depart.preavis || p.depart.formation
            ? `${argent(p.depart.preavis + p.depart.formation)} à payer, dans la limite du solde`
            : 'Rien à payer, aucune indemnité',
        ],
      ])}<h3>Vos pouvoirs</h3><ul class="pour-contre">${p.contrat.pouvoirs.map((x) => h`<li class="${x.oui ? 'pour' : 'contre-un'}">${icone(x.oui ? 'faCheck' : 'faXmark')}<span><b>${x.nom} : ${x.oui ? 'oui' : 'non'}.</b> ${x.texte}</span></li>`)}</ul>${p.renegociations.length ? h`<h3>Renégociations</h3>${p.renegociations.map((t, i) => h`<details class="tour-passe"${i ? '' : brut(' open')}><summary>${puce(...ISSUES[t.issue])} ${date(t.date)}, avec une offre de ${s.club(t.rivalId)?.nom ?? 'un autre club'}</summary>${tableauTour(t, { premier: true, initiale: 'Contrat d’avant' })}</details>`)}` : ''}`
    : s.selection
      ? fiche([
          ['Sélection', nomClub(s.selection.nation)],
          ['Durée', `${date(s.selection.depuis)} au ${date(s.selection.fin)}`],
          ['Salaire', `${argent(s.selection.salaire)} brut par an`],
        ])
      : vide(
          'faFileSignature',
          'Aucun contrat en cours.',
          bouton('Voir les emplois', { href: lien('emplois'), genre: 'fort', icone: 'faBriefcase' }),
          'Sans contrat, aucun salaire. Vos dépenses continuent.',
        );
function situation(s, p) {
  const c = p.compte,
    v = c.previsions,
    mois = [...c.mois].reverse();
  return h`<div class="chiffres quatre">${chiffre('Solde personnel', argent(c.solde), { ton: 'accent', sous: c.depart === null ? 'Séparé des comptes du club' : `Patrimoine de départ : ${argent(c.depart)}` })}${chiffre('Salaire net', argent(v.net), { sous: 'Par mois' })}${chiffre('Dépenses prévues', argent(v.vie + v.agent), { sous: 'Par mois' })}${chiffre('Autonomie', c.autonomie === null ? 'Solde stable' : pluriel(c.autonomie, 'mois', 'mois'), { sous: c.autonomie === null ? `${plus(v.variation)} par mois` : `${plus(v.variation)} par mois au rythme actuel` })}</div>
    <div class="grille"><div class="c6">${carte('Un mois complet', calcul(p), { ic: 'faCoins', sous: 'Un mois incomplet est payé au nombre de jours' })}${carte(
      'Train de vie',
      h`<div class="segments trains" role="group" aria-label="Train de vie">${c.trains.map((t) => h`<button type="button" data-a="train" data-id="${t.id}" aria-pressed="${String(t.id === c.train)}"><b>${t.nom}</b><small>${argent(t.cout)} par mois</small></button>`)}</div><p class="doux">Il ne change ni vos résultats ni votre réputation. Le nouveau montant compte à la fin du mois.</p>`,
      { ic: 'faMugHot' },
    )}</div><div class="c6">${carte('Contrat', contrat(s, p), { ic: 'faFileSignature' })}</div>
    <div class="c6">${carte(
      'Prochaines échéances',
      p.echeances.length
        ? h`<ul class="simple">${p.echeances.slice(0, 8).map((e) => h`<li><time>${date(e.date)}</time><a href="${lien(e.lien)}">${e.texte}</a></li>`)}</ul>`
        : h`<p class="doux">Rien de prévu.</p>`,
      { ic: 'faCalendarDay' },
    )}</div><div class="c6">${carte(
      'Dernières opérations',
      c.operations.length
        ? h`<ul class="echeances operations">${c.operations.slice(0, 12).map((o) => h`<li><time datetime="${o.date}">${date(o.date)}</time><span>${o.motif}<small>${[TYPES[o.type], o.contrepartie, o.brut && `${argent(o.brut)} brut`].filter(Boolean).join(' · ')}</small></span><b class="${o.montant < 0 ? 'moins' : 'plus'}">${plus(o.montant)}</b></li>`)}</ul>`
        : h`<p class="doux">Aucune opération. Les salaires tombent le premier du mois.</p>`,
      { ic: 'faListUl' },
    )}</div>
    <div class="c12">${carte(
      'Mois par mois',
      mois.length
        ? h`${mois.length > 1 ? courbe(mois.map((x) => MOIS_COURTS[+x.mois.slice(5, 7) - 1]).slice(-12), [{ nom: 'Solde', valeurs: mois.map((x) => x.fin).slice(-12) }], { titre: 'Solde personnel en fin de mois', fmt: argent }) : ''}<div class="tableau-cadre" tabindex="0" role="region" aria-label="Compte mois par mois"><table class="tableau comptes-mois"><thead><tr><th>Mois</th><th class="num">Début</th><th class="num">Net reçu</th><th class="num">Frais de vie</th><th class="num">Agent</th><th class="num">Autres</th><th class="num">Fin</th></tr></thead><tbody>${c.mois.slice(0, 36).map((x) => h`<tr><td>${nomMois(x.mois)}${x.reduit ? h`<small>Dépenses réduites, faute d’argent</small>` : ''}</td><td class="num">${argent(x.debut)}</td><td class="num">${argent(x.salaire)}</td><td class="num">${plus(x.vie)}</td><td class="num">${plus(x.agent)}</td><td class="num">${plus(x.autres)}</td><td class="num"><b>${argent(x.fin)}</b></td></tr>`)}</tbody></table></div>`
        : h`<p class="doux">Le premier mois se clôture le premier jour du mois suivant.</p>`,
      { ic: 'faChartLine' },
    )}</div></div>`;
}

/* ---------- Réputation ---------- */
const ligneJauge = (nom, v, mot) => jauge(nom, v, { texte: h`${mot}<small>${v}</small>`, cls: 'mot', ton: 'accent' });
const reputation = (p) => {
  const r = p.reputation;
  return h`<div class="grille"><div class="c6">${carte('Votre nom', h`<div class="pile-serree">${r.dimensions.map((d) => ligneJauge(d.nom, d.v, d.mot))}</div><p class="doux">Sur 100. Elle s’efface lentement sans nouveaux faits. Un titre, une montée ou une promesse tenue laisse une trace durable.</p>`, { ic: 'faStar' })}</div><div class="c6">${carte(
    'Pays par pays',
    r.pays.length
      ? h`<div class="pile-serree">${r.pays.map((x) => ligneJauge(nomPays(x.id), x.v, x.mot))}</div><p class="doux">Ailleurs, seule votre réputation mondiale vous précède.</p>`
      : h`<p class="doux">Aucun pays ne vous connaît encore vraiment.</p>`,
    { ic: 'faEarthEurope' },
  )}${carte(
    'Ce que l’on dit de vous',
    r.etiquettes.length
      ? h`<ul class="simple">${r.etiquettes.map((e) => h`<li>${puce(e.nom, 'accent')}<span>${e.raison}</span></li>`)}</ul>`
      : h`<p class="doux">Aucune étiquette. Il faut plusieurs saisons ou plusieurs faits du même genre pour en gagner une.</p>`,
    { ic: 'faComments' },
  )}</div><div class="c12">${carte(
    'Dernières variations',
    r.faits.length
      ? h`<ul class="faits-marquants">${r.faits.map((f) => h`<li><time>${date(f.date)}</time><span>${f.motif}</span><span class="effets">${f.effets.map((e) => h`<span class="effet ${e.n > 0 ? 'plus' : 'moins'}">${e.nom} ${signe(e.n, 1)}</span>`)}</span></li>`)}</ul>`
      : h`<p class="doux">Rien n’a encore changé votre réputation.</p>`,
    { ic: 'faClockRotateLeft' },
  )}</div></div>`;
};

/* ---------- Compétences ---------- */
const competences = (p) =>
  h`${carte(
    'Dix compétences',
    h`<ul class="competences">${p.competences.map((c) => h`<li>${jauge(c.nom, c.v, { texte: h`${c.mot}<small>${c.v}</small>`, cls: 'mot', ton: 'accent' })}<p>${c.effet}${c.sens ? ` Aujourd’hui : ${c.sens > 0 ? 'un avantage' : 'un désavantage'} léger.` : ' Aujourd’hui : aucun effet.'}</p></li>`)}</ul>`,
    { ic: 'faCompass', sous: 'À 50, une compétence ne change rien' },
  )}${carte('Comment progresser', h`<p>Le terrain apprend lentement, avec un plafond chaque mois. Une formation apporte davantage, mais elle coûte et prend du temps. Aucune compétence n’agit sur les tirs, les notes ou le résultat d’un match.</p>${bouton('Voir les formations', { href: lien('professionnel?onglet=formations'), icone: 'faSeedling' })}`)}`;

/* ---------- Formations ---------- */
const ETATS = {
  ...{ attente: ['À l’étude', 'accent'], accorde: ['Acceptée', 'bon'], refus: ['Refusée', 'mauvais'] },
  ...{ condition: ['Réponse attendue', 'moyen'], caduc: ['Sans objet', ''], expire: ['Expirée', ''] },
};
const OFFRES = {
  integral: 'Le club paie tout',
  partiel: 'Le club paie une partie',
  prolongation: 'Le club paie tout, contre une année de contrat',
};
/** La demande au club : montants, raisons et conséquences, avant tout engagement. */
function demande(d) {
  if (!d) return '';
  const o = d.offre;
  return h`<section class="demande-etude" aria-label="Demande au club : ${d.nom}"><p>${puce(...ETATS[d.etat])} <b>${d.nom}</b>${
    d.motif ? ` : ${d.motif}` : d.etat === 'attente' ? `, réponse vers le ${date(d.reponseLe)}` : ''
  }</p>${
    d.etat === 'condition' && o
      ? h`${fiche([
          ['Réponse du club', OFFRES[o.type]],
          ['Prix', argent(d.cout)],
          ['Part du club', argent(o.club)],
          ['Reste à payer', argent(o.moi)],
          ['Contrat', o.finContrat ? `Prolongé d’un an, jusqu’au ${date(o.finContrat)}, au même salaire` : 'Inchangé'],
          ['Votre réponse avant le', date(d.echeance)],
        ])}`
      : ''
  }${d.facteurs.length ? raisons(d.facteurs) : ''}${
    d.etat === 'condition'
      ? h`<div class="rang">${bouton('Accepter', { action: 'accepterEtude', genre: 'fort', icone: 'faCheck', raison: d.refus })}${bouton('Refuser', { action: 'refuserEtude', genre: 'danger-doux' })}</div>${o ? h`<p class="doux">Rien n’est payé avant votre accord. Si vous partez avant la fin ou dans l’année qui suit, une partie des ${argent(o.club)} du club sera à rembourser.</p>` : ''}`
      : ''
  }</section>`;
}
const formation = (x) =>
  h`<li class="fiche-poste"><header><b>${x.nom}</b><small>${pluriel(x.mois, 'mois', 'mois')} · ${argent(x.cout)}</small>${x.acquis ? puce('Obtenu', 'bon', 'faCheck') : x.faite ? puce(`Suivi ${x.faite} fois`) : ''}</header>${x.acces ? h`<p><b>Ouvre : ${bas(x.acces)}.</b></p>` : ''}<p>Progrès : ${x.gains}.${x.avant ? ` Après le ${bas(x.avant)}.` : ''}</p>${x.acquis ? '' : h`<footer>${bouton('Payer', { action: 'inscrire', id: x.id, genre: 'petit fort', raison: x.refus.moi, attrs: { 'aria-label': `Payer : ${x.nom}` } })}${bouton('Demander au club', { action: 'demander', id: x.id, genre: 'petit', raison: x.refus.club, attrs: { 'aria-label': `Demander au club : ${x.nom}` } })}${x.refus.bourse ? '' : bouton('Avec une bourse', { action: 'bourse', id: x.id, genre: 'petit fort', attrs: { 'aria-label': `Avec une bourse : ${x.nom}` } })}</footer>`}</li>`;
const formations = (p) => {
  const f = p.formations;
  return h`${
    f.enCours.length || f.demande
      ? carte(
          'En cours',
          h`${f.enCours.map((x) => h`<div class="suivi-formation">${jauge(x.nom, x.part, { texte: `Fin le ${date(x.fin)}`, ton: 'accent', cls: 'mot' })}<small>Payée par : ${x.payeur}</small></div>`)}${demande(f.demande)}${f.rembourser ? h`<p class="doux">Si vous quittez le club aujourd’hui, ${argent(f.rembourser)} de formation seront à rembourser.</p>` : ''}`,
          { ic: 'faHourglassHalf' },
        )
      : ''
  }${
    p.estimation.diplome && !f.enCours.some((x) => x.id === p.estimation.diplome.id)
      ? carte(
          'Votre prochain diplôme',
          estimation(p.estimation, {
            solde: p.compte.solde * 100,
            revenu: p.contrat ? 'salaire net et agent compris' : 'sans aucun revenu',
          }),
          { ic: 'faCoins' },
        )
      : ''
  }${carte('Diplômes', h`<ul class="postes-detail">${f.catalogue.filter((x) => x.diplome).map(formation)}</ul><p class="doux">${p.diplomes.suivie ? 'Chaque diplôme ouvre des postes d’entraîneur principal. Un contrat déjà signé reste valable ; la règle compte pour votre prochain poste. « Petit club » : les 30 % de clubs les moins réputés de chaque championnat, liste refaite chaque saison.' : 'Dans une carrière née d’un défi, un diplôme rassure les clubs mais n’est jamais obligatoire.'}</p>`, { ic: 'faMedal', sous: p.personne.diplome })}${carte('Modules', h`<ul class="postes-detail">${f.catalogue.filter((x) => !x.diplome).map(formation)}</ul><p class="doux">En poste, vous pouvez suivre un diplôme ou deux modules à la fois. Sans club, un de plus. Refaire un module rapporte moins.</p>`, { ic: 'faSeedling' })}${
    f.finies.length
      ? carte(
          'Terminées',
          h`<ul class="simple">${f.finies.map((x) => h`<li><time>${date(x.fin)}</time><span>${x.nom}</span><small>Payée par : ${x.payeur}</small></li>`)}</ul>`,
        )
      : ''
  }`;
};

/* ---------- Agent ---------- */
const agent = (p) => {
  const a = p.agent.actuel;
  return a
    ? carte(
        a.nom,
        h`<p>${a.texte}</p>${fiche([
          ['Depuis', date(a.depuis)],
          ['Jusqu’au', date(a.fin)],
          ['Honoraires', `${argent(a.cout)} par mois`],
          ['Rompre aujourd’hui', a.rupture ? argent(a.rupture) : 'Sans frais'],
        ])}<p class="doux">Il vous apporte des rendez-vous et prépare vos contre-offres. Il ne signe jamais à votre place.</p>${bouton('Mettre fin au contrat', { action: 'rompre', genre: 'danger-doux', raison: a.refus })}`,
        { ic: 'faHandshake' },
      )
    : carte(
        'Choisir un agent',
        h`<p>Un agent se paie chaque mois, avec ou sans club. S’en passer ne ferme aucune porte.</p><ul class="postes-detail">${p.agent.choix.map((x) => h`<li class="fiche-poste"><header><b>${x.nom}</b><small>${argent(x.cout)} par mois, ${x.mois} mois</small></header><p>${x.texte}</p><p class="doux">Environ ${pluriel(x.pistes, 'rendez-vous possible', 'rendez-vous possibles')} par an, si des bancs se libèrent.</p><footer>${bouton('Engager', { action: 'engager', id: x.id, genre: 'petit fort', raison: x.refus, attrs: { 'aria-label': `Engager : ${x.nom}` } })}</footer></li>`)}</ul>`,
        { ic: 'faHandshake' },
      );
};

/* ---------- Parcours ---------- */
const PAROLES = {
  encours: ['En cours', 'accent', 'faHourglassHalf'],
  tenu: ['Tenue', 'bon', 'faCheck'],
  rompu: ['Non tenue', 'mauvais', 'faXmark'],
  caduc: ['Sans objet', '', 'faMinus'],
};
const mandat = (s, x) =>
  h`<li class="carte mandat"><header>${nomClub(s.club(x.clubId), { taille: 36 })}<span>${date(x.debut)} – ${x.fin ? date(x.fin) : 'aujourd’hui'}</span>${x.sortie ? puce(x.sortie) : puce('En poste', 'bon')}</header>${
    x.partiel
      ? h`<p class="doux">Poste commencé avant cette version : l’argent et le détail des saisons sont suivis depuis le ${date(x.partiel)}.</p>`
      : ''
  }<div class="chiffres quatre">${chiffre('Matchs dirigés', x.mj)}${chiffre('Bilan', `${x.v} V, ${x.n} N, ${x.d} D`)}${chiffre('Buts', `${x.bp} pour, ${x.bc} contre`)}${chiffre('Revenus nets', argent(x.net), { sous: `${argent(x.brut)} brut` })}</div>${
    x.saisons.length
      ? h`<ul class="simple">${x.saisons.map((y) => h`<li><time>${y.annee}-${y.annee + 1}</time><span>${y.juge ? `${y.rang}${y.rang === 1 ? 're' : 'e'} place, ${y.attendu}${y.attendu === 1 ? 're' : 'e'} attendue` : x.fin ? 'Parti en cours de saison' : 'Saison en cours'}${y.montee ? ', montée' : ''}${y.relegue ? ', relégation' : ''}</span><small>${pluriel(y.matchs, 'match', 'matchs')}${y.juge && y.part < 95 ? ` (${y.part} % du championnat)` : ''}</small></li>`)}</ul>`
      : ''
  }${x.trophees.length ? h`<p class="trophees">${x.trophees.map((t) => puce(`${t.nom} ${t.annee}-${t.annee + 1}`, 'accent', 'faTrophy'))}</p>` : ''}</li>`;
const parcours = (s, p) => {
  const n = p.personne;
  return h`<div class="grille"><div class="c8">${p.mandats.length ? h`<ul class="clubs-diriges">${p.mandats.map((x) => mandat(s, x))}</ul>` : carte('Clubs dirigés', vide('faClockRotateLeft', 'Votre premier banc vous attend.', bouton('Voir les emplois', { href: lien('emplois') })))}</div><div class="c4">${carte(
    'Identité',
    fiche([
      ['Âge', n.age === null ? null : `${n.age} ans`],
      n.naissance && ['Naissance', `${date(n.naissance)}${n.ville ? `, ${n.ville}` : ''}`],
      n.pays && ['Pays de naissance', nomPays(n.pays)],
      ['Nationalité', nomPays(n.nationalite)],
      n.langues.length > 0 && ['Langues', n.langues.map((l) => `${l.nom} (${l.niveau.toLowerCase()})`).join(', ')],
      n.origine && ['Profil', n.origine],
      ['Diplôme', n.diplome],
      n.philosophie && ['Philosophie', n.philosophie],
      n.formation && ['Formation favorite', n.formation],
      n.personnalite && ['Personnalité', n.personnalite],
    ]),
    { ic: 'faIdCard' },
  )}${carte(
    'Vos promesses',
    p.engagements.length
      ? h`<ul class="simple">${p.engagements.slice(0, 12).map((e) => h`<li>${puce(...PAROLES[e.etat])}<span><b>${e.texte}</b><small>${s.club(e.clubId)?.nom ?? ''}, ${e.constat ?? `avant le ${date(e.echeance)}`}</small></span></li>`)}</ul>`
      : h`<p class="doux">Aucune promesse. Vous en faites en entretien, ou contre un budget sous condition.</p>`,
    { ic: 'faBullseye' },
  )}</div></div>`;
};

export function professionnel(ctx) {
  const { s } = ctx,
    p = s.pro;
  if (!p)
    return {
      titre: 'Espace professionnel',
      corps: vide(
        'faIdCard',
        'L’espace professionnel appartient à une vraie carrière.',
        bouton('Nouvelle carrière', { href: '#/nouvelle', genre: 'fort' }),
        'L’aperçu ne tient pas de compte personnel.',
      ),
    };
  const o = ongletActif(ctx, ONGLETS),
    vues = {
      situation: () => situation(s, p),
      reputation: () => reputation(p),
      competences: () => competences(p),
      formations: () => formations(p),
      agent: () => agent(p),
      parcours: () => parcours(s, p),
    },
    trouver = (id) => p.formations.catalogue.find((x) => x.id === id);
  /** Inscription : ce que l'on paie, ce qu'il reste, ce que l'on gagne. */
  const inscrire = async (x, payeur) => {
    const club = payeur === 'club',
      bourse = payeur === 'bourse' ? p.formations.bourse : 0,
      reste = x.cout - bourse,
      r = await ctx.fenetre({
        titre: club ? `Demander : ${x.nom}` : x.nom,
        corps: h`${fiche([
          ['Durée', pluriel(x.mois, 'mois', 'mois')],
          ['Prix', argent(x.cout)],
          bourse && ['Bourse, versée au centre', argent(bourse)],
          bourse && ['Votre part', argent(reste)],
          !club && ['Solde après paiement', argent(p.compte.solde - reste)],
          ['Progrès à la fin', majuscule(x.gains)],
        ])}${
          x.langue
            ? h`<label class="champ"><span>Langue</span><select name="langue">${p.formations.langues.map((l) => h`<option value="${l.id}">${l.nom}</option>`)}</select></label>`
            : ''
        }<p class="doux">${club ? 'Le club répond sous trois jours, selon sa confiance en vous, votre réputation, vos résultats, le prix et son argent disponible. S’il paie tout, la formation commence aussitôt. S’il ne paie que la moitié ou demande une année de contrat, rien n’est engagé sans votre accord. Si vous partez dans l’année qui suit, une part de ce qu’il a payé sera à rembourser.' : bourse ? texteBourse(x.nom, bourse * 100, x.cout * 100) : 'Le prix est payé aujourd’hui et n’est pas remboursé.'}</p>`,
        boutons: [
          { id: 'non', nom: 'Annuler' },
          { id: 'oui', nom: club ? 'Envoyer la demande' : reste ? 'Payer et commencer' : 'Commencer', genre: 'fort' },
        ],
        surAction: async (id, d) => {
          if (id === 'oui')
            await ctx.agir('inscrire', {
              ...{ id: x.id, payeur },
              ...(x.langue ? { langue: d.querySelector('[name=langue]').value } : {}),
            });
        },
      });
    if (r !== 'oui') return;
    ctx.avis(club ? 'Le club étudie votre demande' : 'Formation commencée');
    ctx.redessiner();
  };
  return {
    titre: 'Espace professionnel',
    corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`,
    actions: {
      train: async (b) => {
        await ctx.agir('trainDeVie', { train: b.dataset.id });
        ctx.redessiner();
      },
      inscrire: (b) => inscrire(trouver(b.dataset.id), 'moi'),
      bourse: (b) => inscrire(trouver(b.dataset.id), 'bourse'),
      demander: (b) => inscrire(trouver(b.dataset.id), 'club'),
      accepterEtude: async () => {
        const d = p.formations.demande,
          o = d.offre;
        if (
          !(await ctx.confirmer({
            titre: `Accepter : ${d.nom}`,
            texte: o?.moi
              ? `${argent(o.moi)} partent de votre compte aujourd’hui, le club paie ${argent(o.club)}, et la formation commence.`
              : `Le club paie ${argent(d.cout)}. Votre contrat ${o ? `va jusqu’au ${date(o.finContrat)}` : 'est prolongé d’un an'}, au même salaire.`,
            oui: 'Accepter',
          }))
        )
          return;
        await ctx.agir('repondreEtude', { reponse: 'accepter' });
        ctx.avis('Formation commencée');
        ctx.redessiner();
      },
      refuserEtude: async () => {
        await ctx.agir('repondreEtude', { reponse: 'refuser' });
        ctx.avis('Proposition refusée. Vous pouvez payer vous-même.');
        ctx.redessiner();
      },
      engager: async (b) => {
        const x = p.agent.choix.find((y) => y.id === b.dataset.id);
        if (
          !(await ctx.confirmer({
            titre: `Engager : ${x.nom}`,
            texte: `${argent(x.cout)} par mois pendant ${x.mois} mois. Partir avant coûte deux mois au plus.`,
            oui: 'Engager',
          }))
        )
          return;
        await ctx.agir('engagerAgent', { profil: x.id });
        ctx.avis('Votre agent se met au travail');
        ctx.redessiner();
      },
      rompre: async () => {
        const a = p.agent.actuel;
        if (
          !(await ctx.confirmer({
            titre: 'Mettre fin au contrat d’agent',
            texte: a.rupture ? `Vous payez ${argent(a.rupture)} aujourd’hui.` : 'Vous ne payez rien.',
            oui: 'Mettre fin',
            danger: true,
          }))
        )
          return;
        await ctx.agir('rompreAgent');
        ctx.avis('Contrat d’agent terminé');
        ctx.redessiner();
      },
    },
  };
}
