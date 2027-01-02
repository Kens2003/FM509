/** Assemble l'interface : routes, barre latérale, barre supérieure, actions et raccourcis. */
import { h, brut } from './noyau/html.js';
import { icone } from './noyau/icones.js';
import { appliquer, preferences, regler, mouvementReduit } from './noyau/preferences.js';
import * as sauvegardes from './noyau/sauvegardes.js';
import {
  ecrituresFinies,
  etatEcriture,
  preparerStockage,
  signalerConflit,
  signalerEchec,
  suivreEtat,
} from './noyau/stockage.js';
import { creerRouteur, lien } from './noyau/routeur.js';
import * as f from './noyau/fenetres.js';
import { date, nombre, cle, euros, ans, pluriel } from './noyau/format.js';
import {
  sourceDe,
  preparerBase,
  changerApercu,
  carriereOuverte,
  fermerCarriere,
  ouvrirCarriere,
} from './noyau/session.js';
import { ecusson, avatar, logo, maillot, drapeau } from './composants/dessins.js';
import { bouton, vide, condition } from './composants/elements.js';
import * as tutoriel from './accueil/tutoriel.js';
import { ouvrirBriefing } from './accueil/briefing.js';
import { basculerVente } from './composants/vente.js';
import { actionsJoueur } from './composants/menuJoueur.js';
import { annoncer, retirerCartes } from './evenements.js';
import { echecSauvegarde, ouvrirAttente, raisonDe } from './attente.js';
import { menuAvance, reprendre, rubanAvance } from './avance.js';
import { PAGES, ENTREE } from './pages/index.js';

export const MENU = [
  ['quartier', 'Quartier général', 'faHouse'],
  ['calendrier', 'Calendrier', 'faCalendarDays'],
  ['messagerie', 'Messagerie', 'faEnvelope'],
  ['effectif', 'Effectif', 'faShirt'],
  ['formation', 'Formation', 'faSeedling'],
  ['tactique', 'Tactique', 'faChessBoard'],
  ['preparation', 'Préparation', 'faDumbbell'],
  ['transferts', 'Transferts', 'faRightLeft'],
  ['finances', 'Finances', 'faCoins'],
  ['personnel', 'Personnel', 'faPeopleGroup'],
  ['selection', 'Ma sélection', 'faFlag'],
  ['competitions', 'Compétitions', 'faTrophy'],
  ['selections', 'Sélections', 'faFlagCheckered'],
  ['monde', 'Monde du football', 'faEarthEurope'],
  ['chiffres', 'Les chiffres de la saison', 'faChartLine'],
  ['emplois', 'Emplois', 'faBriefcase'],
  ['professionnel', 'Espace professionnel', 'faIdCard'],
];
/** Rubriques propres à un emploi : un club se gère, une sélection se convoque. */
const DU_CLUB = new Set(['effectif', 'formation', 'preparation', 'transferts', 'finances', 'personnel']);
const rubriques = (source) =>
  MENU.filter(([id]) => {
    if (id === 'selection') return Boolean(source.selection);
    if (id === 'selections') return Boolean(source.international);
    return !source.selection || !DU_CLUB.has(id);
  });
/** Rubrique mise en avant pour chaque sous-écran. */
const PARENT = {
  rencontre: 'calendrier',
  rapport: 'calendrier',
  journee: 'calendrier',
  match: 'calendrier',
  direct: 'calendrier',
  final: 'calendrier',
  joueur: 'effectif',
  comparer: 'effectif',
  offre: 'transferts',
  proposer: 'transferts',
  contrat: 'transferts',
  staff: 'personnel',
  club: 'monde',
  competition: 'competitions',
  article: 'monde',
  palmares: 'monde',
  'ballon-dor': 'monde',
  manager: 'professionnel',
  presse: 'messagerie',
  bilan: 'chiffres',
};

let racine,
  routeur,
  s = null,
  route = null,
  page = null,
  jeton = 0,
  occupe = false;

export async function demarrer(el) {
  racine = el;
  appliquer();
  signalerEchec(() => f.avis('Sauvegarde impossible : exportez votre carrière avant de fermer la page.', 'mauvais'));
  suivreEtat(majEtatSauvegarde);
  signalerConflit(resoudreConflit);
  await preparerStockage();
  routeur = creerRouteur(afficher);
  brancher();
  if (!location.hash || location.hash === '#/') {
    let deja = false;
    try {
      deja = Boolean(sessionStorage.getItem('fm509.intro'));
      sessionStorage.setItem('fm509.intro', '1');
    } catch {
      /* sans mémoire de session, l'intro suit la préférence */
    }
    if (preferences.intro && !deja) history.replaceState(history.state, '', '#/intro');
  }
  routeur.demarrer();
}

function contexte() {
  return {
    s,
    id: route.id,
    sous: route.sous,
    q: route.q,
    page: route.page,
    aller: (chemin) => routeur.aller(chemin.startsWith('#') ? chemin : lien(chemin)),
    remplacer: (chemin) => routeur.remplacer(chemin.startsWith('#') ? chemin : lien(chemin)),
    maj(q) {
      route = routeur.maj(q);
      redessiner();
    },
    redessiner,
    agir: async (action, donnees) => {
      const r = await s.agir(action, donnees);
      signalerSauvegarde();
      majCoquille();
      return r;
    },
    continuer,
    ...f,
  };
}

