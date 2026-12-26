/** Finances : lecture seule, tenues par le responsable financier. */
import { h } from '../noyau/html.js';
import { euros, majuscule, MOIS, salaire } from '../noyau/format.js';
import { carte, vide, onglets, ongletActif, panneau, chiffre, puce, choix, filtres } from '../composants/elements.js';
import { courbe, barres, repartition } from '../composants/graphiques.js';

const ONGLETS = [
  ['ensemble', 'Vue d’ensemble'],
  ['details', 'Détails'],
];
const nomMois = (m, court) =>
  court ? MOIS[+m.slice(5, 7) - 1].slice(0, 4) : `${majuscule(MOIS[+m.slice(5, 7) - 1])} ${m.slice(0, 4)}`;
const budget = (titre, b, max, annuel) => {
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
    )}${reste < 0 ? puce('Dépassement', 'mauvais', 'faTriangleExclamation') : ''}`,
  );
};
/** Budget de la saison, quand les comptes mois par mois n'existent pas encore. */
const annuelles = (f) => ({
  titre: 'Finances',
  corps: h`<div class="chiffres quatre">${chiffre('Trésorerie', euros(f.tresorerie), { ton: 'accent' })}${chiffre('Recettes prévues', euros(f.totalR))}${chiffre('Dépenses prévues', euros(f.totalD))}${chiffre('Résultat prévu', euros(f.totalR - f.totalD))}</div>
    <div class="grille"><div class="c6">${budget('Budget transferts', f.transferts, f.transferts.initial)}</div><div class="c6">${budget('Masse salariale', f.salaires, f.salaires.plafond, true)}</div>
    <div class="c6">${carte(
      'Recettes prévues',
      barres(
        Object.entries(f.recettes)
          .filter(([, v]) => v !== null)
          .sort((a, b) => b[1] - a[1])
          .map(([nom, v]) => ({ nom, v })),
        { fmt: euros, titre: 'Recettes prévues' },
      ),
      { sous: 'Sur la saison' },
    )}</div><div class="c6">${carte('Mois par mois', vide('faCoins', 'Aucun mouvement enregistré.', null, 'Les comptes mensuels ne sont pas encore disponibles.'))}</div></div><p class="doux">Budget simulé par le jeu, sans lien avec les comptes réels du club.</p>`,
});
export function finances(ctx) {
  const { s, q } = ctx,
    f = s.finances;
  if (!f) return { titre: 'Finances', corps: vide('faCoins', 'Les finances du club ne sont pas encore disponibles.') };
  if (!f.mois) return annuelles(f);
  const o = ongletActif(ctx, ONGLETS),
    m = f.mois,
    d = m.at(-1),
    p = m.at(-2);
  const ecart = (a, b) => (p ? `${a >= b ? '+' : '−'}${euros(Math.abs(a - b))} sur un mois` : null);
  const vues = {
    ensemble: () =>
      h`<div class="chiffres quatre">${chiffre('Trésorerie', euros(f.tresorerie), { ton: 'accent', sous: p && ecart(d.tresorerie, p.tresorerie) })}${chiffre('Recettes du mois', euros(d.totalR), { sous: p && ecart(d.totalR, p.totalR) })}${chiffre('Dépenses du mois', euros(d.totalD), { sous: p && ecart(d.totalD, p.totalD) })}${chiffre('Résultat de la saison', euros(m.reduce((t, x) => t + x.totalR - x.totalD, 0)))}</div>
      <div class="grille"><div class="c6">${budget('Budget transferts', f.transferts, f.transferts.initial)}</div><div class="c6">${budget('Masse salariale', f.salaires, f.salaires.plafond, true)}</div>
      <div class="c6">${carte(
        'Trésorerie',
        courbe(
          m.map((x) => nomMois(x.mois, true)),
          [{ nom: 'Trésorerie', valeurs: m.map((x) => x.tresorerie) }],
          { titre: 'Trésorerie en fin de mois', fmt: euros },
        ),
        { sous: 'En fin de mois' },
      )}</div><div class="c6">${carte(
        'Recettes et dépenses',
        courbe(
          m.map((x) => nomMois(x.mois, true)),
          [
            { nom: 'Recettes', valeurs: m.map((x) => x.totalR) },
            { nom: 'Dépenses', valeurs: m.map((x) => x.totalD) },
          ],
          { titre: 'Recettes et dépenses par mois', fmt: euros, min: 0 },
        ),
        { sous: 'Par mois' },
      )}</div></div><p class="doux">Comptes tenus par ${f.responsable}, responsable financier.</p>`,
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
      return h`${filtres(choix('mois', [['', 'Toute la saison'], ...m.map((x) => [x.mois, nomMois(x.mois)]).reverse()], q.mois, 'Période'))}<div class="grille"><div class="c6">${bloc('Recettes', 'recettes', 'totalR')}</div><div class="c6">${bloc('Dépenses', 'depenses', 'totalD')}</div></div>${carte('Mois par mois', h`<div class="tableau-cadre"><table class="tableau"><thead><tr><th>Mois</th><th class="num">Recettes</th><th class="num">Dépenses</th><th class="num">Résultat</th><th class="num">Trésorerie</th></tr></thead><tbody>${[...m].reverse().map((x) => h`<tr><td>${nomMois(x.mois)}</td><td class="num">${euros(x.totalR)}</td><td class="num">${euros(x.totalD)}</td><td class="num ${x.totalR < x.totalD ? 'ton-mauvais' : 'ton-bon'}">${x.totalR >= x.totalD ? '+' : ''}${euros(x.totalR - x.totalD)}</td><td class="num">${euros(x.tresorerie)}</td></tr>`)}</tbody></table></div>`)}`;
    },
  };
  return { titre: 'Finances', corps: h`${onglets(ONGLETS, o)}${panneau(vues[o](), o)}` };
}
