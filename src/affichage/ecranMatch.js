/** Écran de match : relie le moteur, le terrain, le bandeau et les boutons. */
import { CONFIG } from '../moteur/config.js';
import { Match } from '../moteur/match.js';
import { creerTerrain } from './terrain.js';
import { creerBandeau } from './bandeau.js';
import { creerVitesse } from './vitesse.js';
import { afficherBilan } from './bilan.js';

const $ = (id) => document.getElementById(id);
const graine = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** equipes : les deux équipes de départ. Rend `changer`, qui prépare un match entre deux autres équipes. */
export function lancerEcranMatch(equipes) {
  const terrain = creerTerrain($('terrain')),
    bandeau = creerBandeau($('bandeau')),
    vitesse = creerVitesse($('vitesse'));
  const { phys, sim } = CONFIG.time;
  let m = new Match(graine(), equipes),
    enCours = false,
    commence = false,
    reste = 0,
    dernier = 0,
    fin = 0,
    aDessiner = true,
    entete = '';

  function nommer() {
    for (const [i, cote] of ['dom', 'ext'].entries()) {
      $(`nom-${cote}`).textContent = equipes[i].code;
      $(`nom-${cote}`).title = equipes[i].name;
      $(`maillot-${cote}`).style.background = equipes[i].couleurs.maillot;
    }
  }
  nommer();

  function majEntete() {
    const score = m.score.join(' – '),
      chrono = m.label();
    if (score + chrono === entete) return;
    entete = score + chrono;
    $('pts').textContent = score;
    $('chrono').textContent = chrono;
  }
  function demarrer(nouveau) {
    if (nouveau) m = new Match(graine(), equipes);
    reste = 0;
    fin = 0;
    entete = '';
    bandeau.reset();
    terrain.reset();
    commence = enCours = true;
    dernier = performance.now();
    $('bilan').hidden = $('lancer').hidden = $('nouveau').hidden = $('equipes').hidden = true;
    $('pause').hidden = false;
    $('pause').textContent = 'Pause';
    vitesse.montrer(true);
  }
  function terminer() {
    enCours = false;
    $('pause').hidden = true;
    vitesse.montrer(false);
    $('nouveau').hidden = $('equipes').hidden = false;
    afficherBilan($('bilan'), m);
    $('nouveau').focus({ preventScroll: true });
  }
  $('lancer').onclick = () => demarrer(false);
  $('nouveau').onclick = () => demarrer(true);
  $('pause').onclick = () => {
    if (m.phase === 'end') return;
    enCours = !enCours;
    $('pause').textContent = enCours ? 'Pause' : 'Reprendre';
  };

  function image(maintenant) {
    const dt = Math.min(0.1, Math.max(0, (maintenant - dernier) / 1000));
    dernier = maintenant;
    if (enCours) {
      reste += dt * sim * vitesse.valeur;
      while (reste >= phys) {
        m.step();
        reste -= phys;
      }
      bandeau.maj(m, dt);
      majEntete();
      if (m.phase === 'end') {
        fin += dt;
        if (fin > 2.4) terminer();
      }
    }
    if (enCours || aDessiner) {
      terrain.draw(m, m.phase === 'end' ? 1 : reste / phys, dt, commence);
      aDessiner = false;
    }
    requestAnimationFrame(image);
  }
  new ResizeObserver(() => {
    terrain.resize();
    aDessiner = true;
  }).observe($('scene'));
  requestAnimationFrame(image);

  /** Remet le terrain au coup d'envoi avec deux nouvelles équipes ; le match attend « Lancer le match ». */
  return function changer(nouvelles) {
    equipes = nouvelles;
    m = new Match(graine(), equipes);
    enCours = commence = false;
    entete = '';
    bandeau.reset();
    terrain.reset();
    nommer();
    majEntete();
    aDessiner = true;
    $('bilan').hidden = $('nouveau').hidden = true;
    $('lancer').hidden = false;
    $('lancer').focus({ preventScroll: true });
  };
}
