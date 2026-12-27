/**
 * Tutoriel : on apprend en jouant, sur les vrais écrans. Une aide montre où cliquer, dit ce que cela change et comment
 * revenir. Rien n'est bloqué : on peut passer une étape, quitter, recharger et reprendre. Les essais de composition se
 * font sur un brouillon : les réglages d'avant sont gardés et reviennent quand on quitte.
 */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { euros } from '../noyau/format.js';
import { bouton } from '../composants/elements.js';
import { compoCourante } from '../pages/tactique.js';
import { apercu } from '../composants/paiement.js';

const premierRapport = (s) => s.rapportsRecrutement[0]?.joueurId ?? null;
/** Deux joueurs du même poste, repérés par nos recruteurs. */
export function ciblesProches(s) {
  const l = s.rapportsRecrutement.map((r) => ({ id: r.joueurId, besoin: r.besoin }));
  for (const a of l) {
    const b = l.find((x) => x.id !== a.id && x.besoin === a.besoin);
    if (b) return [a.id, b.id];
  }
  return l.length > 1 ? [l[0].id, l[1].id] : null;
}
const formeCompo = (s) => {
  const c = compoCourante(s);
  return { xi: c.xi.join(), consignes: JSON.stringify(c.consignes) };
};

/**
 * Étapes. `chemin` : écran où elle se passe ; `cible` : ce qu'il faut montrer ; `fait` : vrai quand c'est appris ;
 * `manque` : pourquoi elle est impossible aujourd'hui, ou null.
 */
export const ETAPES = [
  {
    ...{ id: 'joueur', titre: 'Ouvrir la fiche d’un joueur', chemin: () => 'effectif' },
    cible: '.tableau a.lien-joueur',
    consigne: 'Cliquez sur le nom d’un joueur.',
    change: 'Sa fiche réunit ses qualités, son contrat et son temps de jeu.',
    retour: 'La flèche en haut à gauche ramène à l’effectif.',
    fait: (ctx) => ctx.page === 'joueur',
    manque: (s) => (s.effectif().length ? null : 'Votre effectif est vide pour le moment.'),
  },
  {
    ...{ id: 'onze', titre: 'Échanger deux joueurs', chemin: () => 'tactique?volet=banc' },
    cible: '.terrain-tactique',
    consigne: 'Touchez un joueur, puis un coéquipier ou un remplaçant.',
    change: 'Ils échangent leur place dans le onze.',
    retour: 'Le bouton « Annuler », au-dessus du terrain, défait le dernier échange.',
    fait: (ctx, depart) => formeCompo(ctx.s).xi !== depart.xi,
    manque: (s) => (s.effectif().length > 11 ? null : 'Il faut au moins douze joueurs pour faire un échange.'),
  },
  {
    ...{ id: 'consigne', titre: 'Choisir une consigne', chemin: () => 'tactique?volet=consignes' },
    cible: '.axes',
    consigne: 'Choisissez une carte différente, par exemple « Verticale ».',
    change: 'Le petit terrain montre où l’équipe se place avec ce choix.',
    retour: '« Revenir à… », au-dessus des cartes, remet le choix précédent.',
    fait: (ctx, depart) => formeCompo(ctx.s).consignes !== depart.consignes,
  },
  {
    ...{ id: 'comparer', titre: 'Comparer deux cibles', chemin: (s) => `comparer/${ciblesProches(s)[0]}` },
    cible: '.cmp-joueur.a-choisir',
    consigne: (s) => `Ajoutez un second joueur, par exemple ${s.joueur(ciblesProches(s)[1]).nom}.`,
    change: 'Les barres montrent qui est devant, qualité par qualité.',
    retour: '« Changer » remplace l’un des deux joueurs.',
    aide: { nom: 'Le choisir pour moi', faire: (ctx) => ctx.remplacer(`comparer/${ciblesProches(ctx.s).join('/')}`) },
    fait: (ctx) => ctx.page === 'comparer' && Boolean(ctx.sous),
    manque: (s) => (ciblesProches(s) ? null : 'Vos recruteurs n’ont pas encore deux joueurs à vous proposer.'),
  },
  {
    ...{ id: 'finances', titre: 'Lire les finances', chemin: () => 'finances' },
    cible: '#onglet-onglet-details, .onglets',
    consigne: 'Regardez votre marge, puis ouvrez l’onglet « Détails ».',
    change: 'Vous y voyez ce qui entre et ce qui sort chaque mois.',
    retour: 'L’onglet « Vue d’ensemble » ramène à la marge restante.',
    fait: (ctx) => ctx.page === 'finances' && ctx.q.onglet === 'details',
    manque: (s) => (s.finances ? null : 'Les comptes du club ne sont pas encore disponibles.'),
  },
  {
    ...{ id: 'negocier', titre: 'Négocier un achat', chemin: () => 'transferts' },
    cible: '.panneau',
    consigne: 'Entraînez-vous avec un faux vendeur. Aucune offre n’est envoyée.',
    change: 'Vous voyez les paiements et la réponse du club.',
    retour: 'Fermez la fenêtre : rien n’est engagé.',
    aide: { nom: 'Ouvrir la négociation d’essai', genre: 'fort', faire: (ctx) => negocier(ctx) },
    fait: (ctx, depart) => Boolean(depart.negocie),
    manque: (s) => (premierRapport(s) ? null : 'Aucune cible n’est connue de vos recruteurs pour cet exercice.'),
  },
  {
    ...{ id: 'match', titre: 'Préparer le match', chemin: () => 'quartier' },
    cible: '.affiche footer .btn',
    consigne: 'Ouvrez la préparation de votre prochain match.',
    change: 'Vous y vérifiez le onze et l’adversaire avant le coup d’envoi.',
    retour: 'Le menu « Quartier général » reste toujours à gauche.',
    fait: (ctx) => ctx.page === 'match',
    manque: (s) => (s.prochains(s.clubId, 1).length ? null : 'Aucun match n’est encore programmé.'),
  },
];

