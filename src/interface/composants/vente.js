/** Mettre un joueur en vente, avec le prix que l'on souhaite. */
import { h } from '../noyau/html.js';
import { euros } from '../noyau/format.js';

/** Ouvre la fenêtre de vente, ou retire le joueur de la liste. Rend vrai si quelque chose a changé. */
export async function basculerVente(ctx, j) {
  if (j.surListe) {
    await ctx.agir('liste', { joueurId: j.id });
    ctx.avis('Joueur retiré de la liste des transferts');
    return true;
  }
  let prix = 0;
  const conseille = Math.round((j.valeur * 1.05) / 1e5) * 1e5,
    r = await ctx.fenetre({
      titre: `Mettre ${j.nom} en vente`,
      corps: h`<p>Les clubs intéressés parlent d’abord à son agent, puis vous écrivent. Un prix trop haut les éloigne ; plusieurs clubs peuvent surenchérir.</p><label class="champ"><span>Prix souhaité</span><span class="champ-ic apres"><input type="number" name="prixListe" min="0" step="100000" value="${conseille}" inputmode="numeric" autofocus /><i>€</i></span><small>Valeur estimée : ${euros(j.valeur)}. Laissez 0 pour ne rien annoncer.</small></label>`,
      boutons: [
        { id: 'non', nom: 'Annuler' },
        { id: 'oui', nom: 'Mettre en vente', genre: 'fort' },
      ],
      surAction(id, d) {
        prix = Math.round(Number(d.querySelector('[name=prixListe]').value) || 0);
        if (id === 'oui' && (prix < 0 || prix > 2e9)) throw new Error('Indiquez un prix entre 0 et 2 milliards.');
      },
    });
  if (r !== 'oui') return false;
  await ctx.agir('liste', { joueurId: j.id, prix });
  ctx.avis('Les clubs intéressés sont prévenus');
  return true;
}
