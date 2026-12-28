/** Ce que l'argent du manager permet : prochain diplôme, frais et solde prévu. Une estimation, jamais une dépense. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { argent, date, pluriel } from '../noyau/format.js';
import { fiche } from './elements.js';

const e = (v) => argent(v / 100);
/** Texte de la bourse, le même à la création et dans l'espace professionnel. */
export const texteBourse = (nom, bourse, cout) =>
  `Une bourse règle ${e(bourse)} directement au centre pour le ${nom[0].toLowerCase() + nom.slice(1)}${cout > bourse ? `, en plus de vos ${e(cout - bourse)}` : ''}. Elle ne se verse pas sur votre compte et ne se donne qu’une fois.`;
/**
 * `x` : rendu de `patrimoine.estimer`, en centimes. `solde` : argent disponible, en centimes. `revenu` : phrase sur les
 * revenus pris en compte. `creation` : le montant peut encore changer.
 */
export function estimation(x, { solde, revenu, creation = false }) {
  const d = x.diplome;
  return h`<div class="estimation">${fiche([
    ['Frais de vie', `${e(x.frais)} par mois`],
    ['Autonomie', x.autonomie === null ? 'Solde stable' : pluriel(x.autonomie, 'mois', 'mois')],
    ...(d
      ? [
          ['Prochain diplôme', `${d.nom}, ${e(d.cout)}`],
          ['Obtention estimée', `${date(d.fin)}, après ${d.mois} mois`],
          ['Après l’inscription', d.possible ? e(d.apres) : 'Inscription impossible aujourd’hui'],
          d.possible && [`Frais jusqu’au diplôme (${d.mensualites.length} prélèvements)`, `−${e(d.total)}`],
          d.possible && ['Solde prévu ce jour-là', h`<strong>${e(d.final)}</strong>`],
        ]
      : [['Prochain diplôme', 'Aucun : vous avez déjà le plus élevé']]),
  ])}${
    d?.bourse
      ? h`<p class="note-argent">${icone('faHandshake')}<span>${texteBourse(d.nom, d.bourse, d.cout)}</span></p>`
      : ''
  }${
    d?.manque
      ? h`<p class="note-argent alerte" role="status">${icone('faTriangleExclamation')}<span>${
          d.possible
            ? `Il manque ${e(d.manque)} pour couvrir tous les frais jusqu’au diplôme. La formation continue quand même : vos dépenses se réduiront à ce qui reste, sans dette.`
            : `Il manque ${e(d.manque)} pour vous inscrire.`
        }${creation ? ' Choisissez un montant plus élevé ou un train de vie plus simple pour l’éviter.' : ' Un train de vie plus simple réduit ce manque.'}</span></p>`
      : ''
  }<p class="doux">Estimation au ${date(d?.debut)}${revenu ? `, ${revenu}` : ''}. Rien n’est dépensé avant l’inscription. Solde pris en compte : ${e(solde)}.</p></div>`;
}
