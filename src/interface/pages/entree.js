/** Avant la carrière : introduction, menu principal et crédits. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { preferences, regler, mouvementReduit } from '../noyau/preferences.js';
import { lister } from '../noyau/sauvegardes.js';
import { date } from '../noyau/format.js';
import { logo, drapeau, maillot } from '../composants/dessins.js';
import { bouton } from '../composants/elements.js';

const DUREE = 10000;
export function intro(ctx) {
  let fin,
    anims = [];
  const sortir = () => ctx.remplacer('#/');
  return {
    titre: 'FM509',
    plein: true,
    corps: h`<main class="intro">
      <h1 class="invisible" tabindex="-1">FM509</h1>
      <svg class="intro-terrain" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="var(--orange)" stroke-width="2.500" stroke-linecap="round">
        <path pathLength="1" class="i-trait" d="M-20 350H1220"/><path pathLength="1" class="i-ligne" d="M600-20V720"/>
        <circle pathLength="1" class="i-ligne" cx="600" cy="350" r="172"/>
        <path pathLength="1" class="i-ligne" d="M-10 160H190V540H-10M1210 160H1010V540H1210"/><path pathLength="1" class="i-ligne" d="M190 270q70 80 0 160M1010 270q-70 80 0 160"/>
        <path pathLength="1" class="i-passe" d="M90 610Q420 660 600 430T1130 110"/><path pathLength="1" class="i-passe" d="M110 90Q380 40 520 260T1080 600"/></g></svg>
      <div class="intro-maillot">${maillot({ principale: '#ff4000', seconde: '#111111', motif: 'uni', numero: '#ffffff' }, 9, { taille: 150 })}</div>
      <div class="intro-maillot-dix">${maillot({ principale: '#ffffff', seconde: '#ff4000', motif: 'uni', numero: '#111111' }, 10, { taille: 150 })}</div>
      <svg class="intro-ballon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#fff" stroke="#111" stroke-width="3"/><path d="m32 20 11 8-4 13H25l-4-13Z" fill="#111"/><path d="M32 20V4M43 28l16-5M39 41l10 14M25 41 15 55M21 28 5 23" stroke="#111" stroke-width="3"/></svg>
      <div class="intro-logo" aria-hidden="true">${[...'FM5'].map((c) => h`<span>${c}</span>`)}<svg class="logo-zero" viewBox="0 0 60 72"><rect x="6" y="6" width="48" height="60" rx="24"/><path d="M6 36h12M42 36h12"/><circle cx="30" cy="36" r="11"/></svg><span>9</span></div>
      <p class="intro-credits"><b>Uchimaki et OusenSama</b><span>Tous droits réservés</span></p>
      <div class="intro-pied"><label class="case"><input type="checkbox" data-a-change="nePlus"${preferences.intro ? '' : brut(' checked')} /><span>Ne plus rejouer l’introduction</span></label>${bouton('Passer', { action: 'passer', icone: 'faForward' })}</div></main>`,
    actions: { passer: sortir, nePlus: (c) => regler('intro', !c.checked) },
    clavier: (e) => (e.key === 'Escape' || (e.key === 'Enter' && e.target === document.body)) && (sortir(), true),
    monter(el) {
      const reduit = mouvementReduit();
      fin = setTimeout(sortir, reduit ? 3000 : DUREE);
      if (reduit) return;
      const a = (sel, images, delay, duration, easing = 'cubic-bezier(.2,.8,.2,1)') =>
        el
          .querySelectorAll(sel)
          .forEach((n, i) => anims.push(n.animate(images, { delay: delay + i * 110, duration, easing, fill: 'both' })));
      const tracer = [
        { strokeDasharray: 1, strokeDashoffset: 1 },
        { strokeDasharray: 1, strokeDashoffset: 0 },
      ];
      a('.i-trait', tracer, 100, 900, 'ease-in-out');
      a('.i-ligne', tracer, 650, 1000, 'ease-in-out');
      a(
        '.i-passe',
        [
          { strokeDasharray: 1, strokeDashoffset: 1, opacity: 1 },
          { strokeDashoffset: 0, opacity: 1, offset: 0.7 },
          { strokeDasharray: 1, strokeDashoffset: 0, opacity: 0 },
        ],
        2000,
        2600,
        'ease-in-out',
      );
      el.querySelectorAll('.intro-logo > *').forEach((n, i) => {
        const zero = i === 3;
        anims.push(
          n.animate(
            zero
              ? [
                  { transform: 'scale(3.200)', opacity: 0 },
                  { opacity: 1, offset: 0.3 },
                  { transform: 'scale(1)', opacity: 1 },
                ]
              : [
                  {
                    fontStretch: '62%',
                    transform: `translate(${(i - 2) * 90}px, ${i % 2 ? 130 : -130}px)`,
                    opacity: 0,
                  },
                  { fontStretch: '62%', transform: 'translate(0, 0)', opacity: 1, offset: 0.55 },
                  { fontStretch: '125%', transform: 'none', opacity: 1 },
                ],
            { delay: 2200 + i * 260, duration: 1500, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' },
          ),
        );
      });
      a(
        '.intro-maillot',
        [
          { transform: 'translate(-70vw, 60px) rotate(-14deg)', opacity: 0 },
          { transform: 'translate(-16vw, 0) rotate(-4deg)', opacity: 1, offset: 0.4 },
          { transform: 'translate(12vw, 0) rotate(3deg)', opacity: 1, offset: 0.65 },
          { transform: 'translate(75vw, -50px) rotate(12deg)', opacity: 0 },
        ],
        5000,
        2900,
        'cubic-bezier(.45,.05,.4,1)',
      );
      /* le 10 traverse en sens inverse et croise le 9 derrière lui */
      a(
        '.intro-maillot-dix',
        [
          { transform: 'translate(70vw, -40px) rotate(14deg) scale(.9)', opacity: 0 },
          { transform: 'translate(16vw, -26px) rotate(4deg) scale(.9)', opacity: 1, offset: 0.4 },
          { transform: 'translate(-12vw, -26px) rotate(-3deg) scale(.9)', opacity: 1, offset: 0.65 },
          { transform: 'translate(-75vw, 40px) rotate(-12deg) scale(.9)', opacity: 0 },
        ],
        5000,
        2900,
        'cubic-bezier(.45,.05,.4,1)',
      );
      a(
        '.intro-ballon',
        [
          { offsetDistance: '0%', opacity: 0, rotate: '0deg' },
          { opacity: 1, offset: 0.12 },
          { opacity: 1, offset: 0.86 },
          { offsetDistance: '100%', opacity: 0, rotate: '900deg' },
        ],
        5250,
        2700,
        'cubic-bezier(.4,.1,.35,1)',
      );
      a(
        '.intro-logo',
        [
          { transform: 'none' },
          { transform: 'translateY(-46px) scale(.82)', offset: 0.25 },
          { transform: 'translateY(-46px) scale(.82)', offset: 0.75 },
          { transform: 'none' },
        ],
        4900,
        3200,
        'ease-in-out',
      );
      a('.intro-terrain', [{ opacity: 1 }, { opacity: 0.22 }], 7600, 900);
      a(
        '.intro-credits > *',
        [
          { transform: 'translateY(14px)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        8000,
        600,
      );
    },
    quitter() {
      clearTimeout(fin);
      anims.forEach((x) => x.cancel());
      anims = [];
    },
  };
}

