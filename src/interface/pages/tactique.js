/** Tactique : terrain, banc, consignes, tireurs et tactiques enregistrées. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { cle, date, pluriel } from '../noyau/format.js';
import { mouvementReduit } from '../noyau/preferences.js';
import { maillot, miniTerrain, LIGNES } from '../composants/dessins.js';
import {
  bouton,
  boutonIcone,
  condition,
  indisponible,
  onglets,
  ongletActif,
  vide,
  etatJoueur,
  menuJoueur,
} from '../composants/elements.js';
import { FORMATIONS, formationActuelle, POSTES } from '../tactique/formations.js';
import * as C from '../tactique/composition.js';
import { CONSIGNES_JOUEUR } from '../../tactique/individuelles.js';
import { styleAttaque, styleDefense } from '../../tactique/styles.js';
import { PHASES, axeDe, choixDe, estFin } from '../../tactique/consignes.js';
import { avisTactique } from '../../tactique/lecture.js';
import { ATTRIBUTS } from '../../donnees/configuration/attributs.js';
import { schema } from '../tactique/schemas.js';
import { VUES, apercu, chiffres } from '../tactique/apercu.js';

const VOLETS = [
  ['banc', 'Banc'],
  ['consignes', 'Consignes'],
  ['tireurs', 'Tireurs'],
  ['tactiques', 'Mes tactiques'],
];
const TIRS = [
  ['penalties', 'Penalties'],
  ['coupsFrancs', 'Coups francs'],
  ['corners', 'Corners'],
];
export const pointsFormation = (nom, compo, s) =>
  FORMATIONS[nom].postes.map((p, i) => ({
    x: p.x,
    y: p.y,
    fort: true,
    r: compo ? 4.6 : 3.6,
    texte: compo && s ? s.joueur(compo.xi[i])?.numero : null,
  }));
const valeurDe = (j) => (j.niveau ?? Math.log10(j.valeur || 1) * 10) + (j.condition ?? 80) / 4;
let annulations = { source: null, pile: [] };
/** Ce que l'on regarde dans les consignes ; gardé d'une visite à l'autre, jamais enregistré. */
const regard = { phase: 'construction', vue: 'avec', fins: false, avant: null };
const NOMS_ATTRIBUTS = Object.assign({}, ...Object.values(ATTRIBUTS));
/** Joueur tel que la lecture tactique le demande : ses notes affichées, rien d'autre. */
const lisible = (j) => {
  if (!j) return null;
  const notes = Object.assign({}, ...Object.values(j.attributs ?? {}));
  return { nom: j.court || j.nom, q: (k) => notes[NOMS_ATTRIBUTS[k]] ?? null };
};
const TONS = { bon: 'faCheck', moyen: 'faCircleInfo', mauvais: 'faTriangleExclamation' };

/** Les trois consignes les plus marquées d'une tactique, pour la reconnaître d'un coup d'œil. */
const resumer = (c) =>
  PHASES.flatMap((p) => p.axes)
    .map(([axe, nom, choix]) => ({
      e: Math.abs(c[axe] - 50),
      t: `${nom} : ${choix[choixDe(axe, c[axe])][1].toLowerCase()}`,
    }))
    .filter((x) => x.e >= 15)
    .sort((a, b) => b.e - a.e)
    .slice(0, 3)
    .map((x) => x.t);

/** Onze meilleur choix disponible, utilisé aussi avant un match. */
export const compositionRapide = (s, compo) => {
  const de = (id) => s.joueur(id),
    vides = compo.xi.some((x) => x === null),
    base = vides ? compo : { ...compo, xi: Array(11).fill(null), banc: [...compo.xi, ...compo.banc] };
  /* un international rentré avant le prochain match compte comme disponible : on le prépare dès maintenant */
  const prochain = s.equipeId ? s.prochains(s.equipeId, 1)[0]?.date : null,
    libre = (j) => !indisponible(j.appel && prochain > j.appel.retour ? { ...j, appel: null } : j);
  return C.completer(base, de, (j) => j && libre(j), valeurDe);
};
/** Sans choix enregistré, un onze est proposé d'office : l'écran ne s'ouvre jamais sur des places vides. */
export const compoCourante = (s) =>
  s.compo ? C.normaliser(s.compo, s.effectif()) : compositionRapide(s, C.normaliser(C.vierge(), s.effectif()));
/** Composition de cette rencontre : son plan à elle s'il existe, sinon celui de la saison. */
export const compoDuMatch = (s, m) =>
  m && s.planMatch?.matchId === m.id ? C.normaliser(s.planMatch.compo, s.effectif()) : compoCourante(s);

