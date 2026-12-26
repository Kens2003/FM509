/** Aperçu développeur : tous les états difficiles, réunis pour la revue. */
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { bouton, carte, vide, puce, statutMatch, STATUTS } from '../composants/elements.js';
import { statutOffre, STATUTS_OFFRE } from './transferts.js';

export function etats(ctx) {
  const { s } = ctx;
  if (s.mode !== 'apercu') return null;
  const m = s.matchs.find((x) => x.statut === 'reprogramme');
  const liens = [
    ['Nouvelle carrière', 'nouvelle'],
    ['Match amical', 'amical'],
    ['Titre', 'celebration/titre'],
    ['Montée', 'celebration/montee'],
    ['Relégation', 'celebration/relegation'],
    ['Bilan de saison', 'bilan'],
    ['Nouvelle saison', 'saison-suivante'],
    ['Offre expirée', 'offre/o3'],
    ['Contre-offre', 'offre/o2'],
    ['Page introuvable', 'inconnue'],
    ...(m ? [['Match reprogrammé', 'rencontre/' + m.id]] : []),
  ];
  return {
    titre: 'États des écrans',
    corps: h`<p class="doux">Changez la situation dans le bandeau pour revoir chaque rubrique sans club, avant ou après la saison.</p><div class="grille"><div class="c6">${carte('Écrans particuliers', h`<div class="rang">${liens.map(([n, l]) => bouton(n, { href: lien(l), genre: 'petit' }))}</div>`)}${carte('Boutons', h`<div class="rang">${bouton('Principal', { action: 'aucune', genre: 'fort' })}${bouton('Secondaire', { action: 'aucune' })}${bouton('Discret', { action: 'aucune', genre: 'discret' })}${bouton('Supprimer', { action: 'aucune', genre: 'danger' })}${bouton('Indisponible', { raison: 'Exemple de raison affichée.' })}${bouton('Opération longue', { action: 'longue', genre: 'fort' })}${bouton('Erreur', { action: 'erreur' })}</div>`)}${carte('Rencontres', h`<div class="rang">${Object.keys(STATUTS).map((k) => statutMatch({ statut: k }))}</div>`)}${carte('Offres', h`<div class="rang">${Object.keys(STATUTS_OFFRE).map((k) => statutOffre({ statut: k, echeance: '9999-12-31' }, s))}</div>`)}</div><div class="c6">${carte('Chargement', h`<div class="squelette" role="status" aria-label="Veuillez patienter…"><i></i><i></i><i></i><i></i></div>`)}${carte('Attente', h`<div class="attente"><i class="rotor"></i><p>Veuillez patienter…</p></div>`)}${carte('Absence de données', vide('faFolderOpen', 'Rien à afficher.', bouton('Action utile', { action: 'aucune' })))}${carte('Disponibilité', h`<div class="rang">${puce('Disponible', 'bon', 'faCheck')}${puce('Fatigué', 'moyen', 'faBatteryQuarter')}${puce('Blessé', 'mauvais', 'faKitMedical')}</div>`)}</div></div>`,
    actions: {
      longue: () => new Promise((ok) => setTimeout(ok, 1800)),
      erreur: async () => {
        throw new Error('Connexion interrompue. Réessayez dans un instant.');
      },
    },
  };
}