async function afficher(r, { retour, y }) {
  const moi = ++jeton;
  page?.quitter?.();
  page = null;
  f.fermerMenu();
  f.cacherBulle();
  fermerPanneaux();
  if (r.espace !== 'carriere') tutoriel.fermer();
  route = r;
  if (r.espace) {
    if (!racine.querySelector('.coquille')) racine.innerHTML = attente();
    let src;
    const patience = setTimeout(() => {
      const z = racine.querySelector('#page');
      if (z) z.innerHTML = attente();
    }, 250);
    try {
      src = await sourceDe(r.espace);
      await src?.preparer?.(r);
    } catch (e) {
      console.error(e);
      if (moi === jeton) echecChargement(r);
      return;
    } finally {
      clearTimeout(patience);
    }
    if (moi !== jeton) return;
    if (!src) return routeur.remplacer(r.espace === 'carriere' ? '#/continuer' : '#/');
    s = src;
    if (!racine.querySelector(`.coquille[data-espace="${r.espace}"]`)) racine.innerHTML = coquille(r.espace);
    majCoquille();
  } else {
    s = null;
    if (AVEC_BASE.includes(r.page)) {
      if (!racine.firstElementChild) racine.innerHTML = attente();
      try {
        await preparerBase();
      } catch (e) {
        console.error(e);
        if (moi === jeton && r.page === 'nouvelle') echecChargement(r);
        if (r.page === 'nouvelle') return;
      }
      if (moi !== jeton) return;
    }
  }
  dessiner(true);
  document.documentElement.classList.toggle('en-match', r.page === 'direct');
  scrollTo(0, y);
  if (!retour) zone().querySelector('h1')?.focus({ preventScroll: true });
  accueillir();
}
/** Premier jour : le briefing, puis le tutoriel s'il est voulu. Ensuite, les événements s'annoncent comme d'habitude. */
function accueillir() {
  if (route.espace === 'carriere' && s.guide?.etat === 'nouveau' && s.monClub && route.page === 'quartier')
    return premierJour(contexte());
  if (route.espace !== 'carriere' || !tutoriel.enCours(s)) {
    tutoriel.fermer();
    return annoncerIci();
  }
  retirerCartes();
  tutoriel.suivre(contexte());
}
async function premierJour(ctx) {
  const moi = jeton,
    choix = await ouvrirBriefing(ctx);
  if (moi !== jeton) return;
  if (choix === 'tuto') return tutoriel.demarrer(ctx);
  await ctx.agir('guide', { etat: 'saute' });
  ctx.redessiner();
  annoncerIci();
}
/** Aide : revoir le briefing, commencer ou reprendre le tutoriel. */
async function ouvrirAide(ctx) {
  const etat = s.guide?.etat,
    commence = ['encours', 'quitte'].includes(etat) && s.guide.etape > 0,
    sans = s.monClub ? null : 'Il faut diriger un club pour suivre le tutoriel.';
  const r = await f.fenetre({
    titre: 'Aide',
    corps: h`<p>Le tutoriel dure quatre à cinq minutes et se passe dans votre club. Vos réglages actuels sont mis de côté.</p>${commence && h`<p class="doux">Vous en étiez à l’étape ${s.guide.etape + 1} sur ${tutoriel.ETAPES.length}.</p>`}${sans && h`<p class="doux">${sans}</p>`}`,
    boutons: [
      { id: 'briefing', nom: 'Revoir le briefing', raison: sans },
      ...(commence ? [{ id: 'debut', nom: 'Recommencer', raison: sans }] : []),
      { id: 'tuto', nom: commence ? 'Reprendre le tutoriel' : 'Commencer le tutoriel', genre: 'fort', raison: sans },
    ],
  });
  if (r === 'briefing') {
    await ouvrirBriefing(ctx, { premier: false });
    redessiner();
  } else if (r === 'debut' || r === 'tuto') await tutoriel.demarrer(ctx, { debut: r === 'debut' || !commence });
}
/** Les grands événements attendent la fin d'un match et ne s'ouvrent que dans la carrière. */
const SANS_ANNONCE = ['direct', 'match', 'final', 'parametres'];
function annoncerIci() {
  if (route.espace !== 'carriere' || SANS_ANNONCE.includes(route.page)) return retirerCartes();
  const moi = jeton;
  annoncer(contexte(), () => moi === jeton).catch((e) => f.avis(e.message, 'mauvais'));
}
/** Écrans du menu principal qui montrent des clubs. */
const AVEC_BASE = ['nouvelle', 'continuer', 'defis', 'match-test'];
function echecChargement(r) {
  page = null;
  racine.innerHTML = h`<main class="cadre echec">${vide(
    'faTriangleExclamation',
    'Les clubs et les joueurs n’ont pas pu être chargés.',
    h`<p>${bouton('Réessayer', { action: 'reessayer', genre: 'fort' })} ${bouton('Menu principal', { href: '#/' })}</p>`,
    'Vérifiez votre connexion. Vos carrières ne sont pas touchées.',
  )}</main>`;
  racine.querySelector('[data-a=reessayer]').onclick = (e) => {
    e.stopPropagation();
    racine.innerHTML = '';
    afficher(r, { retour: false, y: 0 });
  };
}
const zone = () => (route.espace ? racine.querySelector('#page') : racine);