const entree = (ic, titre, texte, href, cls = '', plus) =>
  h`<a class="entree-menu ${cls}" href="${href}"><span class="em-ic">${icone(ic)}</span><span class="em-texte"><b>${titre}</b><small>${texte}</small></span>${plus}${icone('faArrowRight')}</a>`;

export function menu() {
  const bonnes = lister().filter((x) => x.sauvegarde),
    d = bonnes[0]?.sauvegarde;
  return {
    titre: 'FM509',
    plein: true,
    corps: h`<main class="menu-principal">
      <svg class="menu-courbes" viewBox="0 0 1400 900" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><g fill="none" stroke="var(--orange)" stroke-width="2"><circle cx="1180" cy="430" r="300"/><path d="M1180-20V920"/><path d="M640 930Q820 260 1420 190"/><path d="M470 930Q760 130 1420 60" stroke-dasharray="3 9"/></g><circle cx="1180" cy="430" r="9" fill="var(--orange)"/></svg>
      <header><h1 tabindex="-1">${logo('geant')}</h1><p>Un club, une saison, vos décisions.</p></header>
      <nav aria-label="Menu principal" class="menu-grille">
        ${entree('faPlay', 'Nouvelle carrière', 'Créez votre manager et lancez la saison 2026-2027.', '#/nouvelle', 'principale')}
        ${entree('faClockRotateLeft', 'Continuer une carrière', d ? h`${d.nom}<br />${d.clubNom || 'Sans club'} · ${date(d.date)}` : 'Aucune carrière enregistrée.', '#/continuer', 'seconde')}
        ${entree('faBullseye', 'Défis', 'Cinq situations de départ, un objectif à tenir.', '#/defis')}
        ${entree('faFutbol', 'Jouer un match test', 'Deux clubs, vos réglages, sans carrière.', '#/match-test')}
        ${entree('faPalette', 'Personnaliser le jeu', 'Maillots, avatars, densité.', '#/personnaliser')}
        ${entree('faEye', 'Voir l’interface', 'Aperçu de tous les écrans, à la tête de Barcelona.', '#/apercu')}
        ${entree('faGear', 'Paramètres', 'Affichage, accessibilité, sauvegardes.', '#/parametres')}
        ${entree('faCopyright', 'Crédits', 'L’équipe de FM509.', '#/credits')}
      </nav>
      <a class="menu-amical" href="#/amical">${drapeau('FRA', 27)}<span>Match amical <b>France – Brésil</b></span>${drapeau('BRE', 27)}${icone('faArrowRight')}</a>
    </main>`,
  };
}

