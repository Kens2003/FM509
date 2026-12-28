/** Finances : comptes mois par mois, tenus par le responsable financier. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, euros, majuscule, MOIS, salaire } from '../noyau/format.js';
import {
  bouton,
  carte,
  fiche,
  vide,
  onglets,
  ongletActif,
  panneau,
  chiffre,
  puce,
  choix,
  filtres,
} from '../composants/elements.js';
import { RAISONS, USAGES } from '../../carriere/direction.js';
import { courbe, barres, repartition } from '../composants/graphiques.js';

const ONGLETS = [
  ['ensemble', 'Vue d’ensemble'],
  ['details', 'Détails'],
  ['direction', 'Direction'],
];
const nomMois = (m, court) =>
  court ? MOIS[+m.slice(5, 7) - 1].slice(0, 4) : `${majuscule(MOIS[+m.slice(5, 7) - 1])} ${m.slice(0, 4)}`;
const budget = (titre, b, max, annuel, plus) => {
  const reste = max - b.utilise - b.engage,
    f = annuel ? salaire : euros;
  return carte(
    titre,
    h`<div class="gros-chiffre"><small>Marge restante</small><strong>${f(reste)}</strong></div>${repartition(
      [
        { nom: 'Utilisé', v: b.utilise, cls: 'p-noir' },
        { nom: 'Engagé', v: b.engage, cls: 'p-hachure' },
        { nom: 'Disponible', v: Math.max(0, reste), cls: 'p-orange' },
      ],
      { titre, fmt: euros },
    )}${reste < 0 ? puce('Dépassement', 'mauvais', 'faTriangleExclamation') : ''}${plus ?? ''}`,
  );
};
/** Coût des contrats déjà signés, saison par saison, et moyens d'agrandir le budget salarial. */
const salairesAVenir = (s, f) => {
  const x = f.salaires,
    ouvert = (a) => s.refus(a);
  return carte(
    'Budget salarial',
    h`${fiche([
      ['Budget salarial', salaire(x.plafond)],
      ['Masse actuelle', salaire(x.utilise)],
      ...(x.engage ? [['Arrivées signées', salaire(x.engage)]] : []),
      ...(x.autorise > x.plafond ? [['Dépassement toléré', euros(x.autorise - x.plafond)]] : []),
      ['Marge utilisable', salaire(x.marge)],
      ['Politique du club', x.politique],
      ...(f.bonus.aPayer ? [['Bonus à payer peut-être', euros(f.bonus.aPayer)]] : []),
      ...(f.bonus.aRecevoir ? [['Bonus à toucher peut-être', euros(f.bonus.aRecevoir)]] : []),
    ])}<h3>Salaires déjà engagés</h3>${barres(
      x.saisons.map((y, i) => ({ nom: y.saison, v: y.montant, fort: !i })),
      { fmt: euros, titre: 'Salaires engagés par saison' },
    )}<div class="rang">${bouton('Transférer du budget', { action: 'basculer', icone: 'faRightLeft', raison: ouvert('basculerBudget') })}${bouton('Demander une rallonge', { action: 'rallonge', icone: 'faHandshake', raison: ouvert('demanderSalaires') })}${bouton('Contrats et salaires', { href: lien('effectif?onglet=contrats'), icone: 'faFileSignature' })}</div>`,
  );
};
/** Parts de transferts déjà signés, à payer ou à recevoir. */
const paiements = (l) => {
  const somme = (signe) => l.reduce((t, x) => t + Math.max(0, signe * x.montant), 0);
  return carte(
    'Paiements à venir',
    h`<ul class="echeances">${[...l].sort((a, b) => (a.date < b.date ? -1 : 1)).map((x) => h`<li><time datetime="${x.date}">${date(x.date)}</time><span>${x.motif}</span><b class="${x.montant < 0 ? 'moins' : 'plus'}">${x.montant < 0 ? '−' : '+'}${euros(Math.abs(x.montant))}</b></li>`)}</ul>`,
    { sous: `${euros(somme(-1))} à payer, ${euros(somme(1))} à recevoir` },
  );
};
const ETATS = {
  attente: ['À l’étude', 'accent'],
  accorde: ['Acceptée', 'bon'],
  partiel: ['Acceptée en partie', 'bon'],
  refuse: ['Refusée', 'mauvais'],
  condition: ['Sous condition', 'moyen'],
  report: ['Remise à plus tard', 'moyen'],
  engage: ['Condition en cours', 'accent'],
};
const BILANS = { utile: 'Argent bien employé', decevant: 'Emploi jugé décevant' };
/** Ce que pense la direction, et les moyens que l'on peut lui demander. */
const direction = (s) =>
  h`<div class="grille"><div class="c5">${
    s.direction &&
    carte(
      s.direction.nom,
      h`<p class="gros-texte">${s.direction.confiance}</p><p>${s.direction.texte}</p>${['pour', 'contre'].map((k) => s.direction[k].length > 0 && h`<ul class="pour-contre">${s.direction[k].map((t) => h`<li class="${k === 'pour' ? 'pour' : 'contre-un'}">${icone(k === 'pour' ? 'faPlus' : 'faMinus')}${t}</li>`)}</ul>`)}`,
      { ic: 'faLandmark' },
    )
  }${carte(
    'Demander un budget supplémentaire',
    h`<p>Dites pour quoi, combien, et le minimum qui vous serait utile. La direction répond en quelques jours : oui, en partie, sous condition, plus tard ou non. Elle regarde ensuite ce que l’argent a permis. La somme vient de la trésorerie du club.</p>${bouton('Préparer une demande', { action: 'demanderBudget', genre: 'fort', icone: 'faHandshake', raison: s.refus('demanderBudget') })}`,
  )}</div><div class="c7">${carte(
    'Vos demandes',
    s.demandes.length
      ? h`<ul class="demandes">${s.demandes.map((d) => h`<li><header><time>${date(d.date, 'courte')}</time><b>${USAGES[d.usage]}</b>${puce(...ETATS[d.etat])}</header><p>${euros(d.montant)} demandés, pour : ${RAISONS[d.raison].toLowerCase()}.${d.accorde ? h` <b>${euros(d.accorde)} accordés.</b>` : ''}</p>${d.condition && ['condition', 'engage'].includes(d.etat) ? h`<p>${icone('faBullseye')} ${d.condition.texte}, contre ${euros(d.condition.montant)}.${d.etat === 'condition' ? h` <a href="${lien('messagerie?etat=decision')}">Répondre dans la messagerie</a>` : ''}</p>` : ''}${d.motif ? h`<p class="doux">${d.motif}</p>` : h`<p class="doux">Réponse vers le ${date(d.reponseLe)}.</p>`}${d.bilan ? puce(BILANS[d.bilan], d.bilan === 'utile' ? 'bon' : 'moyen') : ''}</li>`)}</ul>`
      : vide('faHandshake', 'Aucune demande pour le moment.'),
  )}</div></div>`;