function construire() {
  const ctx = contexte();
  try {
    const fab = (route.espace ? PAGES : ENTREE)[route.page];
    return (fab && fab(ctx)) || introuvable();
  } catch (e) {
    console.error(e);
    return {
      titre: 'Page indisponible',
      corps: vide(
        'faTriangleExclamation',
        'Cette page n’a pas pu s’afficher.',
        bouton('Réessayer', { action: 'recharger', genre: 'fort' }),
      ),
    };
  }
}
const introuvable = () => ({
  titre: 'Page introuvable',
  corps: vide(
    'faCompass',
    'Cette page n’existe pas ou n’est plus disponible.',
    bouton('Revenir', { href: lien(route.espace ? 'quartier' : ''), genre: 'fort' }),
  ),
});

function gabarit(p) {
  if (p.plein) return p.corps;
  return h`<div class="page ${p.cls || ''}">${
    p.fil?.length
      ? h`<nav class="fil" aria-label="Fil d’Ariane">${p.fil.map(([t, l]) => h`<a href="${lien(l)}">${t}</a>${icone('faChevronRight')}`)}<span aria-current="page">${p.titre}</span></nav>`
      : ''
  }${p.entete || h`<div class="page-tete"><h1 tabindex="-1">${p.titre}</h1>${p.actionsTete}</div>`}${p.corps}</div>`;
}
function dessiner(nouveau) {
  page = construire();
  const el = zone();
  el.innerHTML = gabarit(page);
  document.title = page.titre && page.titre !== 'FM509' ? `${page.titre} · FM509` : 'FM509';
  if (nouveau) {
    el.classList.remove('entree');
    void el.offsetWidth;
    el.classList.add('entree');
    reveler(el);
  }
  monter(el, nouveau);
}
function monter(el, nouveau) {
  page.monter?.(el);
  const actif = el.querySelector('.onglets [aria-selected=true]');
  if (actif) actif.parentElement.scrollLeft = actif.offsetLeft - 40;
  if (nouveau) compteurs(el);
}
/** Redessine sans perdre la position, la saisie ni le focus. */
function redessiner() {
  const el = zone(),
    a = document.activeElement,
    y = scrollY,
    glisse = [...el.querySelectorAll('.tableau-cadre, .onglets')].map((x) => x.scrollLeft);
  const cible =
    a && el.contains(a)
      ? a.dataset.filtre
        ? `[data-filtre="${a.dataset.filtre}"]`
        : a.id
          ? `#${CSS.escape(a.id)}`
          : a.dataset.a
            ? `[data-a="${a.dataset.a}"]${a.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : ''}`
            : null
      : null;
  const sel = a?.matches?.('input[type=search], input[type=text]') ? a.selectionStart : null;
  page.quitter?.();
  dessiner(false);
  el.querySelectorAll('.tableau-cadre, .onglets').forEach((x, i) => glisse[i] && (x.scrollLeft = glisse[i]));
  scrollTo(0, y);
  if (route.espace === 'carriere' && tutoriel.enCours(s)) tutoriel.suivre(contexte());
  if (cible) {
    const n = el.querySelector(cible);
    n?.focus({ preventScroll: true });
    if (sel !== null && n?.setSelectionRange) n.setSelectionRange(sel, sel);
  }
}

