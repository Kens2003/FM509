import './styles/match.css';
import { lancerEcranMatch } from './affichage/ecranMatch.js';
import { installerChoix } from './affichage/choixEquipes.js';
import { FRANCE } from './donnees/equipes/france.js';
import { BRESIL } from './donnees/equipes/bresil.js';

installerChoix([FRANCE, BRESIL], lancerEcranMatch([FRANCE, BRESIL]));
