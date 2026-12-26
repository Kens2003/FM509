/** Où se trouve le joueur : carrière chargée, ou aperçu. Les deux ne se croisent jamais. */
import { SourceCarriere } from '../sources/carriere.js';
import { ouvrir } from '../sources/base.js';
import { ajouterPays } from '../composants/dessins.js';
import * as sauvegardes from './sauvegardes.js';

let carriere = null,
  apercu = null;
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
  carriere = new SourceCarriere(s, await preparerBase());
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
  return apercu || changerApercu('saison');
}
/** L'aperçu est ouvert à tous ; son monde fictif n'est téléchargé que si on l'ouvre. */
export async function changerApercu(scenario) {
  const { SourceApercu } = await import('../../apercu/monde.js');
  apercu = new SourceApercu(scenario);
  return apercu;
}
/** Clubs proposés à la création d'une carrière dans l'aperçu. */
export const baseApercu = () => sourceDe('apercu');