/* ---------- Mouvement ---------- */
let observateur;
function reveler(el) {
  observateur?.disconnect();
  if (mouvementReduit() || !('IntersectionObserver' in window)) return;
  observateur = new IntersectionObserver(
    (l) =>
      l.forEach((x) => {
        if (!x.isIntersecting) return;
        x.target.classList.add('revele');
        observateur.unobserve(x.target);
      }),
    { rootMargin: '0px 0px -4% 0px' },
  );
  el.querySelectorAll('.carte').forEach((c) => {
    if (c.getBoundingClientRect().top < innerHeight) return;
    c.classList.add('a-reveler');
    observateur.observe(c);
  });
}
function compteurs(el) {
  if (mouvementReduit()) return;
  el.querySelectorAll('[data-compteur]').forEach((n) => {
    const v = +n.dataset.compteur,
      d = +n.dataset.dec,
      debut = performance.now();
    const pas = (t) => {
      const k = Math.min(1, (t - debut) / 650);
      n.textContent = nombre(v * (1 - (1 - k) ** 3), d) + n.dataset.suffixe;
      if (k < 1 && n.isConnected) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  });
}

/* ---------- Coquille ---------- */
const attente = () => h`<div class="attente" role="status"><i class="rotor"></i><p>Veuillez patienter…</p></div>`;
const coquille = (espace) => h`<div class="coquille" data-espace="${espace}">
  <a class="evitement" href="#page" data-a="evitement">Aller au contenu</a>
  <aside class="lateral" id="lateral"><a class="lateral-logo" href="${lien('quartier')}" aria-label="FM509, Quartier général">${logo()}<b class="logo-court" aria-hidden="true">${brut('<svg class="logo-zero" viewBox="0 0 60 72"><rect x="6" y="6" width="48" height="60" rx="24"/><path d="M6 36h12M42 36h12"/><circle cx="30" cy="36" r="11"/></svg>')}</b></a><button type="button" class="reduire" data-a="reduire" data-nom="Déplier le menu" aria-label="Replier ou déplier le menu">${icone('faAnglesLeft')}<span>Replier le menu</span></button><nav aria-label="Rubriques" id="rubriques"></nav><div class="lateral-bas">${espace === 'carriere' && h`<button type="button" data-a="aide" data-nom="Aide et tutoriel">${icone('faCircleQuestion')}<span>Aide et tutoriel</span></button>`}<a href="${lien('parametres')}" data-nom="Paramètres" data-page="parametres">${icone('faGear')}<span>Paramètres</span></a><button type="button" data-a="menuPrincipal" data-nom="Menu principal">${icone('faArrowRightFromBracket')}<span>Menu principal</span></button></div></aside>
  <div class="voile" data-a="fermerLateral"></div>
  <div class="principal"><header class="barre" id="barre"></header><div id="ruban"></div><main id="page" tabindex="-1"></main></div>
</div>`;

const ETATS_SAUVEGARDE = {
  modifie: 'Non enregistrée',
  cours: 'Sauvegarde en cours',
  ok: 'Enregistrée',
  echec: 'Échec de sauvegarde',
  conflit: 'Conflit de sauvegarde',
};
/** Libellé court près de la date ; il suit l'écriture durable, pas seulement la copie en mémoire. */
let conflitOuvert = false;
/** Un autre onglet a pris de l'avance : charger sa version, ou garder la nôtre sous une nouvelle carrière. */
async function resoudreConflit(cle) {
  if (conflitOuvert) return;
  conflitOuvert = true;
  const copie = await f.confirmer({
    titre: 'Version plus récente',
    texte: 'Cette carrière a été modifiée dans un autre onglet.',
    oui: 'Garder ma version en copie',
    non: 'Charger la version récente',
  });
  if (copie) {
    try {
      sauvegardes.dupliquer(cle.replace('carriere.', ''));
      await ecrituresFinies();
    } catch (e) {
      conflitOuvert = false;
      return f.avis(e.message, 'mauvais');
    }
  }
  location.reload();
}
function majEtatSauvegarde() {
  const z = racine.querySelector('.barre-sauvegarde');
  if (!z) return;
  const e = etatEcriture(),
    etat = e === 'ok' && carriereOuverte()?.modifie ? 'modifie' : e;
  z.dataset.etat = etat;
  z.textContent = ETATS_SAUVEGARDE[etat];
}
function majCoquille() {
  if (!s || !racine.querySelector('.coquille')) return;
  const actif = PARENT[route.page] || route.page,
    n = s.nonLus.length;
  racine.querySelector('#rubriques').innerHTML = h`${rubriques(s).map(
    ([id, nom, ic]) =>
      h`<a href="${lien(id)}" data-nom="${nom}"${id === actif ? brut(' aria-current="page"') : ''}>${icone(ic)}<span>${nom}</span>${id === 'messagerie' && n ? h`<b class="pastille" aria-label="${n} non lus">${n}</b>` : ''}</a>`,
  )}`;
  const param = racine.querySelector('[data-page=parametres]');
  if (route.page === 'parametres') param.setAttribute('aria-current', 'page');
  else param.removeAttribute('aria-current');
  const c = s.monClub,
    a = s.arret;
  const texte = a?.type === 'match' ? 'Jour de match' : a?.type === 'saison' ? 'Bilan de saison' : 'Continuer',
    raison = raisonDe(a);
  racine.querySelector('#barre').innerHTML = h`<div class="barre-g">
    <button type="button" class="btn-ic mobile" data-a="ouvrirLateral" aria-label="Ouvrir le menu" aria-controls="lateral">${icone('faBars')}</button>
    <button type="button" class="btn-ic" data-a="reculer" aria-label="Page précédente" title="Page précédente"${routeur.peutReculer ? '' : brut(' disabled')}>${icone('faArrowLeft')}</button>
    <button type="button" class="btn-ic bureau" data-a="avancer" aria-label="Page suivante" title="Page suivante"${routeur.peutAvancer ? '' : brut(' disabled')}>${icone('faArrowRight')}</button>
    ${s.selection ? h`<a class="barre-club" href="${lien('selection')}">${ecusson(s.selection.nation, 32)}<span>${s.selection.nation.nom}</span></a>` : c ? h`<a class="barre-club" href="${lien('club/' + c.id)}">${ecusson(c, 32)}<span>${c.nom}</span></a>` : h`<span class="barre-club">${ecusson(null, 32)}<span>Sans club</span></span>`}</div>
    <button type="button" class="barre-recherche" data-a="rechercher" aria-label="Rechercher">${icone('faMagnifyingGlass')}<span>Rechercher un joueur, un club…</span>${preferences.raccourcis && h`<kbd>/</kbd>`}</button>
    <div class="barre-d"><time class="barre-date" datetime="${s.date}">${icone('faCalendarDay')}<span class="bureau">${date(s.date, s.heure ? 'courte' : 'longue')}</span><span class="mobile">${date(s.date, 'courte')}</span>${s.heure ? h`<b class="barre-heure">${s.heure.replace(':', ' h ')}</b>` : ''}</time>
    ${s.mode === 'carriere' && h`<span class="barre-sauvegarde" role="status"></span>`}
    <button type="button" class="btn-ic cloche" data-a="notifications" aria-label="Notifications${n ? `, ${n} non lues` : ''}" aria-expanded="false">${icone('faBell')}${n && preferences.notifications ? h`<b class="pastille">${n > 99 ? '99+' : n}</b>` : ''}</button>
    <a class="barre-manager" href="${lien('manager')}" aria-label="Profil du manager" title="${s.manager?.nom}">${avatar(s.manager, 34)}</a>
    ${bouton(texte, { action: 'continuer', icone: a?.type === 'match' ? 'faFutbol' : 'faForward', genre: 'fort continuer', raison: a?.type === 'indisponible' ? a.raison : null, attrs: { 'aria-keyshortcuts': 'Space C', title: `Espace — ${texte}` } })}${s.mode === 'carriere' && s.monde ? bouton('', { action: 'menuAvance', icone: 'faCaretDown', genre: 'fort plus-loin', attrs: { 'aria-label': 'Avancer plus loin', title: 'Avancer plus loin', 'aria-haspopup': 'menu' } }) : ''}<small class="barre-raison ${raison ? 'attend' : ''}">${raison ? h`${icone('faHourglassHalf')}${raison}` : preferences.raccourcis ? 'Appuyer sur Espace pour continuer' : ''}</small></div>`;
  racine.querySelector('#ruban').innerHTML = s.mode === 'apercu' ? rubanApercu() : rubanAvance(s);
  majEtatSauvegarde();
}
const rubanApercu = () =>
  h`<div class="ruban">${icone('faFlask')}<b>Aperçu</b><span>Vrais clubs et vrais joueurs. Résultats, blessures, offres et personnel simulés. Aucune carrière n’est touchée.</span><label>Situation <select data-a-change="scenario">${[
    ['saison', 'Milieu de saison'],
    ['debut', 'Saison non commencée'],
    ['fin', 'Saison terminée'],
    ['sansclub', 'Manager sans club'],
  ].map(
    ([v, t]) => h`<option value="${v}"${s.scenario === v ? brut(' selected') : ''}>${t}</option>`,
  )}</select></label><a href="${lien('etats')}">États des écrans</a></div>`;

/** L'action est faite, mais le navigateur n'a pas pu l'enregistrer : le joueur doit le savoir. */
function signalerSauvegarde() {
  if (!s?.echecSauvegarde || document.querySelector('dialog[open]')) return;
  const texte = s.echecSauvegarde;
  echecSauvegarde(contexte(), texte, {
    enregistrer: () => {
      s.sauvegarder();
      s.echecSauvegarde = null;
      f.avis('Partie enregistrée');
    },
    revenir: async () => {
      s = await ouvrirCarriere(s.sauvegarde.id);
      routeur.aller(lien('quartier'));
    },
  });
}

/* ---------- Continuer ---------- */
async function continuer() {
  if (!s) return;
  const a = s.arret;
  if (a?.type === 'indisponible') return f.avis(a.raison, 'mauvais');
  if (['decision', 'offre', 'presse'].includes(a?.type)) return ouvrirAttente(contexte(), a);
  if (a?.type === 'match') return routeur.aller(lien(`match/${a.id}`));
  if (a?.type === 'saison') return routeur.aller(lien('bilan'));
  retirerCartes();
  const r = await s.agir('avancer');
  if (r?.heure) f.avis(`Il est ${r.heure.replace(':', ' h ')}`);
  else if (s.arret?.type === 'match') f.avis('Jour de match');
  else if (r?.matchs) f.avis(pluriel(r.matchs, 'rencontre jouée', 'rencontres jouées'));
  signalerSauvegarde();
  majCoquille();
  redessiner();
  if (['offre', 'presse'].includes(s.arret?.type)) {
    /* la décision qui vient d'arriver se présente seule ; la fermer ne décide rien */
    const moi = jeton;
    await annoncer(contexte(), () => moi === jeton);
    const suite = s.arret;
    if (moi === jeton && !document.querySelector('dialog[open]') && ['offre', 'presse'].includes(suite?.type))
      setTimeout(
        () => moi === jeton && !document.querySelector('dialog[open]') && ouvrirAttente(contexte(), suite),
        60,
      );
  } else annoncerIci();
}

/** Ce qu'il faut en plus à une longue avance : l'arrêt du jour, et le retour au dernier état sûr. */
const contexteAvance = () => ({
  ...contexte(),
  retirerCartes,
  signalerSauvegarde,
  revenir: async () => {
    s = await ouvrirCarriere(s.sauvegarde.id);
    routeur.aller(lien('quartier'));
    majCoquille();
    redessiner();
  },
});

/* ---------- Actions communes ---------- */
const ACTIONS = {
  onglet: (b, ctx) => {
    ctx.maj({ [b.dataset.cle]: b.dataset.id, max: '' });
    zone().querySelector('.panneau')?.classList.add('glisse');
  },
  trier: (b, ctx) => ctx.maj({ [b.dataset.cle]: `${b.dataset.id}:${b.dataset.sens}` }),
  plus: (b, ctx) => ctx.maj({ max: b.dataset.id }),
  effacerFiltres: (b, ctx) =>
    ctx.maj(
      Object.fromEntries(
        Object.keys(ctx.q)
          .filter((k) => !['onglet', 'vue'].includes(k))
          .map((k) => [k, '']),
      ),
    ),
  recharger: () => dessiner(true),
  aide: (_, ctx) => {
    fermerPanneaux();
    return ouvrirAide(ctx);
  },
  reculer: () => history.back(),
  avancer: () => history.forward(),
  continuer,
  menuAvance: (b) => menuAvance(contexteAvance(), b),
  reprendreAvance: () => reprendre(contexteAvance()),
  abandonnerAvance: () => {
    s.interrompre('arreter');
    majCoquille();
    f.avis('Destination oubliée');
  },
  evitement: () => zone().focus(),
  reduire: () => {
    regler('sidebarReduite', !preferences.sidebarReduite);
  },
  ouvrirLateral: () => {
    racine.querySelector('.coquille').classList.add('lateral-ouvert');
    racine.querySelector('#rubriques a').focus();
  },
  fermerLateral: () => fermerLateral(),
  menuPrincipal: async () => {
    const c = carriereOuverte();
    if (route.espace === 'carriere' && c?.modifie) {
      const r = await f.fenetre({
        titre: 'Quitter la carrière',
        corps: h`<p>Des changements ne sont pas encore sauvegardés.</p>`,
        boutons: [
          { id: 'non', nom: 'Annuler' },
          { id: 'sans', nom: 'Quitter sans sauvegarder', genre: 'danger-doux' },
          { id: 'oui', nom: 'Sauvegarder et quitter', genre: 'fort' },
        ],
        surAction: (id) => void (id === 'oui' && c.sauvegarder()),
      });
      if (r !== 'oui' && r !== 'sans') return;
    } else if (route.espace === 'carriere' && preferences.sauvegardeAuto) {
      try {
        c?.sauvegarder();
      } catch (e) {
        f.avis(e.message, 'mauvais');
      }
    }
    if (route.espace === 'carriere') fermerCarriere();
    routeur.aller('#/');
  },
  rechercher: () => ouvrirRecherche(),
  notifications: (b) => basculerNotifications(b),
  toutLu: async (b, ctx) => {
    fermerPanneaux();
    await ctx.agir('lire', {});
    redessiner();
  },
  menuJoueur: (b) => {
    const r = b.getBoundingClientRect();
    menuJoueur(b.dataset.id, r.left, r.bottom + 4, b);
  },
  listeTransferts: (b, ctx) => basculerListe(b.dataset.id, ctx),
};
async function basculerListe(id, ctx) {
  if (await basculerVente(ctx, s.joueur(id))) redessiner();
}
function menuJoueur(id, x, y, retour) {
  const j = s?.joueur(id);
  if (!j) return;
  const ctx = contexte(),
    autre = route.page === 'comparer' && ctx.id !== id ? ctx.id : null,
    groupes = actionsJoueur(ctx, j, { enMatch: route.page === 'direct', autre, basculerListe });
  f.ouvrirMenu(x, y, j.nom, groupes, retour);
}

/* ---------- Panneaux ---------- */
const fermerLateral = () => racine.querySelector('.coquille')?.classList.remove('lateral-ouvert');
function fermerPanneaux() {
  fermerLateral();
  document.querySelector('.panneau-notifs')?.remove();
  racine.querySelector('.cloche')?.setAttribute('aria-expanded', 'false');
}
function basculerNotifications(b) {
  if (document.querySelector('.panneau-notifs')) return fermerPanneaux();
  const l = [...s.nonLus].sort((x, y) => (y.important ? 1 : 0) - (x.important ? 1 : 0));
  const p = document.createElement('section');
  p.className = 'panneau-notifs';
  p.setAttribute('aria-label', 'Notifications');
  p.innerHTML = h`<header><h2>Notifications</h2>${l.length ? h`<button type="button" class="lien-carte" data-a="toutLu">Tout marquer comme lu</button>` : ''}</header>${
    l.length
      ? h`<ul>${l.slice(0, 7).map((m) => h`<li><a href="${lien('messagerie/' + m.id)}" class="${m.important ? 'important' : ''}">${icone(m.important ? 'faCircleExclamation' : 'faEnvelope')}<span><b>${m.objet}</b><small>${m.de} · ${date(m.date, 'courte')}</small></span></a></li>`)}</ul>`
      : vide('faBell', 'Rien de nouveau.')
  }<a class="lien-carte" href="${lien('messagerie')}">Ouvrir la messagerie</a>`;
  racine.querySelector('.principal').append(p);
  b.setAttribute('aria-expanded', 'true');
  p.querySelector('a,button')?.focus();
}

function ouvrirRecherche() {
  if (!s) return;
  let choisi = 0;
  f.fenetre({
    titre: 'Rechercher',
    cls: 'recherche',
    boutons: [],
    corps: h`<label class="champ-ic">${icone('faMagnifyingGlass')}<input type="search" autofocus autocomplete="off" placeholder="Nom d’un joueur, d’un club ou d’une compétition" aria-label="Recherche" role="combobox" aria-expanded="true" aria-controls="trouves" /></label><div id="trouves" role="listbox"></div><p class="doux aide"><kbd>↑</kbd> <kbd>↓</kbd> pour choisir, <kbd>Entrée</kbd> pour ouvrir, <kbd>Échap</kbd> pour fermer</p>`,
    monter(d) {
      const i = d.querySelector('input'),
        z = d.querySelector('#trouves');
      const marquer = () => {
        const l = [...z.querySelectorAll('a')];
        choisi = Math.max(0, Math.min(choisi, l.length - 1));
        l.forEach((a, k) => a.setAttribute('aria-selected', String(k === choisi)));
        l[choisi]?.scrollIntoView({ block: 'nearest' });
      };
      let tour = 0;
      const maj = async () => {
        const n = ++tour,
          r = await resultats(i.value);
        if (n !== tour) return;
        choisi = 0;
        z.innerHTML = r;
        marquer();
      };
      i.addEventListener('input', maj);
      d.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          choisi += e.key === 'ArrowDown' ? 1 : -1;
          marquer();
        } else if (e.key === 'Enter' && e.target === i) {
          e.preventDefault();
          z.querySelectorAll('a')[choisi]?.click();
        }
      });
      maj();
    },
  });
}
export function trouver(source, texte, joueurs = null, n = 6) {
  const t = cle(texte.trim());
  if (!t) return null;
  const garder = (l) =>
    l
      .map((x) => [x, cle(x.nom)])
      .filter(([, k]) => k.includes(t))
      .sort(
        (a, b) =>
          (b[1].split(/[\s-]/).some((m) => m.startsWith(t)) ? 1 : 0) -
            (a[1].split(/[\s-]/).some((m) => m.startsWith(t)) ? 1 : 0) || a[1].localeCompare(b[1]),
      )
      .slice(0, n)
      .map(([x]) => x);
  return {
    joueurs: joueurs ?? garder(source.joueurs),
    clubs: garder(source.clubs),
    competitions: garder(source.competitions),
  };
}
async function resultats(texte) {
  const r = trouver(s, texte, await s.rechercherJoueurs?.(texte, 6));
  if (!r) return h`<p class="doux centre">Saisissez les premières lettres d’un nom.</p>`;
  if (!r.joueurs.length && !r.clubs.length && !r.competitions.length)
    return vide(
      'faMagnifyingGlass',
      `Aucun résultat pour « ${texte.trim()} ».`,
      null,
      'Vérifiez l’orthographe ou essayez un autre nom.',
    );
  const g = (nom, l, f2) => l.length > 0 && h`<h3>${nom}</h3>${l.map(f2)}`;
  return h`${g('Joueurs', r.joueurs, (j) => h`<a role="option" href="${lien('joueur/' + j.id)}">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 30 })}<span>${j.nom}<small>${s.club(j.clubId)?.nom ?? 'Sans club'}</small></span><em>${j.poste}</em></a>`)}${g('Clubs', r.clubs, (c) => h`<a role="option" href="${lien('club/' + c.id)}">${ecusson(c, 30)}<span>${c.nom}<small>${s.competition(c.comp)?.nom ?? ''}</small></span></a>`)}${g('Compétitions', r.competitions, (c) => h`<a role="option" href="${lien('competition/' + c.id)}">${icone('faTrophy')}<span>${c.nom}</span>${drapeau(c.pays)}</a>`)}`;
}

