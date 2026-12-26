/** Où se trouve le joueur : carrière chargée, ou aperçu. Les deux ne se croisent jamais. */
import { SourceCarriere } from '../sources/carriere.js';
import { ouvrir } from '../sources/base.js';
import { ajouterPays } from '../composants/dessins.js';
import * as sauvegardes from './sauvegardes.js';

let carriere = null,
  apercu = null,
  ouverture = null;
const noter = (id) => {
  try {
    if (id) sessionStorage.setItem('fm509.carriere', id);
    else sessionStorage.removeItem('fm509.carriere');
  } catch {
    /* la carrière sera à rouvrir après un rechargement */
  }
};
const notee = () => {
  try {
    return sessionStorage.getItem('fm509.carriere');
  } catch {
    return null;
  }
};
/** Clubs et championnats proposés à la création. */
export async function preparerBase() {
  const r = await ouvrir();
  ajouterPays(r.catalogue.noms);
  return r;
}
export async function ouvrirCarriere(id) {
  const s = sauvegardes.charger(id);
  carriere = await SourceCarriere.ouvrir(s, await preparerBase());
  noter(id);
  return carriere;
}
export function fermerCarriere() {
  carriere = null;
  noter(null);
}
export const carriereOuverte = () => carriere;
export async function sourceDe(espace) {
  if (espace === 'carriere') {
    if (!carriere && notee()) {
      try {
        await ouvrirCarriere(notee());
      } catch (e) {
        if (!(e instanceof sauvegardes.ErreurSauvegarde)) throw e;
        noter(null);
      }
    }
    return carriere;
  }
  return apercu || (ouverture ??= changerApercu('saison').finally(() => (ouverture = null)));
}
/** L'aperçu est ouvert à tous ; son code et les effectifs ne sont téléchargés que si on l'ouvre. */
export async function changerApercu(scenario) {
  const [{ SourceApercu }, raccord] = await Promise.all([import('../../apercu/monde.js'), preparerBase()]);
  apercu = await SourceApercu.ouvrir(scenario, raccord);
  return apercu;
}
/** Clubs proposés à la création d'une carrière dans l'aperçu. */
export const baseApercu = () => sourceDe('apercu');
