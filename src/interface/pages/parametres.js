/** Personnalisation et réglages : uniquement des options qui agissent réellement. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { ALERTES, OBLIGATOIRES, clePreference } from '../../carriere/alertes.js';
import { preferences, regler, reinitialiser } from '../noyau/preferences.js';
import { stockageDisponible } from '../noyau/stockage.js';
import { carriereOuverte } from '../noyau/session.js';
import { maillot, avatar } from '../composants/dessins.js';
import { bouton, carte, onglets, ongletActif, panneau } from '../composants/elements.js';
import { date, nombre } from '../noyau/format.js';
import { cadre } from './entree.js';
import { listeSauvegardes, actionsSauvegardes } from './carriere.js';

const bascule = (cle, nom, aide) =>
  h`<label class="reglage"><span><b>${nom}</b>${aide && h`<small>${aide}</small>`}</span><input type="checkbox" role="switch" data-a-change="regler" name="${cle}"${preferences[cle] ? brut(' checked') : ''} /></label>`;
const segments = (cle, nom, options, aide) =>
  h`<fieldset class="reglage"><legend><b>${nom}</b>${aide && h`<small>${aide}</small>`}</legend><span class="segments">${options.map(([v, t]) => h`<label><input type="radio" name="${cle}" value="${v}" data-a-change="regler"${preferences[cle] === v ? brut(' checked') : ''} /><span>${t}</span></label>`)}</span></fieldset>`;
const actions = (ctx) => ({
  regler: (c) => {
    regler(c.name, c.type === 'checkbox' ? c.checked : c.value);
    const n = c.name,
      v = c.value;
    ctx.redessiner();
    document
      .querySelector(`input[name="${n}"]${c.type === 'radio' ? `[value="${v}"]` : ''}`)
      ?.focus({ preventScroll: true });
  },
  defaut: async () => {
    if (
      !(await ctx.confirmer({
        titre: 'Réglages par défaut',
        texte: 'Tous les réglages de présentation reviennent à leur valeur d’origine. Vos carrières ne changent pas.',
        oui: 'Réinitialiser',
      }))
    )
      return;
    reinitialiser();
    ctx.redessiner();
  },
});
const TENUE = { principale: '#0c4a8a', seconde: '#ffffff', motif: 'bande' };
const THEME = [
  'theme',
  'Thème',
  [
    ['clair', 'Clair'],
    ['sombre', 'Sombre'],
    ['auto', 'Comme l’appareil'],
  ],
  'Couleurs de l’interface. Le terrain et les maillots ne changent pas.',
];
const DENSITE = [
  'densite',
  'Densité',
  [
    ['normale', 'Aérée'],
    ['compacte', 'Compacte'],
  ],
  'Espace entre les lignes et les cartes',
];

export const personnaliser = (ctx) => ({
  titre: 'Personnaliser le jeu',
  plein: true,
  corps: cadre(
    'Personnaliser le jeu',
    h`<div class="deux-colonnes"><div class="pile">${carte(
      'Présentation',
      h`${segments('maillot', 'Maillots', [
        ['numero', 'Avec numéro'],
        ['uni', 'Sans numéro'],
      ])}${segments('avatar', 'Managers et staff', [
        ['silhouette', 'Silhouette'],
        ['initiales', 'Initiales'],
      ])}${segments(...THEME)}${segments(...DENSITE)}${bascule('apercusSurvol', 'Fiche rapide au survol', 'Affiche l’essentiel d’un joueur quand la souris s’arrête sur son nom.')}${bascule('intro', 'Introduction au lancement')}`,
      { ic: 'faPalette' },
    )}${carte('Non disponible', h`<ul class="indispo"><li>${icone('faLock')}<span><b>Modifier les clubs et les joueurs</b><small>La base de données se gère en dehors du jeu.</small></span></li><li>${icone('faLock')}<span><b>Changer les couleurs de FM509</b><small>Le blanc, le noir et l’orange font partie du jeu.</small></span></li></ul>`)}</div>
    <aside class="carte apercu-perso" aria-label="Résultat"><div>${maillot(TENUE, 10, { taille: 116 })}${avatar({ nom: 'Camille Dorval' }, 104)}</div><table class="tableau"><tbody>${[
      [1, 'Gardien', 'G'],
      [6, 'Milieu', 'MDC'],
      [9, 'Attaquant', 'BU'],
    ].map(
      ([n, t, p]) =>
        h`<tr><td><span class="qui">${maillot(TENUE, n, { taille: 30 })}<span>${t}</span></span></td><td class="num">${p}</td></tr>`,
    )}</tbody></table></aside></div>`,
  ),
  actions: actions(ctx),
});

const ONGLETS = [
  ['affichage', 'Affichage'],
  ['navigation', 'Navigation'],
  ['accessibilite', 'Accessibilité'],
  ['format', 'Langue et formats'],
  ['notifications', 'Notifications'],
  ['sauvegardes', 'Sauvegardes'],
  ['performance', 'Performance'],
  ['apropos', 'À propos'],
];
const RACCOURCIS = [
  ['/', 'Rechercher'],
  ['Espace', 'Continuer, hors des champs et des boutons'],
  ['C', 'Continuer'],
  ['1 à 9', 'Ouvrir une rubrique'],
  ['← →', 'Changer d’onglet'],
  ['Échap', 'Fermer un panneau ou annuler un déplacement'],
];
export function parametres(ctx) {
  const o = ongletActif(ctx, ONGLETS),
    c = carriereOuverte();
  const mouvements = segments(
    'animations',
    'Animations',
    [
      ['completes', 'Complètes'],
      ['reduites', 'Réduites'],
    ],
    'Le réglage de votre appareil est toujours respecté.',
  );
  const corps = {
    affichage: () =>
      carte(
        'Affichage',
        h`${segments('texte', 'Taille du texte', [
          ['normal', 'Normale'],
          ['grand', 'Grande'],
          ['tres-grand', 'Très grande'],
        ])}${segments(...THEME)}${segments(...DENSITE)}${mouvements}${bascule('intro', 'Introduction au lancement')}`,
      ),
    navigation: () =>
      h`${carte('Navigation', h`${bascule('sidebarReduite', 'Barre latérale réduite', 'Garde seulement les icônes, avec leur nom au survol.')}${bascule('raccourcis', 'Raccourcis clavier')}${bascule('apercusSurvol', 'Fiche rapide au survol')}`)}${carte('Raccourcis', h`<dl class="raccourcis">${RACCOURCIS.map(([k, n]) => h`<div><dt><kbd>${k}</kbd></dt><dd>${n}</dd></div>`)}</dl>`)}`,
    accessibilite: () =>
      carte(
        'Accessibilité',
        h`${segments(
          'contraste',
          'Contraste',
          [
            ['normal', 'Normal'],
            ['renforce', 'Renforcé'],
          ],
          'Textes secondaires plus foncés, bordures et repères de focus plus visibles.',
        )}${mouvements}<p class="doux">Tout le jeu se parcourt au clavier. Sur la tactique, Entrée choisit un joueur puis sa destination.</p>`,
      ),
    format: () =>
      carte(
        'Langue et formats',
        h`<div class="reglage"><span><b>Langue</b></span><span>Français</span></div>${segments('formatDate', 'Dates', [
          ['lettres', '15 août 2026'],
          ['chiffres', '15/08/2026'],
        ])}${segments('formatNombre', 'Nombres', [
          ['virgule', '1 250,5'],
          ['point', '1,250.5'],
        ])}<p class="doux">Exemple : ${date('2026-08-15')}, ${nombre(1250.5, 1)}. Les salaires sont toujours en euros et par an.</p>`,
      ),
    notifications: () =>
      h`${carte(
        'Notifications',
        h`${bascule(
          'notifications',
          'Compteur sur la cloche',
          'Les messages importants restent toujours dans la messagerie.',
        )}${bascule(
          'nouvelles',
          'Fenêtre des compétitions',
          'Résultats, classements, finales et titres. Ils restent aussi dans la messagerie.',
        )}`,
      )}${carte(
        'Arrêts pendant une longue avance',
        h`<p class="doux">Quand vous avancez jusqu’à une date, un match, un diplôme ou le mercato, le calendrier s’arrête pour les nouvelles cochées. Votre destination reste toujours respectée.</p>${Object.entries(
          ALERTES,
        ).map(([k, [nom, aide]]) => bascule(clePreference(k), nom, aide))}`,
      )}${carte(
        'Arrêts obligatoires',
        h`<p class="doux">Ceux-ci ne se désactivent pas : le jeu ne décide jamais à votre place.</p><ul class="arrets-obligatoires">${OBLIGATOIRES.map((t) => h`<li>${icone('faLock')}<span>${t}</span></li>`)}</ul>`,
      )}`,
    sauvegardes: () =>
      h`${carte('Sauvegarde', h`${bascule('sauvegardeAuto', 'Sauvegarde automatique', 'Enregistre la carrière après chaque changement.')}${!stockageDisponible && h`<p class="erreur-bloc">Le navigateur refuse l’enregistrement. Exportez votre carrière avant de fermer la page.</p>`}<div class="rang">${c && ctx.s?.mode === 'carriere' ? bouton('Sauvegarder maintenant', { action: 'sauvegarder', genre: 'fort', icone: 'faFloppyDisk' }) : ''}${bouton('Importer', { action: 'importer', icone: 'faUpload' })}</div>`)}${ctx.s?.mode === 'apercu' ? carte(null, h`<p class="doux">Les carrières ne sont pas accessibles depuis l’aperçu.</p>`) : listeSauvegardes()}`,
    performance: () =>
      carte(
        'Performance',
        bascule('effetsLegers', 'Effets légers', 'Retire les ombres et les flous. Utile sur un appareil ancien.'),
      ),
    apropos: () =>
      carte(
        'À propos',
        h`<dl class="fiche"><div><dt>Jeu</dt><dd>FM509</dd></div><div><dt>Auteurs</dt><dd>Uchimaki et OusenSama</dd></div><div><dt>Droits</dt><dd>Tous droits réservés</dd></div></dl><div class="rang">${bouton('Crédits', { href: '#/credits' })}${bouton('Réglages par défaut', { action: 'defaut', icone: 'faRotateLeft' })}</div>`,
      ),
  }[o]();
  const contenu = h`${onglets(ONGLETS, o)}${panneau(h`<div class="pile etroite">${corps}</div>`, o)}`;
  const a = { ...actionsSauvegardes(ctx), ...actions(ctx) };
  if (ctx.s?.mode === 'apercu') delete a.importer;
  return {
    titre: 'Paramètres',
    plein: !ctx.s,
    corps: ctx.s ? contenu : cadre('Paramètres', contenu),
    actions: a,
  };
}
