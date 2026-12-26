/**
 * Page du match animé. Seule, elle joue France – Brésil et permet de choisir deux clubs de la base.
 * Dans l'interface, la page parente fournit les équipes et reçoit les étapes du match.
 */
import './styles/match.css';
import { lancerEcranMatch } from './affichage/ecranMatch.js';
import { installerChoix } from './affichage/choixEquipes.js';
import { FRANCE } from './donnees/equipes/france.js';
import { BRESIL } from './donnees/equipes/bresil.js';

const demande = (window.parent !== window && window.parent.fm509Match) || {},
  ecran = lancerEcranMatch(demande.equipes || [FRANCE, BRESIL], demande.suivi);

/* Une rencontre du calendrier a déjà ses deux équipes : seul le match amical laisse choisir. */
if (demande.equipes && !demande.choisies) document.documentElement.classList.add('equipes-fixes');
else
  installerChoix([FRANCE, BRESIL], (equipes) => {
    ecran(equipes);
    demande.choisies?.(equipes);
  });
demande.pret?.(ecran);
