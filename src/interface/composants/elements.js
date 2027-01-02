/** Éléments communs à tous les écrans. Aucun ne modifie les données. */
import { h, brut, echapper } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { nombre, cle, date, ABSENT } from '../noyau/format.js';
import { maillot, ecusson, drapeau } from './dessins.js';

const attributs = (o = {}) =>
  brut(
    Object.entries(o)
      .filter(([, v]) => v !== undefined && v !== null && v !== false)
      .map(([k, v]) => ` ${k}="${v === true ? '' : echapper(v)}"`)
      .join(''),
  );

/** Bouton. `raison` le désactive et explique pourquoi. */
export const bouton = (texte, { action, id, icone: ic, genre = '', raison, href, attrs, titre } = {}) => {
  const contenu = h`${ic && icone(ic)}<span>${texte}</span>`;
  if (raison)
    return h`<span class="bulle-hote" data-bulle="${raison}" tabindex="0"><button type="button" class="btn ${genre}" disabled aria-label="${texte} : ${raison}">${contenu}</button></span>`;
  if (href) return h`<a class="btn ${genre}" href="${href}"${attributs(attrs)}>${contenu}</a>`;
  return h`<button type="button" class="btn ${genre}" data-a="${action}"${attributs({ 'data-id': id, title: titre, ...attrs })}>${contenu}</button>`;
};
export const boutonIcone = (ic, titre, { action, id, attrs, genre = '' } = {}) =>
  h`<button type="button" class="btn-ic ${genre}" data-a="${action}" aria-label="${titre}" title="${titre}"${attributs({ 'data-id': id, ...attrs })}>${icone(ic)}</button>`;

export const carte = (titre, corps, { ic, action, cls = '', id, sous } = {}) =>
  h`<section class="carte ${cls}"${attributs({ id })}>${
    titre &&
    h`<header class="carte-tete"><h2>${ic && icone(ic)}${titre}${sous && h`<small>${sous}</small>`}</h2>${action}</header>`
  }<div class="carte-corps">${corps}</div></section>`;
export const lienCarte = (texte, href) =>
  h`<a class="lien-carte" href="${href}">${texte}${icone('faChevronRight')}</a>`;

export const vide = (ic, phrase, action, detail) =>
  h`<div class="vide"><span class="vide-ic">${icone(ic)}</span><p>${phrase}</p>${detail && h`<p class="doux">${detail}</p>`}${action}</div>`;

export const puce = (texte, ton = '', ic) => h`<span class="puce ${ton}">${ic && icone(ic)}${texte}</span>`;

/** Onglets : l'onglet choisi reste dans l'adresse, donc retrouvé au retour. */
export const onglets = (liste, actif, cleQ = 'onglet', nom = 'Sections') =>
  h`<div class="onglets" role="tablist" aria-label="${nom}">${liste.map(
    ([id, texte, n]) =>
      h`<button type="button" role="tab" id="onglet-${cleQ}-${id}" aria-selected="${id === actif ? 'true' : 'false'}" tabindex="${id === actif ? 0 : -1}" data-a="onglet" data-cle="${cleQ}" data-id="${id}">${texte}${n ? h`<b>${n}</b>` : ''}</button>`,
  )}</div>`;
export const ongletActif = (ctx, liste, cleQ = 'onglet') =>
  liste.some(([id]) => id === ctx.q[cleQ]) ? ctx.q[cleQ] : liste[0][0];
export const panneau = (contenu, id, cleQ = 'onglet') =>
  h`<div class="panneau" role="tabpanel" aria-labelledby="onglet-${cleQ}-${id}">${contenu}</div>`;

export const choix = (nom, options, valeur, etiquette) =>
  h`<label class="champ champ-court"><span>${etiquette}</span><select data-filtre="${nom}">${options.map(
    ([v, t]) => h`<option value="${v}"${String(v) === String(valeur ?? '') ? brut(' selected') : ''}>${t}</option>`,
  )}</select></label>`;
export const recherche = (nom, valeur, etiquette) =>
  h`<label class="champ champ-recherche"><span>${etiquette}</span><span class="champ-ic">${icone('faMagnifyingGlass')}<input type="search" data-filtre="${nom}" value="${valeur ?? ''}" placeholder="${etiquette}" autocomplete="off" /></span></label>`;
export const filtres = (...c) => h`<div class="filtres">${c}</div>`;

/**
 * Tableau triable. Colonnes : { id, nom, rendu(l), val(l)?, num?, titre? }. Le tri reste dans l'adresse.
 */