/* ---------- Négociation d'essai ---------- */
/** Réponse d'un vendeur imaginaire : { oui, demande, texte }. `tour` compte les offres déjà faites. */
export function reponseVendeur({ valeur, offre, versements = 1, tour = 0 }) {
  const plancher = valeur * (1.12 - 0.05 * Math.min(tour, 2)),
    /* attendre son argent a un prix */
    pese = offre * (1 - 0.03 * (versements - 1));
  if (pese >= plancher) return { oui: true, texte: 'Le club accepte. Il resterait à convaincre le joueur.' };
  const demande = Math.round((plancher * (1 + 0.03 * (versements - 1)) * 1.02) / 1e5) * 1e5;
  return pese < valeur * 0.7
    ? { oui: false, demande, texte: `Offre jugée trop basse. Le club parle de ${euros(demande)}.` }
    : {
        ...{ oui: false, demande },
        texte: `Le club fait une contre-proposition : ${euros(demande)}${versements > 1 ? ', ou un peu moins si vous payez en une fois' : ''}.`,
      };
}
async function negocier(ctx) {
  const { s } = ctx,
    j = s.joueur(premierRapport(s)),
    vendeur = s.club(j.clubId);
  let tour = 0,
    fini = false;
  const lire = (d) => ({
    montant: Math.max(0, Math.round(Number(d.querySelector('[name=essaiMontant]').value) || 0)),
    versements: Number(d.querySelector('[name=essaiVersements]').value),
  });
  await ctx.fenetre({
    titre: 'Négociation d’essai',
    cls: 'essai-negociation',
    corps: h`<p class="essai-mention">${icone('faFlask')}Exercice : aucune offre n’est envoyée à ${vendeur.nom}.</p><p>${j.nom}, estimé à <b>${euros(j.valeur)}</b>. Commencez un peu en dessous et voyez la réponse.</p><div class="champs"><label class="champ"><span>Votre offre</span><span class="champ-ic apres"><input type="number" name="essaiMontant" min="0" step="500000" value="${Math.round((j.valeur * 0.9) / 5e5) * 5e5}" inputmode="numeric" autofocus /><i>€</i></span></label><label class="champ"><span>Paiement</span><select name="essaiVersements"><option value="1">En une fois</option><option value="2">En deux ans</option><option value="3">En trois ans</option></select></label></div><div class="essai-apercu"></div><p class="essai-reponse" role="status"></p>`,
    boutons: [
      { id: 'fermer', nom: 'Terminer l’exercice' },
      { id: 'offre', nom: 'Faire cette offre', genre: 'fort' },
    ],
    monter(d) {
      const maj = () => {
        d.querySelector('.essai-apercu').innerHTML = apercu(s, lire(d));
      };
      d.addEventListener('input', maj);
      d.addEventListener('change', maj);
      maj();
    },
    surAction(id, d) {
      if (id !== 'offre') return true;
      const x = lire(d),
        r = reponseVendeur({ valeur: j.valeur, offre: x.montant, versements: x.versements, tour: tour++ });
      fini = true;
      d.querySelector('.essai-reponse').className = `essai-reponse ${r.oui ? 'oui' : 'non'}`;
      d.querySelector('.essai-reponse').textContent = r.texte;
      return false;
    },
  });
  if (fini) noter(ctx, { negocie: true });
}

/* ---------- Conduite ---------- */
let vue = null,
  derniere = null,
  minuterie = null;
export const enCours = (s) => s?.guide?.etat === 'encours';
const etapeDe = (s) => ETAPES[Math.min(s.guide.etape ?? 0, ETAPES.length - 1)];
const noter = (ctx, plus) => ctx.agir('guide', { depart: { ...ctx.s.guide.depart, ...plus } }).then(() => suivre(ctx));

