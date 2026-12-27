/** Finances : comptes mois par mois, tenus par le responsable financier. */
import { h } from '../noyau/html.js';
import { euros, majuscule, MOIS, salaire } from '../noyau/format.js';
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
import { courbe, barres, repartition } from '../composants/graphiques.js';

const ONGLETS = [
  ['ensemble', 'Vue d’ensemble'],
  ['details', 'Détails'],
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
    )}<div class="rang">${bouton('Transférer du budget', { action: 'basculer', icone: 'faRightLeft', raison: ouvert('basculerBudget') })}${bouton('Demander une rallonge', { action: 'rallonge', icone: 'faHandshake', raison: ouvert('demanderSalaires') })}</div>`,
  );
};
export function finances(ctx) {
  const { s, q } = ctx,
    f = s.finances;
  if (!f) return { titre: 'Finances', corps: vide('faCoins', 'Les finances du club ne sont pas encore disponibles.') };
  const o = ongletActif(ctx, ONGLETS),
    m = f.mois,
    /* les chiffres du mois portent sur le dernier mois clôturé ; le premier mois de la saison, sur le mois en cours */
    clos = m.filter((x) => !x.encours),
    d = clos.at(-1) ?? m.at(-1),
    p = clos.at(-2),
    duMois = d.encours ? 'depuis le début du mois' : `en ${nomMois(d.mois).toLowerCase()}`;
  const ecart = (a, b) => `${duMois}, ${a >= b ? '+' : '−'}${euros(Math.abs(a - b))} sur un mois`;
  const vues = {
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
      )}</div></div><p class="doux">${f.responsable ? `Comptes tenus par ${f.responsable}, responsable financier.` : 'Le poste de responsable financier est vacant.'} Montants simulés par le jeu, sans lien avec les comptes réels du club.</p>`,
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
    corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}`,
    actions: {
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