const saisie = (d) => {
  const v = (n) => d.querySelector(`[name=${n}]`).value;
  return {
    ...{ usage: v('usage'), raison: v('raison') },
    ...{ montant: Math.round(Number(v('montant'))), minimum: Math.round(Number(v('minimum')) || 0) },
  };
};
/** Avant l'envoi : ce qui aide, ce qui freine et les autres voies. Une tendance, jamais une réponse. */
function avisDemande(s, x) {
  const non = s.refus('demanderBudget', x),
    a = non ? null : s.avisBudget(x);
  if (!a) return h`<p class="erreur-bloc">${non ?? 'Complétez votre demande.'}</p>`;
  const liste = (l, cls, ic) => l.map((t) => h`<li class="${cls}">${icone(ic)}<span>${t}</span></li>`);
  return h`<p>Réponse probable : <b>${a.tendance.toLowerCase()}</b>.</p><ul class="pour-contre">${liste(a.pour, 'pour', 'faPlus')}${liste(a.contre, 'contre-un', 'faMinus')}</ul>${a.autres.length ? h`<h3>Autres voies</h3><ul class="pour-contre">${liste(a.autres, '', 'faArrowRight')}</ul>` : ''}<p class="doux">Une fois refusée, la même demande ne se représente pas avant six mois.</p>`;
}
async function demanderBudget(ctx) {
  const r = await ctx.fenetre({
    titre: 'Demander un budget supplémentaire',
    corps: h`<div class="champs"><label class="champ"><span>Pour</span><select name="usage">${Object.entries(USAGES).map(([k, n]) => h`<option value="${k}">${n}</option>`)}</select></label><label class="champ"><span>Raison</span><select name="raison">${Object.entries(RAISONS).map(([k, n]) => h`<option value="${k}">${n}</option>`)}</select></label><label class="champ"><span>Montant demandé</span><span class="champ-ic apres"><input type="number" name="montant" min="100000" step="500000" value="10000000" inputmode="numeric" /><i>€</i></span></label><label class="champ"><span>Minimum utile</span><span class="champ-ic apres"><input type="number" name="minimum" min="0" step="500000" value="0" inputmode="numeric" /><i>€</i></span><small>En dessous, la direction préférera refuser</small></label></div><div class="avis-demande" role="status" aria-live="polite"></div>`,
    monter: (d) => {
      const maj = () => (d.querySelector('.avis-demande').innerHTML = avisDemande(ctx.s, saisie(d)));
      d.addEventListener('input', maj);
      maj();
    },
    large: true,
    boutons: [
      { id: 'non', nom: 'Annuler' },
      { id: 'oui', nom: 'Envoyer la demande', genre: 'fort' },
    ],
    surAction: async (id, d) => {
      if (id !== 'oui') return;
      await ctx.agir('demanderBudget', saisie(d));
    },
  });
  if (r !== 'oui') return;
  ctx.avis('La direction étudie votre demande');
  ctx.redessiner();
}
export function finances(ctx) {
  const { s, q } = ctx,
    f = s.finances;
  if (!f) return { titre: 'Finances', corps: vide('faCoins', 'Les finances du club ne sont pas encore disponibles.') };
  const L = ONGLETS.filter(([k]) => k !== 'direction' || s.demandes),
    o = ongletActif(ctx, L),
    m = f.mois,
    /* les chiffres du mois portent sur le dernier mois clôturé ; le premier mois de la saison, sur le mois en cours */
    clos = m.filter((x) => !x.encours),
    d = clos.at(-1) ?? m.at(-1),
    p = clos.at(-2),
    duMois = d.encours ? 'depuis le début du mois' : `en ${nomMois(d.mois).toLowerCase()}`;
  const ecart = (a, b) => `${duMois}, ${a >= b ? '+' : '−'}${euros(Math.abs(a - b))} sur un mois`;
  const vues = {
    direction: () => direction(s),
    ensemble: () =>
      h`<div class="chiffres quatre">${chiffre('Trésorerie', euros(f.tresorerie), { ton: 'accent', sous: 'Aujourd’hui' })}${chiffre('Recettes du mois', euros(d.totalR), { sous: p ? ecart(d.totalR, p.totalR) : duMois })}${chiffre('Dépenses du mois', euros(d.totalD), { sous: p ? ecart(d.totalD, p.totalD) : duMois })}${chiffre('Résultat de la saison', euros(m.reduce((t, x) => t + x.totalR - x.totalD, 0)))}</div>
      <div class="grille"><div class="c6">${budget('Budget transferts', f.transferts, f.transferts.initial)}</div><div class="c6">${f.salaires.saisons ? salairesAVenir(s, f) : budget('Masse salariale', f.salaires, f.salaires.plafond, true)}</div>
      <div class="c6">${carte(
        'Trésorerie',
        courbe(
          clos.map((x) => nomMois(x.mois, true)),
          [{ nom: 'Trésorerie', valeurs: clos.map((x) => x.tresorerie) }],
          { titre: 'Trésorerie en fin de mois', fmt: euros },
        ),
        { sous: 'En fin de mois' },
      )}</div><div class="c6">${carte(
        'Recettes et dépenses',
        courbe(
          clos.map((x) => nomMois(x.mois, true)),
          [
            { nom: 'Recettes', valeurs: clos.map((x) => x.totalR) },
            { nom: 'Dépenses', valeurs: clos.map((x) => x.totalD) },
          ],
          { titre: 'Recettes et dépenses par mois', fmt: euros, min: 0 },
        ),
        { sous: 'Par mois' },
      )}</div>${f.echeances?.length ? h`<div class="c12">${paiements(f.echeances)}</div>` : ''}</div><p class="doux">${f.responsable ? `Comptes tenus par ${f.responsable}, responsable financier.` : 'Le poste de responsable financier est vacant.'} Montants simulés par le jeu, sans lien avec les comptes réels du club.</p>`,
    details: () => {
      const l = q.mois ? m.filter((x) => x.mois === q.mois) : m,
        av = q.mois ? m[m.findIndex((x) => x.mois === q.mois) - 1] : null;
      const total = (k) => {
        const t = {};
        for (const x of l) for (const [n, v] of Object.entries(x[k])) t[n] = (t[n] || 0) + v;
        return Object.entries(t).sort((a, b) => b[1] - a[1]);
      };
      const bloc = (titre, k, cle) => {
        const t = total(k),
          somme = t.reduce((a, [, v]) => a + v, 0);
        return carte(
          titre,
          h`<div class="gros-chiffre"><small>${q.mois ? nomMois(q.mois) : `Saison ${s.saison}`}</small><strong>${euros(somme)}</strong>${av && h`<small>${euros(av[cle])} le mois précédent</small>`}</div>${barres(
            t.map(([nom, v]) => ({ nom, v })),
            { fmt: euros, titre },
          )}`,
        );
      };
      return h`${filtres(choix('mois', [['', 'Toute la saison'], ...m.map((x) => [x.mois, nomMois(x.mois)]).reverse()], q.mois, 'Période'))}<div class="grille"><div class="c6">${bloc('Recettes', 'recettes', 'totalR')}</div><div class="c6">${bloc('Dépenses', 'depenses', 'totalD')}</div></div>${carte('Mois par mois', h`<div class="tableau-cadre"><table class="tableau"><thead><tr><th>Mois</th><th class="num">Recettes</th><th class="num">Dépenses</th><th class="num">Résultat</th><th class="num">Trésorerie</th></tr></thead><tbody>${[...m].reverse().map((x) => h`<tr><td>${nomMois(x.mois)}${x.encours ? ' (en cours)' : ''}</td><td class="num">${euros(x.totalR)}</td><td class="num">${euros(x.totalD)}</td><td class="num ${x.totalR < x.totalD ? 'ton-mauvais' : 'ton-bon'}">${x.totalR >= x.totalD ? '+' : ''}${euros(x.totalR - x.totalD)}</td><td class="num">${euros(x.tresorerie)}</td></tr>`)}</tbody></table></div>`)}`;
    },
  };
  /** Demande une somme dans une fenêtre, puis l'envoie. */
  const saisir = async (titre, texte, max, action, dire) => {
    let v = 0;
    const rep = await ctx.fenetre({
      titre,
      corps: h`<p>${texte}</p><label class="champ"><span>Montant par an</span><span class="champ-ic apres"><input type="number" name="somme" min="1" max="${max}" step="100000" value="${Math.max(1, Math.round(max / 2e5) * 1e5)}" inputmode="numeric" /><i>€</i></span></label>`,
      boutons: [
        { id: 'non', nom: 'Annuler' },
        { id: 'oui', nom: 'Valider', genre: 'fort' },
      ],
      surAction: (id, d) => {
        if (id !== 'oui') return;
        v = Number(d.querySelector('[name="somme"]').value);
        if (!Number.isFinite(v) || v < 1 || v > max) throw new Error(`Indiquez un montant entre 1 € et ${euros(max)}.`);
      },
    });
    if (rep !== 'oui') return;
    dire(await ctx.agir(action, { montant: Math.round(v) }));
    ctx.redessiner();
  };
  return {
    titre: 'Finances',
    corps: h`${onglets(L, o)}${panneau(vues[o](), o)}`,
    actions: {
      demanderBudget: () => demanderBudget(ctx),
      basculer: () =>
        saisir(
          'Transférer vers les salaires',
          `La direction accepte de basculer jusqu’à ${euros(f.salaires.basculable)} du budget de transfert vers les salaires de cette saison.`,
          f.salaires.basculable,
          'basculerBudget',
          (r) => ctx.avis(`${euros(r)} ajoutés au budget salarial`),
        ),
      rallonge: () =>
        saisir(
          'Demander une rallonge',
          'La direction regarde la trésorerie qui dépasse les transferts prévus. Elle peut accepter, réduire la somme ou refuser.',
          Math.max(100000, f.salaires.demandable),
          'demanderSalaires',
          (r) =>
            ctx.avis(
              r.accorde ? `${euros(r.accorde)} accordés. ${r.motif}` : r.motif,
              r.accorde ? undefined : 'mauvais',
            ),
        ),
    },
  };
}