/* ---------- Écoutes ---------- */
async function lancer(nom, b) {
  if (nom === 'aucune') return;
  const a = page?.actions?.[nom] || ACTIONS[nom];
  if (!a || occupe || b.getAttribute('aria-disabled') === 'true') return;
  const r = (() => {
    try {
      return a(b, contexte());
    } catch (e) {
      return Promise.reject(e);
    }
  })();
  if (!(r instanceof Promise)) return;
  /* Une action en cours bloque les suivantes : pas de double envoi. */
  occupe = true;
  const t = setTimeout(() => b.classList.add('charge'), 120);
  try {
    await Promise.race([r, new Promise((ok) => (libere = ok))]);
  } catch (e) {
    f.avis(e.message || 'L’action n’a pas abouti.', 'mauvais');
  } finally {
    clearTimeout(t);
    b.classList.remove('charge');
    occupe = false;
  }
}
let libere = null;

/** Endroits où la barre d'espace a déjà un sens : saisir, cocher, activer, choisir. */
const ESPACE_PRISE =
  'input, select, textarea, button, a[href], summary, label, dialog, [contenteditable], [role=menuitem], [role=tab], [role=option], [role=slider]';
let enfoncee = false;
addEventListener('keyup', (e) => e.key === ' ' && (enfoncee = false));
addEventListener('blur', () => (enfoncee = false));
function espace(e) {
  if (!preferences.raccourcis || !s || route.page === 'direct') return;
  if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.target.closest?.(ESPACE_PRISE)) return;
  /* ici, Espace ne fait jamais défiler la page, même quand elle ne continue pas */
  e.preventDefault();
  if (e.repeat || occupe || enfoncee) return;
  enfoncee = true;
  if (document.querySelector('dialog[open], .menu-contexte, .panneau-notifs, .fantome')) return;
  if (racine.querySelector('.coquille.lateral-ouvert')) return;
  const b = racine.querySelector('.continuer');
  if (b && !b.disabled) lancer('continuer', b);
}
function brancher() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (a && a.getAttribute('href') === location.hash) {
      e.preventDefault();
      fermerPanneaux();
      scrollTo({ top: 0, behavior: mouvementReduit() ? 'auto' : 'smooth' });
      return;
    }
    const b = e.target.closest('[data-a]');
    if (b && !b.disabled) {
      if (b.tagName === 'A') e.preventDefault();
      lancer(b.dataset.a, b);
      return;
    }
    const n = document.querySelector('.panneau-notifs');
    if (n && !n.contains(e.target)) fermerPanneaux();
    const l = e.target.closest('tr[data-lien]');
    if (l && !e.target.closest('a,button,input,select') && !getSelection().toString()) routeur.aller(l.dataset.lien);
  });
  const filtrer = (e) => {
    const c = e.target.closest?.('[data-filtre]');
    if (c)
      return contexte().maj({ [c.dataset.filtre]: c.type === 'checkbox' ? (c.checked ? '1' : '') : c.value, max: '' });
    if (e.type === 'change' && e.target.dataset?.aChange === 'scenario') {
      const v = e.target.value;
      return changerApercu(v).then(() => {
        jeton++;
        location.hash === '#/apercu/quartier' ? routeur.demarrer() : routeur.aller('#/apercu/quartier');
      });
    }
    if (e.type === 'change' && e.target.dataset?.aChange)
      page?.actions?.[e.target.dataset.aChange]?.(e.target, contexte());
  };
  document.addEventListener('change', (e) => e.target.type !== 'search' && filtrer(e));
  document.addEventListener('input', (e) => e.target.type === 'search' && filtrer(e));

  document.addEventListener('contextmenu', (e) => {
    const c = e.target.closest('[data-joueur]');
    if (!c || !s) return;
    /* au doigt, l'appui long sur le terrain sert à glisser un joueur */
    if (e.pointerType === 'touch' && c.closest('.terrain-tactique, .banc')) return e.preventDefault();
    e.preventDefault();
    if (document.querySelector('.menu-contexte')) return;
    menuJoueur(c.dataset.joueur, e.clientX, e.clientY);
  });
  /* Appui long : iOS n'envoie pas « contextmenu ». */
  let appui, x0, y0;
  document.addEventListener(
    'touchstart',
    (e) => {
      const c = e.target.closest('[data-joueur]');
      if (!c || !s || c.closest('.terrain-tactique, .banc')) return;
      [x0, y0] = [e.touches[0].clientX, e.touches[0].clientY];
      appui = setTimeout(() => {
        menuJoueur(c.dataset.joueur, x0, y0);
        document.addEventListener('click', (z) => (z.preventDefault(), z.stopPropagation()), {
          capture: true,
          once: true,
        });
      }, 520);
    },
    { passive: true },
  );
  for (const n of ['touchend', 'touchcancel']) document.addEventListener(n, () => clearTimeout(appui));
  document.addEventListener(
    'touchmove',
    (e) => Math.hypot(e.touches[0].clientX - x0, e.touches[0].clientY - y0) > 9 && clearTimeout(appui),
    { passive: true },
  );

  /* Aperçu au survol, infobulles et valeurs des graphiques. */
  let survol;
  const montrer = (e) => {
    const c = e.target.closest?.('[data-info], [data-bulle], .lateral [data-nom], a[data-joueur]');
    clearTimeout(survol);
    f.cacherBulle();
    if (!c) return;
    if (c.dataset.info) return f.montrerBulle(c, h`${c.dataset.info}`);
    if (c.dataset.bulle) return f.montrerBulle(c, h`${c.dataset.bulle}`);
    if (c.dataset.nom)
      return (
        document.documentElement.dataset.sidebar === 'reduite' &&
        innerWidth > 1023 &&
        f.montrerBulle(c, h`${c.dataset.nom}`, 'cote')
      );
    if (!preferences.apercusSurvol || !matchMedia('(hover: hover)').matches || e.type !== 'pointerover') return;
    survol = setTimeout(() => {
      const j = s?.joueur(c.dataset.joueur);
      if (!j || !c.isConnected) return;
      f.montrerBulle(
        c,
        h`<div class="mini-fiche">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 40 })}<div><b>${j.nom}</b><small>${j.poste} · ${ans(j)} · ${s.club(j.clubId)?.nom ?? 'Sans club'}</small><small>${j.valeur ? euros(j.valeur) : ''}</small>${condition(j)}</div></div>`,
      );
    }, 380);
  };
  document.addEventListener('pointerover', montrer);
  document.addEventListener('focusin', montrer);

  document.addEventListener('keydown', (e) => {
    const onglet = e.target.closest?.('[role=tab]');
    if (onglet && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const l = [...onglet.parentElement.children],
        i = l.indexOf(onglet);
      e.preventDefault();
      const v =
        l[
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? l.length - 1
              : (i + (e.key === 'ArrowRight' ? 1 : -1) + l.length) % l.length
        ];
      const id = v.id;
      v.click();
      document.getElementById(id)?.focus({ preventScroll: true });
      return;
    }
    /* La page passe d'abord : Échap y abandonne un déplacement ou une sélection. */
    if (page?.clavier?.(e)) return;
    if (e.key === ' ') return espace(e);
    if (e.key === 'Escape') {
      f.cacherBulle();
      if (document.querySelector('.panneau-notifs')) {
        fermerPanneaux();
        racine.querySelector('.cloche')?.focus();
      } else fermerLateral();
      return;
    }
    if (!preferences.raccourcis || !s || e.target.closest('input, select, textarea, dialog') || e.metaKey || e.altKey)
      return;
    if (e.key === '/' || (e.ctrlKey && e.key === 'k')) {
      e.preventDefault();
      ouvrirRecherche();
    } else if (!e.ctrlKey && e.key === 'c' && route.page !== 'direct') {
      const b = racine.querySelector('.continuer');
      if (b && !b.disabled) lancer('continuer', b);
    } else if (!e.ctrlKey && /^[1-9]$/.test(e.key) && route.page !== 'direct')
      routeur.aller(lien((s ? rubriques(s) : MENU)[e.key - 1][0]));
  });
  addEventListener('popstate', () => libere?.());
  addEventListener('beforeunload', (e) => {
    if (carriereOuverte()?.modifie || etatEcriture() !== 'ok') e.preventDefault();
  });
}