/** Commence ou reprend. Les réglages d'avant sont mis de côté une seule fois. */
export async function demarrer(ctx, { debut = true } = {}) {
  const { s } = ctx,
    etape = debut ? 0 : (s.guide?.etape ?? 0);
  if (!enCours(s))
    await ctx.agir('guide', {
      etat: 'encours',
      avant: { compo: structuredClone(s.compo), planMatch: structuredClone(s.planMatch) },
    });
  await ouvrirEtape(ctx, etape);
}
async function ouvrirEtape(ctx, k) {
  const { s } = ctx;
  if (k >= ETAPES.length) return terminer(ctx);
  await ctx.agir('guide', { etape: k, reussie: false, depart: formeCompo(s) });
  const e = ETAPES[k];
  if (e.manque?.(s)) return suivre(ctx);
  const chemin = e.chemin(s);
  ctx.aller(chemin);
  suivre(ctx);
}
const retablir = async (ctx) => {
  const { avant } = ctx.s.guide;
  if (!avant) return;
  if (avant.compo) await ctx.agir('compo', avant.compo);
  else ctx.s.compo = null;
  if (ctx.s.planMatch) await ctx.agir('planMatch', avant.planMatch ?? null);
};
/** Quitter à tout moment : les essais s'effacent, l'étape reste pour la prochaine fois. */
async function quitter(ctx) {
  await retablir(ctx);
  await ctx.agir('guide', { etat: 'quitte', avant: null, depart: null });
  fermer();
  ctx.avis('Vos réglages d’avant sont revenus. L’aide reste dans le menu.');
  ctx.redessiner();
}
async function terminer(ctx) {
  fermer();
  const r = await ctx.fenetre({
    titre: 'Vous êtes prêt',
    corps: h`<p>Vous savez ouvrir une fiche, régler l’équipe, comparer des cibles, lire les comptes et négocier.</p><p class="doux">Vos essais de composition peuvent être gardés ou effacés. L’aide reste dans le menu, à gauche.</p>`,
    boutons: [
      { id: 'garder', nom: 'Garder mes essais' },
      { id: 'retablir', nom: 'Revenir à mes réglages d’avant', genre: 'fort' },
    ],
  });
  if (r !== 'garder') await retablir(ctx);
  await ctx.agir('guide', { etat: 'fini', avant: null, depart: null, etape: 0 });
  ctx.aller('quartier');
}
export function fermer() {
  clearInterval(minuterie);
  minuterie = null;
  vue?.remove();
  vue = null;
  derniere = null;
}