export function tactique(ctx) {
  const { s } = ctx,
    volet = ongletActif(ctx, VOLETS, 'volet'),
    de = (id) => s.joueur(id),
    retourMatch = ctx.q.match;
  if (annulations.source !== s) annulations = { source: s, pile: [] };
  const pile = annulations.pile;
  /* rencontre visée par « Pour ce match uniquement » : celle que l'on prépare, sinon la prochaine */
  const vise = 'planMatch' in s && s.equipeId ? (s.match(retourMatch) ?? s.prochains(s.equipeId, 1)[0] ?? null) : null,
    special = () => Boolean(vise && s.planMatch?.matchId === vise.id);
  let compo = vise ? compoDuMatch(s, vise) : compoCourante(s),
    sel = null,
    el,
    drag = null,
    ignorerClic = false;
  const pions = new Map();

  const lire = (p) => (p.zone === 'xi' ? compo.xi[p.i] : compo.banc[p.i]) ?? null;
  function changer(n, { memoriser = true } = {}) {
    if (n === compo) return false;
    if (memoriser) {
      pile.push(compo);
      if (pile.length > 40) pile.shift();
    }
    compo = n;
    sel = null;
    ctx
      .agir(...(special() ? ['planMatch', { matchId: vise.id, compo }] : ['compo', compo]))
      .catch((e) => ctx.avis(e.message, 'mauvais'));
    dessiner();
    return true;
  }
  const bouger = (a, b) => changer(C.deplacer(compo, a, b));

  /** Le terrain prend exactement la hauteur qui reste à l'écran : les onze joueurs se voient sans défiler. */
  function ajuster() {
    if (volet === 'consignes') return;
    const t = el.querySelector('.terrain-tactique'),
      reste = innerHeight - (t.getBoundingClientRect().top + scrollY) - 14,
      haut = Math.max(330, Math.min(reste, t.clientWidth / 0.68));
    t.style.height = `${haut}px`;
    t.style.setProperty('--maillot', `${Math.round(Math.max(26, Math.min(52, haut * 0.085)))}px`);
  }

  /* ----- Dessin ----- */
  const etiquette = (j, place) =>
    h`${j.nom}, numéro ${j.numero}, ${POSTES[place.poste]}${C.mentionDePlace(j, place) && `, ${C.mentionDePlace(j, place)}`}${indisponible(j) && ', indisponible'}`;
  function dessinerTerrain() {
    const t = el.querySelector('.terrain-tactique'),
      postes = C.postesDe(compo),
      vus = new Set();
    postes.forEach((p, i) => {
      let c = t.querySelector(`.place[data-i="${i}"]`);
      if (!c) {
        c = document.createElement('button');
        c.type = 'button';
        c.className = 'place';
        c.dataset.i = i;
        c.dataset.place = `xi:${i}`;
        t.append(c);
      }
      const libre = compo.xi[i] === null;
      Object.assign(c.style, { left: `${p.x}%`, top: `${p.y}%` });
      c.classList.toggle('libre', libre);
      c.tabIndex = libre ? 0 : -1;
      c.setAttribute('aria-label', `Place libre : ${POSTES[p.poste]}`);
      c.setAttribute('aria-hidden', String(!libre));
      c.innerHTML = h`<span>${p.poste}</span>`;
      if (libre) return;
      const j = de(compo.xi[i]);
      vus.add(j.id);
      let e = pions.get(j.id);
      if (!e) {
        e = document.createElement('button');
        e.type = 'button';
        e.className = 'pion arrive';
        e.dataset.joueur = j.id;
        Object.assign(e.style, { left: `${p.x}%`, top: `${p.y}%` });
        t.append(e);
        pions.set(j.id, e);
      }
      e.dataset.place = `xi:${i}`;
      Object.assign(e.style, { left: `${p.x}%`, top: `${p.y}%` });
      const choisi = sel?.zone === 'xi' && sel.i === i;
      e.classList.toggle('choisi', choisi);
      e.classList.toggle('cible', Boolean(sel) && !choisi);
      e.setAttribute('aria-pressed', String(choisi));
      e.setAttribute('aria-label', etiquette(j, p));
      const inh = C.inhabituel(j, p);
      e.innerHTML = h`${maillot(s.monEquipe?.tenue, j.numero, { taille: 46 })}${indisponible(j) ? h`<i class="signal grave" title="Indisponible">${icone('faKitMedical')}</i>` : inh ? h`<i class="signal" title="Poste inhabituel">${icone('faTriangleExclamation')}</i>` : ''}<b>${j.court || j.nom}</b><small>${p.poste}${j.moy ? h` · ${C.noteAu(j, p)}` : ''}</small>`;
    });
    for (const [id, e] of pions)
      if (!vus.has(id)) {
        e.remove();
        pions.delete(id);
      }
    if (!ballon.pose) rangerBallon();
  }
  function dessinerInfos() {
    const { erreurs, avis } = C.controler(compo, de, indisponible),
      j = sel && de(lire(sel)),
      ef = s.effectif().length;
    el.querySelector('#nom-formation').textContent = compo.formation;
    el.querySelector('[data-a=annuler]').disabled = !pile.length;
    el.querySelector('.selection').innerHTML = j
      ? h`${maillot(s.monEquipe?.tenue, j.numero, { taille: 42 })}<div><b>${j.nom}</b><p>${POSTES[j.poste]} · ${condition(j)}</p></div><p class="doux">${sel.zone === 'xi' ? 'Touchez un coéquipier ou un remplaçant pour échanger.' : 'Touchez une place du terrain.'}</p><div class="rang">${bouton('Voir la fiche', { href: lien('joueur/' + j.id), genre: 'discret', icone: 'faIdCard' })}${sel.zone === 'xi' ? bouton('Sortir du onze', { action: 'sortir', genre: 'discret', icone: 'faArrowRightFromBracket' }) : ''}${menuJoueur(j)}</div>`
      : !ef
        ? h`${icone('faCircleInfo')}<p>Aucun joueur pour l’instant. Choisissez une formation et préparez vos consignes.</p>`
        : erreurs.length
          ? h`<span class="ton-mauvais">${icone('faCircleExclamation')}</span><p><b>Composition incomplète.</b> ${erreurs.slice(0, 2).join(' ')}</p>`
          : avis.length
            ? h`<span class="ton-moyen">${icone('faTriangleExclamation')}</span><p><b>${pluriel(avis.length, 'poste inhabituel', 'postes inhabituels')}.</b> ${avis.slice(0, 2).join(' ')}</p>`
            : h`<span class="ton-bon">${icone('faCheck')}</span><p><b>Onze complet.</b> Aucun joueur n’est placé à un poste qui lui est très éloigné.</p>`;
  }
  /* consignes à un seul joueur et changements prévus, donnés depuis le menu du joueur */
  const plans = () => {
    const c = Object.entries(compo.individuelles),
      p = compo.prevus;
    if (!c.length && !p.length)
      return h`<p class="doux">Consigne individuelle ou changement prévu : ouvrez le menu d’un joueur (clic droit, ou choisissez-le puis « Actions »).</p>`;
    return h`<section class="plans-joueurs"><h3>Pour un joueur</h3><ul class="simple">${c.map(([id, x]) => h`<li><span><b>${de(id).court}</b> : ${CONSIGNES_JOUEUR[x][0].toLowerCase()}</span>${boutonIcone('faXmark', `Retirer la consigne de ${de(id).nom}`, { action: 'retirerConsigne', id })}</li>`)}${p.map((x) => h`<li><span><b>${de(x.entre).court}</b> pour ${de(x.sort).court}, ${x.min === 45 ? 'à la mi-temps' : `vers la ${x.min}e`}</span>${boutonIcone('faXmark', `Annuler la sortie prévue de ${de(x.sort).nom}`, { action: 'retirerPrevu', id: x.sort })}</li>`)}</ul></section>`;
  };
  const voletBanc = () => h`${plans()}${remplacants()}`;
  const remplacants = () =>
    compo.banc.length
      ? h`<ul class="banc">${compo.banc.map((id, i) => {
          const j = de(id),
            choisi = sel?.zone === 'banc' && sel.i === i;
          return h`<li><button type="button" data-joueur="${id}" data-place="banc:${i}" class="${choisi ? 'choisi' : ''} ${sel?.zone === 'xi' ? 'cible' : ''}" aria-pressed="${choisi}">${maillot(s.monEquipe?.tenue, j.numero, { taille: 32 })}<span><b>${j.court || j.nom}</b><small>${j.poste}${j.autresPostes?.length ? ' · ' + j.autresPostes.join(' · ') : ''}</small></span>${indisponible(j) ? etatJoueur(s, j) : condition(j)}</button></li>`;
        })}</ul>`
      : vide('faChair', 'Personne sur le banc.');
  const memes = (a, b) => Object.keys(b).every((k) => a[k] === b[k]);
  const signatures = () => {
    const [a, d] = [styleAttaque(compo.consignes), styleDefense(compo.consignes)];
    return h`<div class="signatures" aria-live="polite"><div><small>Avec le ballon</small><b>${a.nom}</b><span>${a.raisons.join(', ')}</span></div><div><small>Sans le ballon</small><b>${d.nom}</b><span>${d.raisons.join(', ')}</span></div></div>`;
  };
  /* ----- Consignes : quatre phases, des choix illustrés, et l'aperçu qui les suit ----- */
  const consignesVisees = (axe, i) => ({ ...compo.consignes, [axe]: axeDe(axe)[2][i][0] });
  const styleConnu = () => Object.keys(C.STYLES).some((k) => memes(compo.consignes, C.appliquerStyle(k)));
  const carteAxe = ([axe, nom, choix]) => {
    const v = compo.consignes[axe],
      i = choixDe(axe, v);
    return h`<fieldset class="consigne" data-axe="${axe}"><legend>${nom}${estFin(axe, v) && !styleConnu() && h` <span class="puce accent" title="Valeur réglée à la main, gardée telle quelle">Réglage fin : ${v}</span>`}${regard.avant?.axe === axe && regard.avant.valeur !== v && h`<button type="button" class="revenir" data-a="revenirConsigne">${icone('faRotateLeft')}Revenir à « ${choix[choixDe(axe, regard.avant.valeur)][1]} »</button>`}</legend><div class="choix-consigne">${choix.map(
      ([, n], k) =>
        h`<label><input type="radio" name="${axe}" value="${k}" data-a-change="choixConsigne"${k === i ? brut(' checked') : ''} /><span>${schema(axe, k)}<b>${n}</b></span></label>`,
    )}</div><p class="effet" data-defaut="${choix[i][2]}">${choix[i][2]}</p>${
      regard.fins &&
      h`<label class="curseur"><span>Valeur précise<output>${v}</output></span><input type="range" min="0" max="100" step="1" name="${axe}" data-a-change="consigne" value="${v}" aria-label="${nom}, valeur précise" aria-valuetext="${v} sur 100" style="--v:${v}%" /></label>`
    }</fieldset>`;
  };
  const numeros = () => compo.xi.map((id) => de(id)?.numero ?? null);
  const dessinApercu = (autre = null) =>
    apercu(compo.formation, compo.consignes, { vue: regard.vue, autre, numeros: numeros() });
  const voletConsignes = () => {
    const phase = PHASES.find((p) => p.id === regard.phase),
      avis = avisTactique(
        compo.formation,
        compo.consignes,
        compo.xi.map((id) => lisible(de(id))),
      ).slice(0, 5);
    /* les choix d'abord, l'aperçu toujours visible à côté, le reste ensuite : rien ne défile dans un panneau */
    return h`<div class="consignes-vue"><section class="lecture" aria-label="Comportement attendu"><div class="lecture-terrain">${dessinApercu()}</div><div class="lecture-texte"><div class="segments compact" role="group" aria-label="Moment du jeu">${VUES.map(([k, n]) => h`<button type="button" data-a="vueConsignes" data-id="${k}" aria-pressed="${String(k === regard.vue)}">${n}</button>`)}</div><dl class="mesures">${chiffres(compo.formation, compo.consignes, regard.vue).map(([k, x]) => h`<div><dt>${k}</dt><dd>${x}</dd></div>`)}</dl></div></section>
    <div class="consignes-choix"><div class="phases" role="group" aria-label="Phase de jeu">${PHASES.map((p, i) => h`<button type="button" data-a="phaseConsignes" data-id="${p.id}" aria-pressed="${String(p === phase)}"><i>${i + 1}</i>${p.nom}</button>`)}</div>
    <div class="axes">${phase.axes.map(carteAxe)}</div>
    <div class="rang pied-consignes"><label class="case"><input type="checkbox" data-a-change="reglagesFins"${regard.fins ? brut(' checked') : ''} /><span>Réglages précis</span></label>${bouton('Réinitialiser', { action: 'consignesNeuves', icone: 'faRotateLeft', genre: 'discret' })}</div></div>
    <div class="consignes-suite">${signatures()}<ul class="avis-tactique" aria-live="polite">${avis.map((a) => h`<li class="ton-${a.ton}">${icone(TONS[a.ton])}<span>${a.texte}</span></li>`)}</ul>
    <fieldset class="styles"><legend>Partir d’un style</legend>${Object.entries(C.STYLES).map(([k, x]) => h`<label title="${x.effet}"><input type="radio" name="style" value="${k}" data-a-change="style"${memes(compo.consignes, C.appliquerStyle(k)) ? brut(' checked') : ''} /><span><b>${x.nom}</b><small>${x.effet}</small></span></label>`)}</fieldset></div></div>`;
  };
  /** Survoler un choix montre où il déplacerait l'équipe, avant de le retenir. */
  function comparer(e) {
    const t = el.querySelector('.lecture-terrain');
    if (!t) return;
    const l = e?.target.closest?.('.choix-consigne label'),
      boite = l?.closest('[data-axe]'),
      i = l && +l.querySelector('input').value;
    if (l && t.dataset.vise === `${boite.dataset.axe}:${i}`) return;
    for (const p of el.querySelectorAll('.consigne .effet')) p.textContent = p.dataset.defaut;
    if (!l) {
      if (t.dataset.vise) t.innerHTML = dessinApercu();
      delete t.dataset.vise;
      return;
    }
    t.dataset.vise = `${boite.dataset.axe}:${i}`;
    boite.querySelector('.effet').textContent = axeDe(boite.dataset.axe)[2][i][2];
    t.innerHTML = dessinApercu(consignesVisees(boite.dataset.axe, i));
  }
  const voletTireurs = () =>
    s.effectif().length
      ? h`${TIRS.map(([k, n]) => {
          const l = compo.tireurs[k].filter((id) => de(id));
          return h`<section class="tireurs"><h3>${n}</h3><ol>${l.map((id, i) => h`<li>${maillot(s.monEquipe?.tenue, de(id).numero, { taille: 28 })}<span>${de(id).court || de(id).nom}${!compo.xi.includes(id) && h`<small>Pas titulaire</small>`}</span>${boutonIcone('faChevronUp', `Monter ${de(id).nom}`, { action: 'tireur', id: `${k}:${i}:haut`, attrs: { disabled: i === 0 } })}${boutonIcone('faChevronDown', `Descendre ${de(id).nom}`, { action: 'tireur', id: `${k}:${i}:bas`, attrs: { disabled: i === l.length - 1 } })}${boutonIcone('faXmark', `Retirer ${de(id).nom}`, { action: 'tireur', id: `${k}:${i}:non` })}</li>`)}</ol><label class="champ"><span class="invisible">Ajouter un tireur : ${n}</span><select data-a-change="ajoutTireur" name="${k}"><option value="">Ajouter un tireur…</option>${compo.xi.filter((id) => id && !l.includes(id)).map((id) => h`<option value="${id}">${de(id).nom}</option>`)}</select></label></section>`;
        })}`
      : vide('faFutbol', 'Aucun joueur à désigner.');
  const voletTactiques = () =>
    h`${bouton('Enregistrer cette tactique', { action: 'enregistrer', genre: 'fort', icone: 'faFloppyDisk' })}${
      s.tactiques.length
        ? h`<ul class="mes-tactiques">${s.tactiques.map((t) => h`<li>${apercu(formationActuelle(t.compo.formation) ?? '4-3-3', C.lireConsignes(t.compo.consignes))}<div><b>${t.nom}</b><small>${formationActuelle(t.compo.formation) ?? t.compo.formation} · ${styleAttaque(C.lireConsignes(t.compo.consignes)).nom} · ${styleDefense(C.lireConsignes(t.compo.consignes)).nom}</small><span class="resume-tactique">${resumer(C.lireConsignes(t.compo.consignes)).map((x) => h`<span class="puce">${x}</span>`)}</span><small>Modifiée le ${date(t.modifieLe)}</small><div class="rang">${bouton('Charger', { action: 'charger', id: t.id, genre: 'petit' })}${boutonIcone('faFloppyDisk', 'Remplacer par la tactique actuelle', { action: 'remplacer', id: t.id })}${boutonIcone('faCopy', 'Dupliquer', { action: 'dupliquer', id: t.id })}${boutonIcone('faPen', 'Renommer', { action: 'renommer', id: t.id })}${boutonIcone('faTrash', 'Supprimer', { action: 'supprimer', id: t.id })}</div></div></li>`)}</ul>`
        : vide('faChessBoard', 'Aucune tactique enregistrée.')
    }`;
  function dessinerVolet() {
    const v = el.querySelector('.volet-corps'),
      y = v.scrollTop;
    v.innerHTML = { banc: voletBanc, consignes: voletConsignes, tireurs: voletTireurs, tactiques: voletTactiques }[
      volet
    ]();
    v.scrollTop = y;
  }
  function dessiner() {
    const actif = document.activeElement,
      f = actif?.dataset?.place,
      /* un choix fait au clavier garde le focus, même si le panneau vient d'être redessiné */
      champ = actif?.closest?.('.volet-corps') && actif.name ? [actif.name, actif.type] : null;
    dessinerTerrain();
    dessinerInfos();
    dessinerVolet();
    if (champ)
      el.querySelector(
        `.volet-corps input[name="${champ[0]}"][type="${champ[1]}"]${champ[1] === 'radio' ? ':checked' : ''}`,
      )?.focus({ preventScroll: true });
    if (f)
      el.querySelector(`.pion[data-place="${f}"], .place.libre[data-place="${f}"], .banc [data-place="${f}"]`)?.focus({
        preventScroll: true,
      });
  }

  /* ----- Choisir puis placer : souris, doigt ou clavier ----- */
  const place = (e) => {
    const [zone, i] = e.dataset.place.split(':');
    return { zone, i: +i };
  };
  function cliquer(p) {
    if (!sel) {
      if (lire(p) !== null) sel = p;
      else ctx.avis('Choisissez d’abord un joueur.');
    } else if (sel.zone === p.zone && sel.i === p.i) sel = null;
    else if (sel.zone === 'banc' && p.zone === 'banc') sel = p;
    else {
      bouger(sel, p);
      return;
    }
    dessiner();
  }

  /* ----- Glisser-déposer ----- */
  function cibleSous(x, y) {
    const t = el.querySelector('.terrain-tactique').getBoundingClientRect();
    if (x > t.left - 20 && x < t.right + 20 && y > t.top - 20 && y < t.bottom + 20) {
      let m = Math.max(46, t.width * 0.13),
        r = null;
      C.postesDe(compo).forEach((p, i) => {
        const d = Math.hypot(t.left + (p.x / 100) * t.width - x, t.top + (p.y / 100) * t.height - y);
        if (d < m) {
          m = d;
          r = { zone: 'xi', i };
        }
      });
      return r;
    }
    const b = document.elementFromPoint(x, y)?.closest('.banc [data-place]');
    if (b) return place(b);
    return document.elementFromPoint(x, y)?.closest('.volet') && volet === 'banc'
      ? { zone: 'banc', i: compo.banc.length }
      : null;
  }
  const elementDe = (p) =>
    p &&
    el.querySelector(
      p.zone === 'xi'
        ? `.pion[data-place="xi:${p.i}"], .place.libre[data-place="xi:${p.i}"]`
        : `.banc [data-place="banc:${p.i}"]`,
    );
  function saisir() {
    drag.actif = true;
    sel = null;
    const j = de(lire(drag.de));
    drag.fantome = document.createElement('div');
    drag.fantome.className = 'fantome';
    drag.fantome.innerHTML = h`${maillot(s.monEquipe?.tenue, j.numero, { taille: 58 })}<b></b>`;
    document.body.append(drag.fantome);
    document.documentElement.classList.add('glisse-en-cours');
    elementDe(drag.de)?.classList.add('origine');
    navigator.vibrate?.(12);
    suivre();
  }
  function suivre() {
    const { x, y } = drag;
    drag.fantome.style.transform = `translate(${x}px, ${y}px)`;
    const v = cibleSous(x, y),
      pareil = v && v.zone === drag.de.zone && v.i === drag.de.i;
    montrerAppuis(v?.zone === 'xi' ? v.i : null);
    el.querySelectorAll('.visee').forEach((n) => n.classList.remove('visee'));
    drag.vers = pareil || (v?.zone === 'banc' && drag.de.zone === 'banc') ? null : v;
    elementDe(drag.vers)?.classList.add('visee');
    const autre = drag.vers && de(lire(drag.vers));
    drag.fantome.querySelector('b').textContent = !drag.vers
      ? ''
      : autre
        ? `Échanger avec ${autre.court || autre.nom}`
        : drag.vers.zone === 'xi'
          ? `Placer : ${C.postesDe(compo)[drag.vers.i].poste}`
          : 'Sortir du onze';
  }
  /** Pendant un glisser : les trois appuis les plus proches de la place visée et la zone qu'elle couvre. */
  function montrerAppuis(i) {
    const p = C.postesDe(compo)[i];
    if (p) tracerAppuis(p, p.poste === 'G' ? 8 : 11);
    else if (ballon.pose) lireBallon();
    else el.querySelector('.appuis').innerHTML = '';
  }
  const enMetres = (q) => ({ x: q.x * 0.68, y: q.y * 1.05 }),
    distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function tracerAppuis(point, rayon, zones = []) {
    const p = enMetres(point),
      l = C.postesDe(compo).map(enMetres);
    el.querySelector('.appuis').innerHTML =
      h`${zones.map((z) => h`<circle class="libre" cx="${z.x}" cy="${z.y}" r="7"/>`)}<circle cx="${p.x}" cy="${p.y}" r="${rayon}"/>${l
        .filter((q) => distance(p, q) > 0)
        .sort((a, b) => distance(a, p) - distance(b, p))
        .slice(0, 3)
        .map((q) => h`<path d="M${p.x} ${p.y}L${q.x} ${q.y}"/>`)}`;
  }

  /* ----- Ballon : le déplacer montre les appuis, la zone couverte et les espaces laissés libres ----- */
  const ballon = { x: 50, y: 50, pose: false, saisi: false };
  function lireBallon() {
    const b = enMetres(ballon),
      l = C.postesDe(compo).map(enMetres),
      vide = (z) => Math.min(...l.map((q) => distance(q, z))),
      zones = [];
    for (let x = 8; x <= 60; x += 13)
      for (let y = 10; y <= 95; y += 8.5) {
        const z = { x, y };
        if (distance(z, b) < 34 && distance(z, b) > 8 && vide(z) > 13) zones.push(z);
      }
    const garde = [];
    for (const z of zones.sort((a, c) => vide(c) - vide(a)))
      if (garde.length < 3 && garde.every((g) => distance(g, z) > 13)) garde.push(z);
    tracerAppuis(ballon, 9, garde);
    const pres = l.filter((q) => distance(q, b) < 18).length;
    el.querySelector('.ballon-tactique').setAttribute(
      'aria-label',
      `Ballon : ${pluriel(pres, 'appui proche', 'appuis proches')}, ${pluriel(garde.length, 'espace libre', 'espaces libres')}. Flèches pour le déplacer.`,
    );
  }
  function placerBallon(x, y) {
    Object.assign(ballon, { x: Math.max(4, Math.min(96, x)), y: Math.max(3, Math.min(97, y)), pose: true });
    Object.assign(el.querySelector('.ballon-tactique').style, { left: `${ballon.x}%`, top: `${ballon.y}%` });
    lireBallon();
  }
  function rangerBallon() {
    ballon.pose = false;
    /* au repos, le ballon attend près du centre, à l'écart des noms */
    const places = C.postesDe(compo).map(enMetres),
      ecart = ([x, y]) => Math.min(...places.map((q) => distance(q, enMetres({ x, y })))),
      [x, y] = [50, 38, 62]
        .flatMap((a) => [50, 44, 56, 38, 62].map((b) => [a, b]))
        .reduce((a, b) => (ecart(b) > ecart(a) + 1 ? b : a));
    Object.assign(ballon, { x, y });
    Object.assign(el.querySelector('.ballon-tactique').style, { left: `${x}%`, top: `${y}%` });
    el.querySelector('.appuis').innerHTML = '';
  }
  function lacher(valider) {
    if (!drag) return;
    const d = drag;
    clearTimeout(d.attente);
    drag = null;
    if (!d.actif) return;
    montrerAppuis(null);
    document.documentElement.classList.remove('glisse-en-cours');
    /* le clic que produit ce relâchement ne compte pas ; le prochain appui redevient un vrai clic */
    ignorerClic = true;
    el.querySelectorAll('.visee, .origine').forEach((n) => n.classList.remove('visee', 'origine'));
    const j = lire(d.de);
    const fini = () => d.fantome.remove();
    if (valider && d.vers) {
      const n = d.vers;
      bouger(d.de, n);
      fini();
      pions.get(j)?.classList.add('pose');
      setTimeout(() => pions.get(j)?.classList.remove('pose'), 320);
    } else if (mouvementReduit()) fini();
    else {
      const r = elementDe(d.de)?.getBoundingClientRect();
      if (r) d.fantome.style.transform = `translate(${r.left + r.width / 2}px, ${r.top + 24}px)`;
      d.fantome.classList.add('retour');
      setTimeout(fini, 200);
    }
  }
  const sur = {
    pointerdown(e) {
      if (!drag) ignorerClic = false;
      if (e.target.closest('.ballon-tactique') && !e.button) {
        ballon.saisi = true;
        placerBallon(ballon.x, ballon.y);
        return;
      }
      const b = e.target.closest('[data-place]');
      if (!b || e.button || drag) return;
      const p = place(b);
      if (lire(p) === null) return;
      drag = {
        de: p,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        doigt: e.pointerType !== 'mouse',
      };
      if (drag.doigt) drag.attente = setTimeout(() => drag && saisir(), 230);
    },
    pointermove(e) {
      if (ballon.saisi) {
        const t = el.querySelector('.terrain-tactique').getBoundingClientRect();
        return placerBallon((100 * (e.clientX - t.left)) / t.width, (100 * (e.clientY - t.top)) / t.height);
      }
      if (!drag || e.pointerId !== drag.id) return;
      drag.x = e.clientX;
      drag.y = e.clientY;
      const d = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
      if (drag.actif) suivre();
      else if (drag.doigt ? d > 9 : false) {
        clearTimeout(drag.attente);
        drag = null;
      } else if (!drag.doigt && d > 5) saisir();
    },
    pointerup: (e) => {
      ballon.saisi = false;
      if (drag && e.pointerId === drag.id) lacher(true);
    },
    pointercancel: (e) => drag && e.pointerId === drag.id && lacher(false),
    blur: () => lacher(false),
  };
  const bloquerDefilement = (e) => drag?.actif && e.preventDefault();

  const enregistrer = (l) => ctx.agir('tactique', l).then(() => dessinerVolet());
  const nouvelId = () => `t${Date.now().toString(36)}`;
  const actions = {
    ceMatch: async (c) => {
      const oui = c.checked;
      if (!oui && !memes(compo, s.compo ?? {}) && pile.length) {
        const ok = await ctx.confirmer({
          titre: 'Revenir au plan de la saison',
          texte: 'Les réglages prévus pour ce match seront effacés.',
          oui: 'Revenir',
        });
        if (!ok) return void (c.checked = true);
      }
      await ctx.agir('planMatch', oui ? { matchId: vise.id, compo: structuredClone(compo) } : null);
      pile.length = 0;
      compo = compoDuMatch(s, vise);
      sel = null;
      dessiner();
      ctx.avis(oui ? 'Ces réglages ne serviront que pour ce match' : 'Plan de la saison rétabli');
    },
    annuler: () => {
      const p = pile.pop();
      if (p) changer(C.normaliser(p, s.effectif()), { memoriser: false });
    },
    rapide: () => {
      if (!s.effectif().length) return ctx.avis('Aucun joueur disponible.');
      if (changer(compositionRapide(s, compo)))
        ctx.avis(compo.xi.includes(null) ? 'Il manque des joueurs disponibles.' : 'Onze complété');
    },
    retirerConsigne: (b) => {
      const { [b.dataset.id]: _, ...individuelles } = compo.individuelles;
      changer({ ...compo, individuelles });
    },
    retirerPrevu: (b) => changer({ ...compo, prevus: compo.prevus.filter((x) => x.sort !== b.dataset.id) }),
    sortir: () => sel && bouger(sel, { zone: 'banc', i: compo.banc.length }),
    formation: async () => {
      const f = await choisirFormation(ctx, compo.formation);
      if (f && f !== compo.formation) changer(C.changerFormation(compo, f, de));
    },
    /* un style règle ses neuf axes ; les réglages fins choisis par le manager restent */
    style: (c) => changer({ ...compo, consignes: { ...compo.consignes, ...C.appliquerStyle(c.value) } }),
    choixConsigne: (c) => {
      regard.avant = { axe: c.name, valeur: compo.consignes[c.name] };
      changer({ ...compo, consignes: consignesVisees(c.name, +c.value) });
    },
    revenirConsigne: () => {
      const { axe, valeur } = regard.avant;
      regard.avant = null;
      changer({ ...compo, consignes: { ...compo.consignes, [axe]: valeur } });
      el.querySelector(`.consigne[data-axe="${axe}"] input:checked`)?.focus({ preventScroll: true });
    },
    vueConsignes: (b) => {
      regard.vue = b.dataset.id;
      dessinerVolet();
      el.querySelector(`[data-a="vueConsignes"][data-id="${regard.vue}"]`)?.focus({ preventScroll: true });
    },
    phaseConsignes: (b) => {
      regard.phase = b.dataset.id;
      dessinerVolet();
      el.querySelector(`[data-a="phaseConsignes"][data-id="${regard.phase}"]`)?.focus({ preventScroll: true });
    },
    reglagesFins: (c) => {
      regard.fins = c.checked;
      dessiner();
    },
    consigne: (c) => changer({ ...compo, consignes: { ...compo.consignes, [c.name]: +c.value } }),
    consignesNeuves: () => changer({ ...compo, consignes: { ...C.CONSIGNES } }),
    ajoutTireur: (c) =>
      c.value && changer({ ...compo, tireurs: { ...compo.tireurs, [c.name]: [...compo.tireurs[c.name], c.value] } }),
    tireur: (b) => {
      const [k, i, sens] = b.dataset.id.split(':'),
        l = [...compo.tireurs[k]],
        [x] = l.splice(+i, 1);
      if (sens !== 'non') l.splice(+i + (sens === 'haut' ? -1 : 1), 0, x);
      changer({ ...compo, tireurs: { ...compo.tireurs, [k]: l } });
    },
    enregistrer: async () => {
      const nom = await ctx.demanderTexte({
        titre: 'Enregistrer la tactique',
        etiquette: 'Nom',
        valeur: `${compo.formation} ${styleAttaque(compo.consignes).nom}`,
        max: 40,
      });
      if (!nom) return;
      const meme = s.tactiques.find((t) => cle(t.nom) === cle(nom));
      if (
        meme &&
        !(await ctx.confirmer({
          titre: 'Remplacer la tactique',
          texte: `« ${meme.nom} » existe déjà. Son contenu sera remplacé.`,
          oui: 'Remplacer',
        }))
      )
        return;
      const t = { id: meme?.id || nouvelId(), nom, modifieLe: s.date, compo: structuredClone(compo) };
      await enregistrer([t, ...s.tactiques.filter((x) => x.id !== t.id)]);
      ctx.avis('Tactique enregistrée');
    },
    charger: (b) => {
      const t = s.tactiques.find((x) => x.id === b.dataset.id);
      if (changer(C.normaliser(structuredClone(t.compo), s.effectif()))) ctx.avis(`« ${t.nom} » chargée`);
    },
    remplacer: async (b) => {
      const t = s.tactiques.find((x) => x.id === b.dataset.id);
      if (
        !(await ctx.confirmer({
          titre: 'Remplacer la tactique',
          texte: `Le contenu de « ${t.nom} » sera remplacé par la tactique actuelle.`,
          oui: 'Remplacer',
        }))
      )
        return;
      await enregistrer(
        s.tactiques.map((x) => (x === t ? { ...t, modifieLe: s.date, compo: structuredClone(compo) } : x)),
      );
      ctx.avis('Tactique remplacée');
    },
    dupliquer: (b) => {
      const t = s.tactiques.find((x) => x.id === b.dataset.id);
      return enregistrer([
        ...s.tactiques,
        { ...structuredClone(t), id: nouvelId(), nom: `${t.nom} (copie)`.slice(0, 40), modifieLe: s.date },
      ]);
    },
    renommer: async (b) => {
      const t = s.tactiques.find((x) => x.id === b.dataset.id),
        nom = await ctx.demanderTexte({ titre: 'Renommer la tactique', etiquette: 'Nom', valeur: t.nom, max: 40 });
      if (nom) await enregistrer(s.tactiques.map((x) => (x === t ? { ...t, nom } : x)));
    },
    supprimer: async (b) => {
      const t = s.tactiques.find((x) => x.id === b.dataset.id);
      if (
        await ctx.confirmer({
          titre: 'Supprimer la tactique',
          texte: `« ${t.nom} » sera effacée.`,
          oui: 'Supprimer',
          danger: true,
        })
      )
        await enregistrer(s.tactiques.filter((x) => x !== t));
    },
  };
  return {
    titre: 'Tactique',
    cls: 'page-tactique',
    actionsTete: h`<div class="rang"><button type="button" class="btn formation-btn" data-a="formation" aria-haspopup="dialog">${icone('faChessBoard')}<span>Formation <b id="nom-formation"></b></span>${icone('faCaretDown')}</button>${bouton('Composition rapide', { action: 'rapide', icone: 'faWandMagicSparkles' })}${bouton('Annuler', { action: 'annuler', icone: 'faRotateLeft', genre: 'discret' })}${retourMatch ? bouton('Retour au match', { href: lien('match/' + retourMatch), genre: 'fort', icone: 'faFutbol' }) : ''}</div>`,
    corps: h`${vise && h`<label class="case ce-match"><input type="checkbox" data-a-change="ceMatch"${special() ? brut(' checked') : ''} /><span>Pour ce match uniquement <small>${s.club(vise.dom === s.clubId ? vise.ext : vise.dom).court}, ${date(vise.date, 'courte')}</small></span></label>`}<div class="tactique-grille ${volet === 'consignes' ? 'avec-consignes' : ''}"><div class="terrain-cadre"><div class="terrain-tactique" role="group" aria-label="Terrain, attaque en haut"><svg viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map((i) => h`<rect x="0" y="${i * 15}" width="68" height="15" class="${i % 2 ? 'bande-b' : 'bande-a'}"/>`)}${LIGNES}<g class="appuis"></g></svg><button type="button" class="ballon-tactique" title="Déplacer le ballon" aria-label="Ballon : flèches pour le déplacer"></button></div><div class="selection" aria-live="polite"></div></div><aside class="volet">${onglets(VOLETS, volet, 'volet', 'Réglages de la tactique')}<div class="volet-corps panneau" role="tabpanel" aria-labelledby="onglet-volet-${volet}"></div></aside></div>`,
    actions,
    clavier(e) {
      if (e.target.closest('.ballon-tactique')) {
        const pas = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
        if (pas) {
          e.preventDefault();
          return (placerBallon(ballon.x + pas[0], ballon.y + pas[1]), true);
        }
        if (e.key === 'Escape') return (rangerBallon(), true);
      }
      if (e.key === 'Escape' && drag) return (lacher(false), true);
      if (e.key === 'Escape' && sel) {
        sel = null;
        dessiner();
        return true;
      }
      if (e.ctrlKey && e.key === 'z' && !e.target.closest('input, textarea') && pile.length) {
        e.preventDefault();
        actions.annuler();
        return true;
      }
      return false;
    },
    monter(racine) {
      el = racine.querySelector('.page-tactique');
      dessiner();
      ajuster();
      addEventListener('resize', ajuster);
      el.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && volet === 'consignes' && comparer(e));
      el.addEventListener('pointerleave', () => volet === 'consignes' && comparer(null));
      el.addEventListener('pointerdown', sur.pointerdown);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-place]');
        if (b && (!ignorerClic || !e.detail)) cliquer(place(b));
      });
      el.addEventListener('contextmenu', (e) => drag && e.preventDefault());
      el.addEventListener('dragstart', (e) => e.preventDefault());
      for (const n of ['pointermove', 'pointerup', 'pointercancel', 'blur']) addEventListener(n, sur[n]);
      document.addEventListener('touchmove', bloquerDefilement, { passive: false });
    },
    quitter() {
      lacher(false);
      removeEventListener('resize', ajuster);
      for (const n of ['pointermove', 'pointerup', 'pointercancel', 'blur']) removeEventListener(n, sur[n]);
      document.removeEventListener('touchmove', bloquerDefilement);
    },
  };
}
/** Ce que fait un système, avec et sans le ballon : ses deux visages, sa force et sa limite. */
const ficheFormation = (nom) => {
  const f = FORMATIONS[nom];
  return h`<div class="deux-visages">${[
    ['avec', 'Avec le ballon', f.formes[0]],
    ['sans', 'Sans le ballon', f.formes[1]],
  ].map(
    ([vue, n, forme]) =>
      h`<figure>${apercu(nom, C.CONSIGNES, { vue })}<figcaption><small>${n}</small><b>${forme}</b></figcaption></figure>`,
  )}</div><div><h3>${nom}</h3><p>${f.resume}</p><p class="ton-bon">${icone('faCheck')} ${f.force}</p><p class="ton-moyen">${icone('faTriangleExclamation')} ${f.limite}</p></div>`;
};
async function choisirFormation(ctx, actuelle) {
  let choisie = null;
  const rendre = (t) => {
    const l = Object.entries(FORMATIONS).filter(([n]) =>
        [n, ...(FORMATIONS[n].aussi ?? [])].some((x) =>
          cle(x).replace(/[-\s]/g, '').includes(cle(t).replace(/[-\s]/g, '')),
        ),
      ),
      g = [...new Set(l.map(([, f]) => f.groupe))];
    return l.length
      ? h`${g.map((n) => h`<h3>${n}</h3><div class="grille-formations">${l.filter(([, f]) => f.groupe === n).map(([k]) => h`<button type="button" data-formation="${k}" aria-pressed="${k === actuelle}">${miniTerrain(pointsFormation(k), { titre: '' })}<b>${k}</b><small>${FORMATIONS[k].formes[0]} puis ${FORMATIONS[k].formes[1]}</small></button>`)}</div>`)}`
      : vide('faMagnifyingGlass', 'Aucune formation trouvée.');
  };
  await ctx.fenetre({
    titre: 'Choisir une formation',
    large: true,
    boutons: [],
    corps: h`<label class="champ-ic">${icone('faMagnifyingGlass')}<input type="search" placeholder="4-3-3, 352…" aria-label="Rechercher une formation" autofocus autocomplete="off" /></label><div class="fiche-formation" aria-live="polite">${ficheFormation(actuelle)}</div><div class="formations">${rendre('')}</div>`,
    monter(d, fermer) {
      const z = d.querySelector('.formations');
      d.querySelector('input').addEventListener('input', (e) => (z.innerHTML = rendre(e.target.value)));
      const montrer = (e) => {
        const b = e.target.closest('[data-formation]'),
          f = d.querySelector('.fiche-formation');
        if (b && f.dataset.nom !== b.dataset.formation) {
          f.dataset.nom = b.dataset.formation;
          f.innerHTML = ficheFormation(b.dataset.formation);
        }
      };
      z.addEventListener('pointerover', montrer);
      z.addEventListener('focusin', montrer);
      z.addEventListener('click', (e) => {
        const b = e.target.closest('[data-formation]');
        if (!b) return;
        choisie = b.dataset.formation;
        fermer('ok');
      });
    },
  });
  return choisie;
}