/** Cadre des écrans ouverts depuis le menu principal. */
export const cadre = (titre, corps, { retour = '#/', cls = '', sous } = {}) =>
  h`<main class="cadre ${cls}"><header class="cadre-tete"><a class="btn-ic" href="${retour}" aria-label="Retour" title="Retour">${icone('faArrowLeft')}</a><div><h1 tabindex="-1">${titre}</h1>${sous && h`<p class="doux">${sous}</p>`}</div><a href="#/" class="cadre-logo" aria-label="Menu principal">${logo()}</a></header>${corps}</main>`;

export const credits = () => ({
  titre: 'Crédits',
  plein: true,
  corps: cadre(
    'Crédits',
    h`<div class="credits"><div class="credits-noms"><p>Un jeu de</p><strong>Uchimaki</strong><strong>OusenSama</strong><p>Tous droits réservés</p></div><section class="carte"><div class="carte-corps"><h2>Ressources libres</h2><dl class="fiche"><div><dt>Icônes</dt><dd>Font Awesome Free, licence CC BY 4.0</dd></div><div><dt>Caractères</dt><dd>Archivo, licence SIL Open Font 1.1</dd></div><div><dt>Clubs et joueurs</dt><dd>D’après <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipédia</a> et <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener">licence CC BY-SA 4.0</a>. Notes, valeurs, salaires et finances estimés par le jeu, sans lien avec les clubs ni les joueurs.</dd></div><div><dt>Dessins</dt><dd>Maillots, écussons et terrains originaux</dd></div></dl></div></section></div>`,
  ),
});