export function tableau(
  ctx,
  colonnes,
  lignes,
  { cleTri = 'tri', defaut, attrsLigne, limite = 60, legende, videTexte } = {},
) {
  if (!lignes.length) return vide('faMagnifyingGlass', videTexte || 'Aucun résultat avec ces filtres.');
  const [idTri, sens] = (ctx.q[cleTri] || defaut || '').split(':'),
    col = colonnes.find((c) => c.id === idTri && c.val);
  let l = lignes;
  if (col) {
    const s = sens === 'desc' ? -1 : 1;
    l = [...lignes].sort((a, b) => {
      const x = col.val(a),
        y = col.val(b);
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return s * (typeof x === 'string' ? cle(x).localeCompare(cle(y)) : x - y);
    });
  }
  const max = Number(ctx.q.max) || limite;
  return h`<div class="tableau-cadre" tabindex="0" role="region" aria-label="${legende || 'Tableau'}"><table class="tableau"><thead><tr>${colonnes.map(
    (c) =>
      h`<th scope="col" class="${c.num ? 'num' : ''} ${c.cls || ''}"${c === col ? brut(` aria-sort="${sens === 'desc' ? 'descending' : 'ascending'}"`) : ''}>${
        c.val
          ? h`<button type="button" data-a="trier" data-cle="${cleTri}" data-id="${c.id}" data-sens="${c === col ? (sens === 'desc' ? 'asc' : 'desc') : c.num ? 'desc' : 'asc'}"${c.titre ? h` title="${c.titre}"` : ''}>${c.nom}${c === col && icone(sens === 'desc' ? 'faCaretDown' : 'faCaretUp')}</button>`
          : h`<span${c.titre ? h` title="${c.titre}"` : ''}>${c.nom}</span>`
      }</th>`,
  )}</tr></thead><tbody>${l
    .slice(0, max)
    .map(
      (x, i) =>
        h`<tr${attributs(attrsLigne?.(x))}>${colonnes.map((c) => h`<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${c.rendu(x, i)}</td>`)}</tr>`,
    )}</tbody></table></div>${l.length > max && h`<div class="suite">${bouton(`Afficher plus (${l.length - max} de plus)`, { action: 'plus', id: max + limite })}</div>`}`;
}

/* ---------- Personnes, clubs, textes ---------- */
export const nomClub = (c, { taille = 22, court } = {}) =>
  c?.reference
    ? h`<span class="nom-club">${ecusson(c, taille)}<span>${c.nom}</span></span>`
    : c
      ? h`<a class="nom-club" href="${lien((c.nation ? 'selections/' : 'club/') + c.id)}">${ecusson(c, taille)}<span>${court ? c.court : c.nom}</span></a>`
      : h`<span class="nom-club">${ecusson(null, taille)}<span>Sans club</span></span>`;
export const lienJoueur = (j, texte) =>
  j
    ? h`<a class="lien-joueur" data-joueur="${j.id}" href="${lien('joueur/' + j.id)}">${texte || j.nom}</a>`
    : 'Inconnu';
export const ligneJoueur = (s, j, { sous, taille = 32 } = {}) =>
  h`<span class="qui">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille })}<span>${lienJoueur(j)}${sous !== undefined ? h`<small>${sous}</small>` : ''}</span></span>`;
export const menuJoueur = (j) =>
  h`<button type="button" class="btn-ic menu-j" data-a="menuJoueur" data-id="${j.id}" aria-haspopup="menu" aria-label="Actions pour ${j.nom}" title="Actions">${icone('faEllipsis')}</button>`;
export const pays = (code, texte) => h`<span class="pays">${drapeau(code)}${texte && h`<span>${texte}</span>`}</span>`;

/** Nom d'un entraîneur, avec son lien. */
export const lienCoach = (id, nom) => (id && nom ? h`<a href="${lien('entraineur/' + id)}">${nom}</a>` : (nom ?? ''));
/** Texte avec liens : [[j:id]] joueur, [[c:id]] club, [[k:id]] compétition, [[m:id|texte]] rencontre, [[e:id|nom]] entraîneur. */
export function riche(s, texte) {
  return texte.split(/(\[\[\w:[^\]]+\]\])/).map((t) => {
    const m = /^\[\[(\w):([^|\]]+)(?:\|([^\]]+))?\]\]$/.exec(t);
    if (!m) return t;
    const [, g, id, libelle] = m;
    if (g === 'j') return s.joueur(id) ? lienJoueur(s.joueur(id), libelle) : libelle || '';
    if (g === 'c')
      return s.club(id) ? h`<a href="${lien('club/' + id)}">${libelle || s.club(id).nom}</a>` : libelle || '';
    if (g === 'e') return lienCoach(id, libelle);
    if (g === 'k')
      return s.competition(id) ? h`<a href="${lien('competition/' + id)}">${libelle || s.competition(id).nom}</a>` : '';
    return h`<a href="${lien('rencontre/' + id)}">${libelle || 'la rencontre'}</a>`;
  });
}

/* ---------- Mesures ---------- */
/** Couleur fonctionnelle rouge → orange → vert, 0 à 100. */
export const teinte = (v) => (v >= 80 ? 'n5' : v >= 65 ? 'n4' : v >= 50 ? 'n3' : v >= 35 ? 'n2' : 'n1');
export const jauge = (nom, v, { max = 100, texte, ton, cls = '' } = {}) =>
  h`<div class="jauge ${cls}"><span>${nom}</span><i role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${v ?? 0}" aria-label="${nom}"><b class="${ton || teinte((100 * v) / max)}" style="--v:${Math.max(0, Math.min(100, (100 * (v ?? 0)) / max))}%"></b></i><strong>${texte ?? nombre(v)}</strong></div>`;
