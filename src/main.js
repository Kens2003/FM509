/** Point d'entrée : l'interface du jeu. Le match animé vit dans match.html. */
import '@fontsource-variable/archivo/wdth.css';
import './styles/interface/jetons.css';
import './styles/interface/base.css';
import './styles/interface/coquille.css';
import './styles/interface/composants.css';
import './styles/interface/entree.css';
import './styles/interface/pages.css';
import './styles/interface/carriere.css';
import './styles/interface/tactique.css';
import './styles/interface/ballonDor.css';
import { demarrer } from './interface/application.js';

demarrer(document.getElementById('jeu'));
