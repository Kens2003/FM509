/** Lecture du wikitexte : modèles, liens, sections et tableaux. Aucune dépendance. */

/** Retire commentaires, références et balises sans texte utile. */
export const nettoyer = (t) =>
  t
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[\s\S]*?<\/ref>/gi, '')
    .replace(/<\/?(?:nowiki|onlyinclude|includeonly|noinclude)[^>]*>/gi, '');

/** Coupe sur un séparateur, seulement hors des modèles, liens et tableaux. */
export function couper(t, separateur) {
  const r = [];
  let niveau = 0,
    debut = 0;
  for (let i = 0; i < t.length; i++) {
    const deux = t.substr(i, 2);
    if (deux === '{{' || deux === '[[' || deux === '{|') {
      niveau++;
      i++;
    } else if ((deux === '}}' || deux === ']]' || deux === '|}') && niveau > 0) {
      niveau--;
      i++;
    } else if (niveau === 0 && t.startsWith(separateur, i)) {
      r.push(t.slice(debut, i));
      i += separateur.length - 1;
      debut = i + 1;
    }
  }
  r.push(t.slice(debut));
  return r;
}

/** Fin du bloc ouvert en i, ou -1. */
function fermer(t, i, ouvre, ferme) {
  let n = 0;
  for (let k = i; k < t.length; k++) {
    if (t.startsWith(ouvre, k)) {
      n++;
      k += ouvre.length - 1;
    } else if (t.startsWith(ferme, k)) {
      n--;
      k += ferme.length - 1;
      if (!n) return k + 1;
    }
  }
  return -1;
}

export function lireModele(corps) {
  const [nom, ...args] = couper(corps, '|'),
    params = {};
  let k = 0;
  for (const a of args) {
    const e = couper(a, '=');
    if (e.length > 1 && /^[\p{L}\p{N}_\s.'’-]{1,40}$/u.test(e[0]))
      params[e[0].trim().toLowerCase()] = e.slice(1).join('=').trim();
    else params[++k] = a.trim();
  }
  return { nom: nom.replace(/_/g, ' ').trim().toLowerCase(), params, positionnels: k };
}
/** Modèles de premier niveau dont le nom convient, avec leur position. */
export function modeles(t, filtre = () => true) {
  const r = [];
  for (let i = t.indexOf('{{'); i >= 0;) {
    const f = fermer(t, i, '{{', '}}');
    if (f < 0) {
      i = t.indexOf('{{', i + 2);
      continue;
    }
    const nom =
      /^\{\{\s*([^|{}\n]*)/
        .exec(t.slice(i, i + 80))?.[1]
        .trim()
        .toLowerCase() ?? '';
    if (filtre(nom)) {
      r.push({ ...lireModele(t.slice(i + 2, f - 2)), debut: i, fin: f });
      i = t.indexOf('{{', f);
    } else i = t.indexOf('{{', i + 2); // cherche aussi à l'intérieur
  }
  return r;
}

/** Liens internes : { cible, texte }. Les fichiers et catégories sont ignorés. */
export const liens = (t) =>
  [...t.matchAll(/\[\[([^[\]|]+)(?:\|([^[\]]*))?\]\]/g)]
    .map((m) => ({ cible: m[1].trim(), texte: (m[2] ?? m[1]).trim() }))
    .filter((l) => !/^(?:file|image|category|fichier|datei|archivo|:category):/i.test(l.cible));

const SIMPLES =
  /^(?:nowrap|nobreak|small|smaller|big|center|nobold|nts|formatnum|lang|sort|abbr|tooltip|sortname|sortdash|nihongo|native name|age|interlanguage link|ill|ill-wd|dash|ubl|unbulleted list|plainlist|hlist|flatlist|lower|raise|noitalic|efn|cvt|convert|height|start date|start date and age|birth date|birth date and age|bda|circa|c\.|url)$/;
/** Texte lisible d'un fragment. */
export function enTexte(t) {
  let s = nettoyer(t ?? '');
  for (let k = 0; k < 6 && s.includes('{{'); k++)
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_, corps) => {
      const { nom, params: p } = lireModele(corps);
      if (!SIMPLES.test(nom) || nom === 'efn' || nom === 'age') return '';
      if (nom === 'sort' || nom === 'lang' || nom === 'native name') return p[2] ?? p[1] ?? '';
      if (nom === 'sortname') return `${p[1] ?? ''} ${p[2] ?? ''}`;
      if (nom === 'dash') return '–';
      if (/list|ubl/.test(nom))
        return Object.keys(p)
          .filter((c) => /^\d+$/.test(c))
          .map((c) => p[c])
          .join('\n');
      return p[1] ?? '';
    });
  return s
    .replace(/\[\[(?:file|image|fichier):[^\]]*\]\]/gi, '')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\S+\s?([^\]]*)\]/g, '$1')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/[ \t\u00a0\u200b\u200e]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .trim();
}
export const premiereLigne = (t) =>
  enTexte(t)
    .split('\n')
    .find((l) => l.trim())
    ?.trim() ?? '';