export const condition = (j) =>
  j.condition === null || j.condition === undefined
    ? h`<span class="doux">–</span>`
    : h`<span class="condition" title="Condition physique"><i><b class="${teinte(j.condition)}" style="--v:${j.condition}%"></b></i>${j.condition} %</span>`;
export const etatJoueur = (s, j) => {
  if (j.appel) return puce(`En sélection jusqu’au ${date(j.appel.retour, 'jour')}`, 'moyen', 'faFlag');
  if (j.transit) return puce(`${j.transit.nom}, ${date(j.transit.date, 'jour')}`, 'moyen', 'faPlane');
  if (j.blessure) return puce('Blessé', 'mauvais', 'faKitMedical');
  if (j.suspendu) return puce('Suspendu', 'mauvais', 'faBan');
  if (j.ecarte) return puce('Avec les jeunes', 'moyen', 'faSeedling');
  if (j.condition !== null && j.condition < 65) return puce('Fatigué', 'moyen', 'faBatteryQuarter');
  if (j.enPret) return puce('En prêt', '', 'faRightLeft');
  if (j.condition === null || j.condition === undefined) return h`<span class="doux">–</span>`;
  return puce('Disponible', 'bon', 'faCheck');
};
export const indisponible = (j) => Boolean(j.blessure || j.suspendu || j.transit || j.appel);

const LETTRES = { V: ['Victoire', 'v'], N: ['Nul', 'n'], D: ['Défaite', 'd'] };
export const lettre = (r) =>
  r ? h`<span class="res res-${LETTRES[r][1]}" title="${LETTRES[r][0]}">${r}</span>` : h`<span class="res">–</span>`;
export const forme = (liste) =>
  liste.length
    ? h`<span class="forme" aria-label="Forme récente">${liste.map((r) => lettre(r))}</span>`
    : h`<span class="doux">Aucun match joué</span>`;

export const chiffre = (nom, valeur, { sous, anime, dec = 0, suffixe = '', ic, ton = '' } = {}) =>
  h`<div class="chiffre ${ton}"><span class="chiffre-nom">${ic && icone(ic)}${nom}</span><strong${anime && typeof valeur === 'number' ? h` data-compteur="${valeur}" data-dec="${dec}" data-suffixe="${suffixe}"` : ''}>${typeof valeur === 'number' ? nombre(valeur, dec) + suffixe : (valeur ?? ABSENT)}</strong>${sous && h`<small>${sous}</small>`}</div>`;
export const fiche = (paires) =>
  h`<dl class="fiche">${paires.filter(Boolean).map(([k, v]) => h`<div><dt>${k}</dt><dd>${v ?? ABSENT}</dd></div>`)}</dl>`;

/** Comparaison face à face ; les valeurs viennent telles quelles des données. */
export const duel = (nom, a, b, { dec = 0, suffixe = '' } = {}) => {
  if (a === null || a === undefined || b === null || b === undefined)
    return h`<div class="duel"><b>–</b><span>${nom}</span><b>–</b></div>`;
  const t = a + b || 1;
  return h`<div class="duel ${a > b ? 'g' : b > a ? 'dr' : ''}"><b>${nombre(a, dec)}${suffixe}</b><span>${nom}</span><b>${nombre(b, dec)}${suffixe}</b><i aria-hidden="true"><u style="--v:${(100 * a) / t}%"></u><u style="--v:${(100 * b) / t}%"></u></i></div>`;
};

/* ---------- Rencontres ---------- */
export const STATUTS = {
  reporte: ['Reporté', 'moyen', 'faCalendarXmark'],
  annule: ['Annulé', 'mauvais', 'faBan'],
  reprogramme: ['Reprogrammé', 'moyen', 'faCalendarPlus'],
  aconfirmer: ['Date à confirmer', '', 'faCalendarDay'],
};
export const statutMatch = (m) => (STATUTS[m.statut] ? puce(...STATUTS[m.statut]) : '');
export const scoreDe = (m) =>
  m.score
    ? h`${m.score[0]}<i>–</i>${m.score[1]}${m.tab && h`<small>t.a.b. ${m.tab.join('–')}</small>`}`
    : m.heure || 'À fixer';
export const ligneMatch = (s, m, { avecDate = true } = {}) =>
  h`<a class="ligne-match ${m.score ? 'joue' : ''}" href="${lien((m.score ? 'rapport/' : 'rencontre/') + m.id)}">${avecDate && h`<time>${date(m.date, 'courte')}</time>`}<span class="lm-club">${s.club(m.dom)?.court ?? 'À désigner'}${ecusson(s.club(m.dom), 22)}</span><strong>${scoreDe(m)}</strong><span class="lm-club">${ecusson(s.club(m.ext), 22)}${s.club(m.ext)?.court ?? 'À désigner'}</span>${statutMatch(m)}</a>`;
