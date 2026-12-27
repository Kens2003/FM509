/** Écran de match : relie le moteur, le terrain, le bandeau et les boutons. */
import { CONFIG } from '../moteur/config.js';
import { Match } from '../moteur/match.js';
import { creerTerrain } from './terrain.js';
import { creerBandeau } from './bandeau.js';
import { creerVitesse } from './vitesse.js';
import { afficherBilan } from './bilan.js';
import { TRANSITION, choisirMoments, eclairer, rythme } from './tempsForts.js';

const $ = (id) => document.getElementById(id);
const graine = () => crypto.getRandomValues(new Uint32Array(1))[0];

/**
 * equipes : les deux équipes de départ. Rend `changer`, qui prépare un match entre deux autres équipes.
 * `suivi` est facultatif : { mitemps(), fin(), creer(graine, equipes, ordres), graine }. Avec `mitemps`, le match attend
 * `changer.reprendre()` à chaque pause.
 * `changer` porte aussi de quoi lire le match et le suspendre, sans toucher à la simulation.
 */
export function lancerEcranMatch(equipes, suivi = {}) {
  const terrain = creerTerrain($('terrain')),
    bandeau = creerBandeau($('bandeau')),
    vitesse = creerVitesse($('vitesse'), suivi.vitesse);
  const { phys, sim } = CONFIG.time;
  const creer = (g, ordres) => suivi.creer?.(g, equipes, ordres) ?? new Match(g, equipes);
  let m = creer(suivi.graine ?? graine()),
    enCours = false,
    commence = false,
    reste = 0,
    dernier = 0,
    fin = 0,
    aDessiner = true,
    entete = '',
    pause = 0,
    prevenu = 0,
    /* temps forts : lecture d'avance en cours, puis moments choisis et temps déjà passé */
    eclaireur = null,
    resume = null,
    /* une seconde copie du match prend de l'avance pendant qu'une action se regarde */
    relais = null;

  function nommer() {
    for (const [i, cote] of ['dom', 'ext'].entries()) {
      $(`nom-${cote}`).textContent = equipes[i].code;
      $(`nom-${cote}`).title = equipes[i].name;
      $(`maillot-${cote}`).style.background = equipes[i].couleurs.maillot;
    }
  }
  nommer();

  function majEntete() {
    const s = m.tab?.tirs?.map((l) => l.filter(Boolean).length),
      score = m.score.join(' – ') + (s ? ` (${s.join(' – ')})` : ''),
      chrono = m.label();
    if (score + chrono === entete) return;
    entete = score + chrono;
    $('pts').textContent = score;
    $('chrono').textContent = chrono;
  }
  function demarrer(nouveau) {
    if (nouveau) m = creer(graine());
    reste = 0;
    fin = 0;
    pause = prevenu = 0;
    eclaireur = resume = relais = null;
    vitesse.cocher(false);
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
    suivi.fin?.();
  }
  $('lancer').onclick = () => demarrer(false);
  $('nouveau').onclick = () => demarrer(true);
  function basculer(oui) {
    if (!commence || m.phase === 'end') return;
    enCours = oui;
    $('pause').textContent = enCours ? 'Pause' : 'Reprendre';
  }
  $('pause').onclick = () => basculer(!enCours);
  const voile = $('voile');
  function voiler(texte) {
    voile.hidden = !texte;
    if (texte && voile.lastElementChild.textContent !== texte) voile.lastElementChild.textContent = texte;
  }
  /**
   * Prépare l'action suivante en arrière-plan. À la fin de l'action regardée, les deux copies s'échangent : même graine,
   * mêmes ordres, mêmes pas, donc même match. Elle s'arrête avant une mi-temps, que le manager doit voir passer.
   */
  function avancerRelais() {
    const suivant = resume.moments.find((x) => x.de > m.pas + 40);
    if (!suivant) return;
    if (relais?.ordres !== m.journalOrdres.length || relais.m.pas > suivant.de) {
      relais = { m: creer(m.seed, [...m.journalOrdres]), ordres: m.journalOrdres.length, barre: 0 };
    }
    if (relais.barre >= m.half) return;
    relais.barre = 0;
    const limite = performance.now() + 7;
    while (relais.m.pas < suivant.de && performance.now() < limite) {
      relais.m.step();
      if (relais.m.half > m.half || (relais.m.phase !== 'play' && relais.m.half === m.half)) {
        relais.barre = m.half;
        return;
      }
    }
  }
  /** Vrai si la copie avancée attend déjà au début de l'action suivante : elle prend la place du match affiché. */
  function relayer(vers) {
    if (!relais || relais.barre || relais.m.pas !== vers || relais.m.journalOrdres.length !== m.journalOrdres.length)
      return false;
    [m, relais.m] = [relais.m, m];
    return true;
  }
  /** Lit le match d'avance avec les ordres donnés jusqu'ici, pour savoir où sont les occasions. */
  function lireDavance() {
    const { seed } = m,
      ordres = [...(m.journalOrdres ?? [])];
    resume = null;
    eclaireur = Object.assign(
      eclairer(() => creer(seed, ordres)),
      { ordres: ordres.length },
    );
  }
  vitesse.surTempsForts = (oui) => {
    eclaireur = resume = relais = null;
    voiler(null);
    if (oui) lireDavance();
  };
  /** Pas à jouer pour cette image en temps forts : { pas } ou { saut } ; `null` pendant la lecture d'avance. */
  function pasTempsForts(dt) {
    if (resume && resume.ordres !== m.journalOrdres.length) {
      /* un ordre change la suite : on relit, sans oublier le temps déjà regardé */
      const passe = resume.passe;
      lireDavance();
      eclaireur.passe = passe;
    }
    if (!resume) {
      voiler('Repérage des temps forts…');
      if (!eclaireur.avancer(44)) return null;
      const { fin: terme, moments, prolongation, temps } = eclaireur.resultat,
        passe = eclaireur.passe ?? 0;
      resume = {
        ...{ terme, passe, ordres: eclaireur.ordres, attente: 0 },
        moments: choisirMoments(moments, terme, m.pas, { deja: passe, prolongation, temps }),
      };
    }
    resume.passe += dt;
    const r = rythme(m, resume.moments, resume.terme);
    if (!r.montre) {
      resume.attente = TRANSITION;
      if (relayer(r.vers)) return null;
      voiler(`${m.minute()}e minute`);
      return { saut: r.vers };
    }
    if (resume.attente > 0) {
      resume.attente -= dt;
      voiler(`${m.minute()}e minute`);
      return null;
    }
    voiler(null);
    avancerRelais();
    return { pas: r.pas * dt };
  }

  function image(maintenant) {
    const ecoule = Math.max(0, (maintenant - dernier) / 1000),
      dt = Math.min(0.1, ecoule);
    dernier = maintenant;
    if (enCours) {
      /* les temps forts suivent l'horloge réelle, une image lente comprise ; un onglet caché ne compte pas */
      const forts = vitesse.tempsForts && m.pause === false ? pasTempsForts(Math.min(0.25, ecoule)) : undefined;
      if (forts === undefined) voiler(null);
      reste += forts === undefined ? dt * sim * vitesse.valeur : (forts?.pas ?? 0) * phys;
      /* entre deux actions, tout ce qui tient dans l'image est joué d'un trait */
      const saut = forts?.saut ?? -1,
        limite = performance.now() + 30;
      if (saut > m.pas) reste = phys;
      while (reste >= phys && m.phase !== 'end') {
        m.step();
        if (m.pas >= saut || performance.now() > limite) reste -= phys;
        /* la pause est vue dès son premier pas, même si une image lente en regroupe beaucoup */
        if (suivi.mitemps && pause < m.half && m.phase === 'half') {
          reste = 0;
          pause = m.half;
        }
      }
      bandeau.maj(m, dt);
      majEntete();
      if (pause > prevenu) {
        prevenu = pause;
        voiler(null);
        basculer(false);
        suivi.mitemps(m.half);
      }
      if (m.phase === 'end') {
        voiler(null);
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
  function changer(nouvelles) {
    equipes = nouvelles;
    m = creer(graine());
    enCours = commence = false;
    pause = prevenu = 0;
    eclaireur = resume = relais = null;
    voiler(null);
    entete = '';
    bandeau.reset();
    terrain.reset();
    nommer();
    majEntete();
    aDessiner = true;
    $('bilan').hidden = $('nouveau').hidden = true;
    $('lancer').hidden = false;
    $('lancer').focus({ preventScroll: true });
  }
  Object.defineProperties(changer, {
    match: { get: () => m },
    commence: { get: () => commence },
    enCours: { get: () => enCours },
  });
  return Object.assign(changer, {
    suspendre: () => basculer(false),
    reprendre: () => basculer(true),
  });
}
