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
} from '../composants/elements.js';
import { FORMATIONS, POSTES } from '../tactique/formations.js';
import * as C from '../tactique/composition.js';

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

/** Onze meilleur choix disponible, utilisé aussi avant un match. */
export const compositionRapide = (s, compo) => {
  const de = (id) => s.joueur(id),
    vides = compo.xi.some((x) => x === null),
    base = vides ? compo : { ...compo, xi: Array(11).fill(null), banc: [...compo.xi, ...compo.banc] };
  return C.completer(base, de, (j) => j && !indisponible(j), valeurDe);
};
export const compoCourante = (s) => C.normaliser(s.compo || C.vierge(), s.effectif());

export function tactique(ctx) {
  const { s } = ctx,
    volet = ongletActif(ctx, VOLETS, 'volet'),
    de = (id) => s.joueur(id),
    retourMatch = ctx.q.match;
  if (annulations.source !== s) annulations = { source: s, pile: [] };
  const pile = annulations.pile;
  let compo = compoCourante(s),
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
    ctx.agir('compo', compo).catch((e) => ctx.avis(e.message, 'mauvais'));
    dessiner();
    return true;
  }
  const bouger = (a, b) => changer(C.deplacer(compo, a, b));

  /* ----- Dessin ----- */
  const etiquette = (j, poste) =>
    h`${j.nom}, numéro ${j.numero}, ${POSTES[poste]}${C.inhabituel(j, poste) && ', poste inhabituel'}${indisponible(j) && ', indisponible'}`;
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
      e.setAttribute('aria-label', etiquette(j, p.poste));
      const inh = C.inhabituel(j, p.poste);
      e.innerHTML = h`${maillot(s.monClub?.tenue, j.numero, { taille: 46 })}${indisponible(j) ? h`<i class="signal grave" title="Indisponible">${icone('faKitMedical')}</i>` : inh ? h`<i class="signal" title="Poste inhabituel">${icone('faTriangleExclamation')}</i>` : ''}<b>${j.court || j.nom}</b><small>${p.poste}</small>`;
    });
    for (const [id, e] of pions)
      if (!vus.has(id)) {
        e.remove();
        pions.delete(id);
      }
  }
  function dessinerInfos() {
    const { erreurs, avis } = C.controler(compo, de, indisponible),
      j = sel && de(lire(sel)),
      ef = s.effectif().length;
    el.querySelector('#nom-formation').textContent = compo.formation;
    el.querySelector('[data-a=annuler]').disabled = !pile.length;
    el.querySelector('.selection').innerHTML = j
      ? h`${maillot(s.monClub?.tenue, j.numero, { taille: 42 })}<div><b>${j.nom}</b><p>${POSTES[j.poste]} · ${condition(j)}</p></div><p class="doux">${sel.zone === 'xi' ? 'Touchez un coéquipier ou un remplaçant pour échanger.' : 'Touchez une place du terrain.'}</p><div class="rang">${bouton('Voir la fiche', { href: lien('joueur/' + j.id), genre: 'discret', icone: 'faIdCard' })}${sel.zone === 'xi' ? bouton('Sortir du onze', { action: 'sortir', genre: 'discret', icone: 'faArrowRightFromBracket' }) : ''}</div>`
      : !ef
        ? h`${icone('faCircleInfo')}<p>Aucun joueur pour l’instant. Choisissez une formation et préparez vos consignes.</p>`
        : erreurs.length
          ? h`<span class="ton-mauvais">${icone('faCircleExclamation')}</span><p><b>Composition incomplète.</b> ${erreurs.slice(0, 2).join(' ')}</p>`
          : avis.length
            ? h`<span class="ton-moyen">${icone('faTriangleExclamation')}</span><p><b>${pluriel(avis.length, 'poste inhabituel', 'postes inhabituels')}.</b> ${avis.slice(0, 2).join(' ')}</p>`
            : h`<span class="ton-bon">${icone('faCheck')}</span><p><b>Onze complet.</b> Chaque joueur occupe un poste qu’il connaît.</p>`;
  }
  const voletBanc = () =>
    compo.banc.length
      ? h`<ul class="banc">${compo.banc.map((id, i) => {
          const j = de(id),
            choisi = sel?.zone === 'banc' && sel.i === i;
          return h`<li><button type="button" data-place="banc:${i}" class="${choisi ? 'choisi' : ''} ${sel?.zone === 'xi' ? 'cible' : ''}" aria-pressed="${choisi}">${maillot(s.monClub?.tenue, j.numero, { taille: 32 })}<span><b>${j.court || j.nom}</b><small>${j.poste}${j.autresPostes?.length ? ' · ' + j.autresPostes.join(' · ') : ''}</small></span>${indisponible(j) ? etatJoueur(s, j) : condition(j)}</button></li>`;
        })}</ul>`
      : vide('faChair', 'Personne sur le banc.');
  const voletConsignes = () =>
    h`<fieldset class="styles"><legend>Style de jeu</legend>${Object.entries(C.STYLES).map(([k, x]) => h`<label><input type="radio" name="style" value="${k}" data-a-change="style"${compo.consignes.style === k ? brut(' checked') : ''} /><span><b>${x.nom}</b><small>${x.effet}</small></span></label>`)}</fieldset>${C.REGLAGES.map(([k, n, a, b]) => h`<label class="curseur"><span>${n}</span><input type="range" min="0" max="100" step="5" name="${k}" data-a-change="consigne" value="${compo.consignes[k]}" aria-valuetext="${compo.consignes[k]} sur 100" style="--v:${compo.consignes[k]}%" /><small><span>${a}</span><span>${b}</span></small></label>`)}${bouton('Réinitialiser', { action: 'consignesNeuves', icone: 'faRotateLeft', genre: 'discret' })}`;
  const voletTireurs = () =>
    s.effectif().length
      ? h`${TIRS.map(([k, n]) => {
          const l = compo.tireurs[k].filter((id) => de(id));
          return h`<section class="tireurs"><h3>${n}</h3><ol>${l.map((id, i) => h`<li>${maillot(s.monClub?.tenue, de(id).numero, { taille: 28 })}<span>${de(id).court || de(id).nom}${!compo.xi.includes(id) && h`<small>Pas titulaire</small>`}</span>${boutonIcone('faChevronUp', `Monter ${de(id).nom}`, { action: 'tireur', id: `${k}:${i}:haut`, attrs: { disabled: i === 0 } })}${boutonIcone('faChevronDown', `Descendre ${de(id).nom}`, { action: 'tireur', id: `${k}:${i}:bas`, attrs: { disabled: i === l.length - 1 } })}${boutonIcone('faXmark', `Retirer ${de(id).nom}`, { action: 'tireur', id: `${k}:${i}:non` })}</li>`)}</ol><label class="champ"><span class="invisible">Ajouter un tireur : ${n}</span><select data-a-change="ajoutTireur" name="${k}"><option value="">Ajouter un tireur…</option>${compo.xi.filter((id) => id && !l.includes(id)).map((id) => h`<option value="${id}">${de(id).nom}</option>`)}</select></label></section>`;
        })}`
      : vide('faFutbol', 'Aucun joueur à désigner.');
  const voletTactiques = () =>
    h`${bouton('Enregistrer cette tactique', { action: 'enregistrer', genre: 'fort', icone: 'faFloppyDisk' })}${
      s.tactiques.length
        ? h`<ul class="mes-tactiques">${s.tactiques.map((t) => h`<li>${miniTerrain(pointsFormation(t.compo.formation), { titre: t.compo.formation })}<div><b>${t.nom}</b><small>${t.compo.formation} · ${C.STYLES[t.compo.consignes.style]?.nom ?? 'Personnalisé'}</small><small>Modifiée le ${date(t.modifieLe)}</small><div class="rang">${bouton('Charger', { action: 'charger', id: t.id, genre: 'petit' })}${boutonIcone('faFloppyDisk', 'Remplacer par la tactique actuelle', { action: 'remplacer', id: t.id })}${boutonIcone('faCopy', 'Dupliquer', { action: 'dupliquer', id: t.id })}${boutonIcone('faPen', 'Renommer', { action: 'renommer', id: t.id })}${boutonIcone('faTrash', 'Supprimer', { action: 'supprimer', id: t.id })}</div></div></li>`)}</ul>`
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
    const f = document.activeElement?.dataset?.place;
    dessinerTerrain();
    dessinerInfos();
    dessinerVolet();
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
    drag.fantome.innerHTML = h`${maillot(s.monClub?.tenue, j.numero, { taille: 58 })}<b></b>`;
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
      memes = v && v.zone === drag.de.zone && v.i === drag.de.i;
    el.querySelectorAll('.visee').forEach((n) => n.classList.remove('visee'));
    drag.vers = memes || (v?.zone === 'banc' && drag.de.zone === 'banc') ? null : v;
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
  function lacher(valider) {
    if (!drag) return;
    const d = drag;
    clearTimeout(d.attente);
    drag = null;
    if (!d.actif) return;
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
    pointerup: (e) => drag && e.pointerId === drag.id && lacher(true),
    pointercancel: (e) => drag && e.pointerId === drag.id && lacher(false),
    blur: () => lacher(false),
  };
  const bloquerDefilement = (e) => drag?.actif && e.preventDefault();

  const enregistrer = (l) => ctx.agir('tactique', l).then(() => dessinerVolet());
  const nouvelId = () => `t${Date.now().toString(36)}`;
  const actions = {
    annuler: () => {
      const p = pile.pop();
      if (p) changer(C.normaliser(p, s.effectif()), { memoriser: false });
    },
    rapide: () => {
      if (!s.effectif().length) return ctx.avis('Aucun joueur disponible.');
      if (changer(compositionRapide(s, compo)))
        ctx.avis(compo.xi.includes(null) ? 'Il manque des joueurs disponibles.' : 'Onze complété');
    },
    sortir: () => sel && bouger(sel, { zone: 'banc', i: compo.banc.length }),
    formation: async () => {
      const f = await choisirFormation(ctx, compo.formation);
      if (f && f !== compo.formation) changer(C.changerFormation(compo, f, de));
    },
    style: (c) => changer({ ...compo, consignes: C.appliquerStyle(c.value) }),
    consigne: (c) => changer({ ...compo, consignes: { ...compo.consignes, [c.name]: +c.value, style: 'personnel' } }),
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
        valeur: `${compo.formation} ${C.STYLES[compo.consignes.style]?.nom ?? 'personnalisé'}`,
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
    corps: h`<div class="tactique-grille"><div class="terrain-cadre"><div class="terrain-tactique" role="group" aria-label="Terrain, attaque en haut"><svg viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map((i) => h`<rect x="0" y="${i * 15}" width="68" height="15" class="${i % 2 ? 'bande-b' : 'bande-a'}"/>`)}${LIGNES}</svg></div><div class="selection" aria-live="polite"></div></div><aside class="volet">${onglets(VOLETS, volet, 'volet', 'Réglages de la tactique')}<div class="volet-corps panneau" role="tabpanel" aria-labelledby="onglet-volet-${volet}"></div></aside></div>`,
    actions,
    clavier(e) {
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
      for (const n of ['pointermove', 'pointerup', 'pointercancel', 'blur']) removeEventListener(n, sur[n]);
      document.removeEventListener('touchmove', bloquerDefilement);
    },
  };
}
async function choisirFormation(ctx, actuelle) {
  let choisie = null;
  const rendre = (t) => {
    const l = Object.entries(FORMATIONS).filter(([n]) =>
        cle(n).replace(/-/g, '').includes(cle(t).replace(/[-\s]/g, '')),
      ),
      g = [...new Set(l.map(([, f]) => f.groupe))];
    return l.length
      ? h`${g.map((n) => h`<h3>${n}</h3><div class="grille-formations">${l.filter(([, f]) => f.groupe === n).map(([k]) => h`<button type="button" data-formation="${k}" aria-pressed="${k === actuelle}">${miniTerrain(pointsFormation(k), { titre: '' })}<b>${k}</b></button>`)}</div>`)}`
      : vide('faMagnifyingGlass', 'Aucune formation trouvée.');
  };
  await ctx.fenetre({
    titre: 'Choisir une formation',
    large: true,
    boutons: [],
    corps: h`<label class="champ-ic">${icone('faMagnifyingGlass')}<input type="search" placeholder="4-3-3, 352…" aria-label="Rechercher une formation" autofocus autocomplete="off" /></label><div class="formations">${rendre('')}</div>`,
    monter(d, fermer) {
      const z = d.querySelector('.formations');
      d.querySelector('input').addEventListener('input', (e) => (z.innerHTML = rendre(e.target.value)));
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