/** À appeler après chaque affichage : dessine l'aide de l'étape et constate ce qui vient d'être appris. */
export function suivre(ctx) {
  const { s } = ctx;
  if (!enCours(s)) return fermer();
  derniere = ctx;
  if (!vue) {
    vue = document.createElement('div');
    vue.className = 'tutoriel';
    vue.innerHTML =
      '<i class="tuto-cadre" aria-hidden="true"></i><section class="tuto-bulle" role="dialog" aria-label="Tutoriel"></section>';
    document.body.append(vue);
    vue.addEventListener('click', agir);
    /* les écrans bougent sans prévenir (glissement, image, volet) : la position est relue régulièrement */
    minuterie = setInterval(placer, 300);
  }
  constater();
  dessiner();
}
function constater() {
  const { s } = derniere,
    e = etapeDe(s);
  if (s.guide.reussie || e.manque?.(s) || !s.guide.depart) return;
  if (e.fait(derniere, s.guide.depart)) {
    s.guide.reussie = true;
    derniere.agir('guide', { reussie: true });
  }
}
function dessiner() {
  const { s } = derniere,
    k = s.guide.etape ?? 0,
    e = etapeDe(s),
    manque = e.manque?.(s) ?? null,
    ok = s.guide.reussie,
    texte = typeof e.consigne === 'function' && !manque ? e.consigne(s) : e.consigne,
    ailleurs = !manque && !ok && derniere.page !== e.chemin(s).split(/[/?]/)[0];
  const corps = h`<header><small>Étape ${k + 1} sur ${ETAPES.length}</small><button type="button" class="btn-ic" data-t="quitter" aria-label="Quitter le tutoriel" title="Quitter le tutoriel">${icone('faXmark')}</button></header><h2>${e.titre}</h2>${
    manque
      ? h`<p>${icone('faCircleInfo')} ${manque} Vous pourrez y revenir plus tard.</p>`
      : ok
        ? h`<p class="tuto-reussi">${icone('faCheck')}<b>C’est fait.</b> ${e.change}</p><p class="doux">${e.retour}</p>`
        : h`<p>${ailleurs ? 'Vous avez changé d’écran. Reprenez là où vous en étiez.' : texte}</p>${!ailleurs && h`<p class="doux">${e.change}</p>`}`
  }<ol class="tuto-points" aria-hidden="true">${ETAPES.map((_, i) => h`<li class="${i < k ? 'fait' : i === k ? 'ici' : ''}"></li>`)}</ol><footer>${
    manque || ok
      ? bouton(k + 1 < ETAPES.length ? 'Étape suivante' : 'Terminer', {
          ...{ action: 'aucune', genre: 'fort', icone: 'faArrowRight' },
          attrs: { 'data-t': 'suivante' },
        })
      : h`${bouton('Passer', { action: 'aucune', genre: 'discret', attrs: { 'data-t': 'suivante' } })}${ailleurs ? bouton('Y revenir', { action: 'aucune', genre: 'fort', attrs: { 'data-t': 'revenir' } }) : e.aide ? bouton(e.aide.nom, { action: 'aucune', genre: e.aide.genre ?? '', attrs: { 'data-t': 'aide' } }) : ''}`
  }</footer>`;
  const b = vue.querySelector('.tuto-bulle');
  if (b.dataset.contenu !== String(corps)) {
    b.innerHTML = corps;
    b.dataset.contenu = String(corps);
  }
  vue.dataset.libre = String(Boolean(manque || ok || ailleurs));
  placer();
}
async function agir(e) {
  const t = e.target.closest('[data-t]')?.dataset.t,
    ctx = derniere;
  if (!t || !ctx) return;
  const { s } = ctx,
    k = s.guide.etape ?? 0;
  if (t === 'quitter') return quitter(ctx);
  if (t === 'suivante') return ouvrirEtape(ctx, k + 1);
  if (t === 'revenir') return ctx.aller(etapeDe(s).chemin(s));
  if (t === 'aide') return etapeDe(s).aide.faire(ctx);
}
const zone = (sel) => {
  for (const n of document.querySelectorAll(sel)) {
    const r = n.getBoundingClientRect();
    if (r.width && r.height) return { n, r };
  }
  return null;
};
let amenee = null;
/** Encadre la cible et range la bulle du côté où il reste de la place, quelle que soit la taille de l'écran. */
function placer() {
  if (!vue || !derniere) return;
  vue.hidden = Boolean(document.querySelector('dialog[open]'));
  if (vue.hidden) return;
  if (!derniere.s.guide?.reussie) {
    constater();
    if (derniere.s.guide?.reussie) return dessiner();
  }
  const cadre = vue.querySelector('.tuto-cadre'),
    b = vue.querySelector('.tuto-bulle'),
    e = etapeDe(derniere.s),
    c = vue.dataset.libre === 'true' ? null : zone(e.cible);
  cadre.hidden = !c;
  vue.classList.toggle('sans-cible', !c);
  if (!c) return b.removeAttribute('style');
  const cle = `${e.id}|${innerWidth}x${innerHeight}`,
    marge = 6;
  let { r } = c;
  if (amenee !== cle && (r.top < 60 || r.top > innerHeight - 120)) {
    c.n.scrollIntoView({ block: 'center', behavior: 'auto' });
    r = c.n.getBoundingClientRect();
  }
  amenee = cle;
  const haut = Math.max(4, r.top - marge),
    bas = Math.min(innerHeight - 4, r.bottom + marge),
    gauche = Math.max(4, r.left - marge),
    droite = Math.min(innerWidth - 4, r.right + marge);
  Object.assign(cadre.style, {
    ...{ left: `${gauche}px`, top: `${haut}px` },
    ...{ width: `${Math.max(0, droite - gauche)}px`, height: `${Math.max(0, bas - haut)}px` },
  });
  cadre.hidden = bas <= haut;
  if (innerWidth < 700) {
    /* téléphone : la bulle se pose en bas, ou en haut quand la cible est en bas */
    b.removeAttribute('style');
    vue.classList.toggle('en-haut', haut > innerHeight * 0.55);
    return;
  }
  const { width: l, height: ht } = b.getBoundingClientRect(),
    borne = (v, max) => Math.max(12, Math.min(v, max - 12));
  let x, y;
  if (innerWidth - droite > l + 24) [x, y] = [droite + 14, borne(haut, innerHeight - ht)];
  else if (gauche > l + 24) [x, y] = [gauche - l - 14, borne(haut, innerHeight - ht)];
  else if (innerHeight - bas > ht + 24) [x, y] = [borne(gauche, innerWidth - l), bas + 14];
  else if (haut > ht + 24) [x, y] = [borne(gauche, innerWidth - l), haut - ht - 14];
  else [x, y] = [innerWidth - l - 18, innerHeight - ht - 18];
  Object.assign(b.style, { left: `${x}px`, top: `${y}px` });
}
addEventListener('resize', placer);
addEventListener('scroll', placer, { passive: true, capture: true });