export const entier = (t) => {
  const m = /-?(?:\d{1,3}(?:[,.\s\u202f\u00a0]\d{3})+(?!\d)|\d+)/.exec(enTexte(String(t ?? '')));
  if (!m) return null;
  const n = Number(m[0].replace(/[,.\s\u202f\u00a0]/g, ''));
  return Number.isSafeInteger(n) ? n : null;
};

/** Sections : [{ titre, niveau, parents, corps }], corps sans les sous-sections. */
export function sections(t) {
  const r = [{ titre: '', niveau: 1, parents: [], corps: '' }],
    pile = [];
  let fin = 0;
  for (const m of t.matchAll(/^(={2,6})[ \t]*(.+?)[ \t]*\1[ \t]*$/gm)) {
    r.at(-1).corps = t.slice(fin, m.index);
    const niveau = m[1].length;
    while (pile.length && pile.at(-1).niveau >= niveau) pile.pop();
    const s = { titre: enTexte(m[2]), niveau, parents: pile.map((p) => p.titre), corps: '' };
    r.push(s);
    pile.push(s);
    fin = m.index + m[0].length;
  }
  r.at(-1).corps = t.slice(fin);
  return r;
}
/** Texte d'une section et de ses sous-sections. */
export function section(t, motif, sauf = null) {
  const l = sections(t),
    i = l.findIndex((s) => motif.test(s.titre));
  if (i < 0) return null;
  let r = l[i].corps;
  for (let k = i + 1; k < l.length && l[k].niveau > l[i].niveau; k++)
    if (!sauf?.test(l[k].titre)) r += '\n' + l[k].corps;
  return r;
}

/** Tableaux de premier niveau, en grilles rectangulaires (rowspan et colspan dépliés). Cellule : { t, entete }. */
export function tableaux(t) {
  const r = [];
  for (let i = t.search(/^[ :]*\{\|/m); i >= 0;) {
    const d = t.indexOf('{|', i),
      f = fermer(t, d, '{|', '|}');
    if (f < 0) break;
    r.push(grille(t.slice(d, f - 2)));
    const s = t.slice(f).search(/^[ :]*\{\|/m);
    i = s < 0 ? -1 : f + s;
  }
  return r;
}
function grille(t) {
  const lignes = couperLignes(t).slice(1),
    rangs = [];
  let rang = null;
  for (const l of lignes) {
    if (/^\|-/.test(l)) {
      rang = [];
      rangs.push(rang);
    } else if (/^\|\+/.test(l)) continue;
    else if (/^[|!]/.test(l)) {
      if (!rang) rangs.push((rang = []));
      const entete = l[0] === '!',
        cellules = couper(l.slice(1), '||').flatMap((c) => (entete ? couper(c, '!!') : [c]));
      for (const c of cellules) {
        const p = couper(c, '|'),
          attr =
            p.length > 1 && /=/.test(p[0]) && !/\[\[|\{\{(?!nowrap)/.test(p[0].split('=')[0])
              ? p[0]
              : p.length > 1 && !p[0].includes('[[')
                ? p[0]
                : '',
          n = (nom) =>
            Math.min(60, Number(new RegExp(`${nom}\\s*=\\s*["']?\\s*(\\d+)`, 'i').exec(attr)?.[1] ?? 1) || 1);
        rang.push({ t: (p.length > 1 ? p.slice(1).join('|') : c).trim(), entete, l: n('colspan'), h: n('rowspan') });
      }
    } else if (rang?.length) rang.at(-1).t += '\n' + l;
  }
  const g = [];
  rangs
    .filter((x) => x.length)
    .forEach((cellules, y) => {
      g[y] ??= [];
      let x = 0;
      for (const c of cellules) {
        while (g[y][x]) x++;
        for (let dy = 0; dy < c.h; dy++)
          for (let dx = 0; dx < c.l; dx++)
            (g[y + dy] ??= [])[x + dx] = { t: c.t, entete: c.entete, suite: dx > 0 || dy > 0 };
        x += c.l;
      }
    });
  return g.slice(0, rangs.filter((x) => x.length).length);
}
/** Lignes d'un tableau, sans couper à l'intérieur d'un modèle ou d'un lien. */
const couperLignes = (t) => {
  const r = [];
  let niveau = 0,
    debut = 0;
  for (let i = 0; i < t.length; i++) {
    const d = t.substr(i, 2);
    if (d === '{{' || d === '[[') {
      niveau++;
      i++;
    } else if ((d === '}}' || d === ']]') && niveau) {
      niveau--;
      i++;
    } else if (t[i] === '\n' && !niveau) {
      r.push(t.slice(debut, i).trim());
      debut = i + 1;
    }
  }
  r.push(t.slice(debut).trim());
  return r;
};
