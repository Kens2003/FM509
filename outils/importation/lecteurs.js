/** Transforme les pages collectées en faits bruts. Aucune écriture, aucun réseau : tout est testable hors ligne. */
import { codePays } from './pays.js';
import { enTexte, entier, liens, modeles, nettoyer, premiereLigne, section, sections, tableaux } from './wikitexte.js';

const MOIS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const deux = (n) => String(n).padStart(2, '0');
/** Date écrite en anglais → AAAA-MM-JJ, AAAA-MM ou AAAA, sinon null. */
export function lireDateAnglaise(t) {
  const s = enTexte(t ?? '');
  let m = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?,?\s+(\d{4})/.exec(s);
  if (m) {
    const k = MOIS.findIndex((x) => x.startsWith(m[2].toLowerCase()) && m[2].length >= 3);
    if (k >= 0) return `${m[3]}-${deux(k + 1)}-${deux(m[1])}`;
  }
  m = /([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/.exec(s);
  if (m) {
    const k = MOIS.findIndex((x) => x.startsWith(m[1].toLowerCase()) && m[1].length >= 3);
    if (k >= 0) return `${m[3]}-${deux(k + 1)}-${deux(m[2])}`;
  }
  m = /(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[0];
  m = /([A-Za-z]{3,})\s+(\d{4})/.exec(s);
  if (m) {
    const k = MOIS.findIndex((x) => x.startsWith(m[1].toLowerCase()));
    if (k >= 0) return `${m[2]}-${deux(k + 1)}`;
  }
  return /\b(1[89]\d\d|20\d\d)\b/.exec(s)?.[1] ?? null;
}
/** Date d'un modèle {{birth date…|1998|12|20}} ou {{start date…}}. */
export function lireDateModele(t) {
  for (const { nom, params: p } of modeles(t ?? '', (n) => /date|bda|dob/.test(n))) {
    const v = [1, 2, 3, 4, 5, 6]
      .map((k) => p[k])
      .filter((x) => /^\d+$/.test(x ?? ''))
      .map(Number);
    if (/birth-date|birth based/.test(nom)) {
      const d = lireDateAnglaise(p[1]);
      if (d) return d;
    }
    if (v[0] > 1800)
      return v[2] ? `${v[0]}-${deux(v[1])}-${deux(v[2])}` : v[1] && v[1] <= 12 ? `${v[0]}-${deux(v[1])}` : String(v[0]);
  }
  return lireDateAnglaise(t);
}

/* ---------- Saison d'un championnat ---------- */
const entete = (g, motif) => {
  for (const l of g.slice(0, 2)) {
    const i = l.findIndex((c) => c && motif.test(enTexte(c.t)));
    if (i >= 0) return i;
  }
  return -1;
};
export function lireSaison(texte) {
  const t = nettoyer(texte),
    info = infobox(t, /infobox (?:football )?(?:league )?season|infobox football league season/) ?? {},
    grilles = tableaux(t),
    lieux = grilles.find((g) => entete(g, /^capacity/i) >= 0 && entete(g, /^(stadium|venue|ground)/i) >= 0) ?? [],
    postes = grilles.find((g) => entete(g, /^captain/i) >= 0) ?? [],
    clubs = [];
  const cs = entete(lieux, /^(stadium|venue|ground)/i),
    cc = entete(lieux, /^capacity/i);
  for (const l of lieux.slice(1)) {
    const k = liens(l[0]?.t ?? '')[0];
    if (!k || l[0].entete) continue;
    const stade = liens(l[cs]?.t ?? '')[0];
    clubs.push({
      page: k.cible,
      nom: k.texte.replace(/\s+/g, ' '),
      ville: premiereLigne(l[1]?.t ?? '').replace(/\s*\(.*$/, '') || null,
      stadePage: stade?.cible ?? null,
      stadeNom: stade?.texte ?? premiereLigne(l[cs]?.t ?? ''),
      capacite: entier(l[cc]?.t),
      entraineurs: [],
      capitaines: [],
    });
  }
  const ce = entete(postes, /^(manager|head coach|coach)/i),
    ck = entete(postes, /^captain/i);
  const nomComparable = (x) => x.toLowerCase().replace(/[^\p{L}\d]/gu, '');
  for (const l of postes.slice(1)) {
    const brut = premiereLigne(l[0]?.t ?? ''),
      lien = liens(l[0]?.t ?? '')[0]?.cible,
      c = clubs.find((x) => (lien && x.page === lien) || nomComparable(x.nom) === nomComparable(brut));
    if (!c) continue;
    c.entraineurs = personnes(l[ce]?.t ?? '');
    c.capitaines = personnes(l[ck]?.t ?? '');
  }
  const dates = enTexte(info.dates ?? '').split(/[–—-](?=\s*\d{1,2}\s+[A-Z])|\s[–—-]\s/);
  return {
    clubs,
    debut: dates[0] ? lireDateAnglaise(dates[0]) : null,
    fin: dates[1] ? lireDateAnglaise(dates[1]) : null,
    maj: lireDateAnglaise(info.updated ?? ''),
  };
}
/** Personnes citées dans une cellule : [{ page, nom, pays, interim }]. */
function personnes(t) {
  return t
    .split(/<br\s*\/?\s*>|\n/i)
    .map((l) => {
      const n = modeles(l, (x) => x === 'sortname')[0],
        k = liens(l)[0],
        pays = /\{\{(?:#invoke:flag\|\w+|flag ?(?:icon)?|fb ?icon|flagdeco)\|([^|}]+)/i.exec(l)?.[1];
      if (n && n.params.nolink !== '1') {
        const nom = `${n.params[1]} ${n.params[2]}`.trim();
        return {
          page: n.params[3] || (n.params.dab ? `${nom} (${n.params.dab})` : nom),
          nom,
          pays: codePays(pays),
          interim: /interim|caretaker/i.test(l),
        };
      }
      const nom = enTexte(l)
        .replace(/\(.*?\)|&|,/g, '')
        .trim();
      return nom
        ? { page: k?.cible ?? null, nom: k?.texte ?? nom, pays: codePays(pays), interim: /interim|caretaker/i.test(l) }
        : null;
    })
    .filter((x) => x && !/^(vacant|tba|tbd|none|—|–|-)$/i.test(x.nom));
}

/** Paramètres de la première infobox dont le nom convient. */
export function infobox(t, motif) {
  return modeles(t, (n) => motif.test(n))[0]?.params ?? null;
}

/* ---------- Club ---------- */
const AUTRE_EQUIPE =
  /reserve|academy|youth|under.?\d|\bu-?\d\d|\bb team|\bii\b|primavera|futuro|next gen|development|women|retired|former|notable|ladies|junior|\bb$|\beds\b|past players|hall of fame|filial|promesas|juvenil|affiliated|draft|not registered/i;
const MOTIF_JOUEUR = /^(fs2? ?player|football squad ?2? ?player)/;

/** Effectif : [{ nom, page, pays, poste, numero, capitaine, pretDe, preteA, finPret }]. */
export function lireEffectif(texte) {
  const r = [];
  let maj = null;
  for (const s of sections(nettoyer(texte))) {
    const chemin = [...s.parents, s.titre].join(' > ');
    if (AUTRE_EQUIPE.test(chemin)) continue;
    const l = modeles(s.corps, (n) => MOTIF_JOUEUR.test(n));
    if (!l.length) continue;
    const depart = /loan/i.test(s.titre);
    if (!depart) maj ??= lireDateAnglaise(modeles(s.corps, (n) => n === 'updated')[0]?.params[1] ?? '');
    for (const { params: p } of l) {
      const lien = liens(p.name ?? '')[0],
        nom = premiereLigne(p.name ?? '').replace(/\s*\((?:captain|vice.*)\)$/i, ''),
        autre = p.other ?? '',
        texteAutre = enTexte(autre);
      if (!nom || /^(vacant|tba|n\/a)$/i.test(nom)) continue;
      const entrant = /on loan from|loan from/i.test(texteAutre),
        sortant = !entrant && (depart || /\b(?:on loan (?:at|to)|loaned to)\b|^at /i.test(texteAutre)),
        clubs = liens(autre).filter((k) => !/captain|loan|football\)#/i.test(k.cible));
      r.push({
        nom,
        page: lien && !/^:?[a-z]{2,3}:/.test(lien.cible) ? lien.cible : null,
        pageAutre: lien ? (/^:?([a-z]{2,3}):(.+)/.exec(lien.cible)?.slice(1, 3) ?? null) : null,
        pays: codePays(p.nat ?? p[2] ?? ''),
        poste:
          (p.pos ?? '')
            .toUpperCase()
            .replace(/[^A-Z]/g, '')
            .slice(0, 2) || null,
        numero: entier(p.no ?? '') || null,
        capitaine: /(?<!vice[- ]?|\d(?:st|nd|rd|th) |third |fourth |second )captain/i.test(texteAutre),
        pretDe: entrant ? clubs.map((k) => ({ page: k.cible, nom: k.texte })) : [],
        preteA: sortant ? (clubs[0] ? { page: clubs[0].cible, nom: clubs[0].texte } : { page: null, nom: null }) : null,
        finPret: entrant || sortant ? lireDateAnglaise(/until (.+)/i.exec(texteAutre)?.[1] ?? '') : null,
      });
    }
  }
  return { joueurs: r, maj };
}
const hex = (c) =>
  /^#?[0-9a-f]{6}$/i.test(c ?? '')
    ? `#${c.replace('#', '').toLowerCase()}`
    : /^#?[0-9a-f]{3}$/i.test(c ?? '')
      ? '#' + [...c.replace('#', '').toLowerCase()].map((x) => x + x).join('')
      : null;
export function lireClub(texte) {
  const t = nettoyer(texte),
    b = infobox(t, /^infobox football club/) ?? {},
    tenue = (n) =>
      hex(b[`body${n}`])
        ? { maillot: hex(b[`body${n}`]), short: hex(b[`shorts${n}`]), bas: hex(b[`socks${n}`]) }
        : null,
    stade = liens(b.stadium ?? b.ground ?? '')[0];
  const surnoms = enTexte(b.nickname ?? b.nicknames ?? '')
    .split(/\n|;|,(?![^(]*\))/)
    .map((x) =>
      x
        .replace(/\s*\(.*?\)/g, '')
        .replace(/[()"“”]/g, '')
        .trim(),
    )
    .filter((x) => x.length > 2 && x.length < 40);
  return {
    nomOfficiel: premiereLigne(b.full_name ?? b.fullname ?? '') || null,
    nom: premiereLigne(b.name ?? b.clubname ?? '') || null,
    surnoms: [...new Set(surnoms)],
    fondation: lireDateModele((b.founded ?? '').split(/<br/i)[0]),
    stadePage: stade?.cible ?? null,
    capacite: entier(b.capacity),
    site:
      /https?:\/\/[^\s|}\]]+/.exec(b.website ?? '')?.[0] ??
      (/\{\{url\|([^|}\s]+)/i.exec(b.website ?? '')?.[1]
        ? `https://${/\{\{url\|([^|}\s]+)/i.exec(b.website)[1]}`
        : null),
    entraineurs: personnes(b.manager ?? b.mgrtitle ?? b.coach ?? ''),
    tenues: [tenue(1), tenue(2), tenue(3)],
    ...lireEffectif(texte),
    palmares: lirePalmaresClub(t),
    rivaux: [...new Set(liens(section(t, /rivalr/i) ?? '').map((l) => l.cible))],
  };
}

/* ---------- Personne ---------- */
/** Années d'un passage : « 2017–2018 », « 2024– », « 2019 ». */
export function lireAnnees(t) {
  const s = enTexte(t ?? ''),
    m = /(\d{4})?\s*([–—-])?\s*(\d{4}|\d{2}(?!\d))?/.exec(s.replace(/[^\d–—-]/g, (c) => (c === ' ' ? ' ' : '')));
  if (!m || (!m[1] && !m[3])) return null;
  const debut = m[1] ? +m[1] : null;
  let fin = m[3] ? (m[3].length === 2 && debut ? Math.floor(debut / 100) * 100 + +m[3] : +m[3]) : null;
  if (!m[2]) fin = debut;
  return { debut, fin, enCours: !!m[2] && !m[3] };
}
function passages(b, annees, clubs, matchs, buts) {
  const r = [];
  for (let k = 1; k <= 45; k++) {
    const brut = b[`${clubs}${k}`] ?? (k === 1 ? b[clubs] : undefined);
    if (!brut) continue;
    const lien = liens(brut)[0],
      texte = premiereLigne(brut),
      nom = texte
        .replace(/^→\s*/, '')
        .replace(/\s*\((?:loan|dual registration|trial|guest)[^)]*\)\s*$/i, '')
        .trim();
    if (!nom) continue;
    r.push({
      nom: lien ? enTexte(`[[${lien.cible}|${lien.texte}]]`) : nom,
      page: lien && !/^:?[a-z]{2,3}:/.test(lien.cible) ? lien.cible.split('#')[0] : null,
      pret: /→|loan/i.test(texte),
      ...(lireAnnees(b[`${annees}${k}`]) ?? { debut: null, fin: null, enCours: false }),
      matchs: matchs ? entier(b[`${matchs}${k}`] ?? '') : null,
      buts: buts ? entier(b[`${buts}${k}`] ?? '') : null,
    });
  }
  return r;
}
const PETITS_MOTS = /^(?:the|a)\s/i;
export function lirePersonne(texte) {
  const t = nettoyer(texte),
    b = infobox(t, /^infobox (?:football biography|soccer biography|football player|person|sportsperson|gaelic)/);
  if (!b) return null;
  const lieu = enTexte(b.birth_place ?? b.birthplace ?? '')
      .replace(/\n/g, ', ')
      .split(/,\s*/)
      .filter(Boolean),
    paysN = lieu.length > 1 || codePays(lieu[0]) ? codePays(lieu.at(-1).replace(PETITS_MOTS, '')) : null,
    h = enTexte(b.height ?? '');
  let taille = /(\d)[.,](\d{2})\s*m?/.exec(h);
  taille = taille ? +taille[1] * 100 + +taille[2] : +(/(\d{3})\s*cm/.exec(h)?.[1] ?? 0) || null;
  if (!taille) {
    const m = modeles(b.height ?? '', (n) => /height|convert|cvt/.test(n))[0]?.params;
    if (m?.m) taille = Math.round(+m.m * 100);
    else if (m?.cm) taille = Math.round(+m.cm);
    else if (m && /^\d(\.\d+)?$/.test(m[1] ?? '') && m[2] === 'm') taille = Math.round(+m[1] * 100);
    else if (/^\d{3}$/.test(m?.[1] ?? '') && m[2] === 'cm') taille = +m[1];
    else {
      const pieds = m?.ft ? [+m.ft, +(m.in ?? 0)] : /(\d)\s*(?:ft|')\s*(\d{1,2})/.exec(h)?.slice(1).map(Number);
      if (pieds) taille = Math.round((pieds[0] * 12 + pieds[1]) * 2.54);
    }
  }
  if (taille < 150 || taille > 215) taille = null;
  const selections = passages(b, 'national_years', 'national_team', 'national_caps', 'national_goals').concat(
    passages(b, 'nationalyears', 'nationalteam', 'nationalcaps', 'nationalgoals'),
  );
  return {
    nom: premiereLigne(b.name ?? '') || null,
    nomComplet: premiereLigne(b.full_name ?? b.fullname ?? b.birth_name ?? '') || null,
    naissance: lireDateModele(b.birth_date ?? ''),
    deces: b.death_date ? lireDateModele(b.death_date) : null,
    villeNaissance: lieu.length > (paysN ? 1 : 0) ? lieu[0] : null,
    regionNaissance: lieu.length > 2 && paysN ? lieu[1] : null,
    paysNaissance: paysN,
    taille,
    postes: enTexte(b.position ?? ''),
    numero: entier(b.club_number ?? b.clubnumber ?? '') || null,
    clubActuel: liens(b.current_club ?? b.currentclub ?? '')[0] ?? null,
    jeunes: passages(b, 'youth_years', 'youth_clubs').concat(passages(b, 'youthyears', 'youthclubs')),
    clubs: passages(b, 'years', 'clubs', 'caps', 'goals'),
    selections,
    entraine: passages(b, 'manager_years', 'manager_clubs').concat(passages(b, 'manageryears', 'managerclubs')),
    majClub: lireDateAnglaise(b.club_update ?? b['club-update'] ?? b.pcupdate ?? ''),
    majSelection: lireDateAnglaise(b.national_team_update ?? b['nationalteam-update'] ?? b.ntupdate ?? ''),
  };
}

/* ---------- Postes ---------- */
const POSTES_TEXTE = [
  ['GK', /goal ?keeper/],
  ['LWB', /left[- ]wing[- ]?back/],
  ['RWB', /right[- ]wing[- ]?back/],
  ['LB', /left[- ](?:full[- ]?)?back/],
  ['RB', /right[- ](?:full[- ]?)?back/],
  ['CB', /cent(?:re|er|ral)[- ](?:back|half|defender)|sweeper|libero/],
  ['DM', /(?:defensive|holding)[- ]midfield(?:er)?/],
  ['AM', /attacking[- ]midfield(?:er)?|playmaker/],
  ['LM', /left[- ](?:sided )?midfield(?:er)?/],
  ['RM', /right[- ](?:sided )?midfield(?:er)?/],
  ['LW', /left[- ]wing(?:er)?(?![- ]?back)|left forward/],
  ['RW', /right[- ]wing(?:er)?(?![- ]?back)|right forward/],
  ['SS', /second(?:ary)? striker|support(?:ing)? striker/],
  ['ST', /striker|cent(?:re|er)[- ]forward/],
  ['CM', /central[- ]midfield(?:er)?|box-to-box/],
];
/** Postes nommés dans un texte, dans l'ordre d'apparition. */
export function postesDans(texte) {
  const s = enTexte(texte ?? '').toLowerCase();
  return POSTES_TEXTE.map(([code, m]) => [code, s.search(m)])
    .filter(([, i]) => i >= 0)
    .sort((a, b) => a[1] - b[1])
    .map(([c]) => c);
}
const compter = (s, m) => (s.match(new RegExp(m.source, 'g')) ?? []).length;
const LIGNE_DE = {
  GK: 'GK',
  LB: 'DF',
  RB: 'DF',
  CB: 'DF',
  LWB: 'DF',
  RWB: 'DF',
  DM: 'MF',
  CM: 'MF',
  AM: 'MF',
  LM: 'MF',
  RM: 'MF',
  LW: 'FW',
  RW: 'FW',
  SS: 'FW',
  ST: 'FW',
};
/**
 * Poste principal et secondaires, du plus sûr au moins sûr : infobox, introduction, reste de l'article,
 * ligne de l'effectif. Renvoie { principal, secondaires, methode } où methode vaut infobox, texte, ligne ou null.
 */
export function deduirePostes({ infobox: champ, texte, ligne, wikidata = [] }) {
  const cite = postesDans(champ),
    t = nettoyer(texte ?? ''),
    debut = t.search(/^'''/m),
    intro = enTexte(t.slice(debut < 0 ? 0 : debut).split(/^==/m)[0])
      .slice(0, 900)
      .toLowerCase(),
    articles = enTexte(
      t.slice(debut < 0 ? 0 : debut).split(/^==\s*(?:Career stat|Honours|References)/m)[0],
    ).toLowerCase(),
    plays = /plays? (?:primarily |mainly )?(?:as|in)[^.]{0,120}/.exec(intro)?.[0] ?? '',
    general = `${enTexte(champ ?? '')} ${plays}`.toLowerCase();
  const cotes = (g, d) => {
    const a = compter(articles, g),
      b = compter(articles, d);
    return a === b ? null : a > b ? 'G' : 'D';
  };
  const gauche = /left[- ](?:wing|flank|side|back|full|foot)/,
    droite = /right[- ](?:wing|flank|side|back|full)/;
  let l = cite.length ? cite : postesDans(plays),
    methode = cite.length ? 'infobox' : l.length ? 'texte' : null;
  const ajouter = (codes) => {
    const c = cotes(gauche, droite);
    const [g, d] = codes;
    l.push(...(c === 'D' ? [d, g] : c === 'G' ? [g, d] : [g, d]));
    methode = c ? 'texte' : 'ligne';
  };
  if (!l.some((x) => ['LB', 'RB', 'LWB', 'RWB'].includes(x))) {
    if (/wing[- ]?back/.test(general)) ajouter(['LWB', 'RWB']);
    else if (/full[- ]?back/.test(general)) ajouter(['LB', 'RB']);
  }
  if (!l.some((x) => ['LW', 'RW', 'LM', 'RM'].includes(x)) && /winger|wide midfielder/.test(general)) {
    const avant = methode;
    ajouter(['LW', 'RW']);
    if (avant) methode = avant;
  }
  if (!l.length) {
    /* poste vague (« midfielder ») : les mentions précises dans l'article départagent */
    const famille =
      ligne ??
      (/goalkeeper/.test(general)
        ? 'GK'
        : /defender|back/.test(general)
          ? 'DF'
          : /midfield/.test(general)
            ? 'MF'
            : /forward|striker/.test(general)
              ? 'FW'
              : null);
    const scores = POSTES_TEXTE.filter(([c]) => LIGNE_DE[c] === famille)
      .map(([c, m]) => [c, compter(articles, m)])
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1]);
    if (scores.length) {
      l = scores.map(([c]) => c);
      methode = 'texte';
    } else if (wikidata.length) {
      l = [...wikidata];
      methode = 'texte';
    } else if (famille) {
      l = { GK: ['GK'], DF: ['CB'], MF: ['CM'], FW: ['ST'] }[famille];
      methode = 'ligne';
    }
  }
  /* un gardien n'a pas d'autre poste, et inversement */
  l = [...new Set(l)];
  if (l[0] === 'GK' || ligne === 'GK') l = ['GK'];
  else l = l.filter((c) => c !== 'GK');
  return { principal: l[0] ?? null, secondaires: l.slice(1, 4), methode: l.length ? methode : null };
}

/** Pied fort quand l'article le dit clairement. */
export function lirePied(texte) {
  const s = enTexte(nettoyer(texte ?? '')).toLowerCase();
  if (/\b(?:two-footed|both[- ]footed|ambidextrous|equally (?:good|strong|adept) with both feet)\b/.test(s)) return 'B';
  const g = compter(
      s,
      /\bleft[- ]footed (?:player|defender|cent|midfielder|winger|forward|striker|full|left|right|goalkeeper|attack|playmaker)|\bnaturally left[- ]footed|\bis left[- ]footed/,
    ),
    d = compter(
      s,
      /\bright[- ]footed (?:player|defender|cent|midfielder|winger|forward|striker|full|left|right|goalkeeper|attack|playmaker)|\bnaturally right[- ]footed|\bis right[- ]footed/,
    );
  return g === d ? null : g > d ? 'G' : 'D';
}

/* ---------- Contrat ---------- */
/**
 * Échéance de contrat lue dans l'article : « contract until 2029 », « a five-year deal » daté…
 * Dernière mention, à condition que l'échéance soit à venir. annee : année de début de la saison en cours ; un contrat
 * qui finit cette année-là a pris fin au 30 juin.
 */
export function lireContrat(texte, annee) {
  const t = corpsArticle(texte);
  let r = null;
  const motif =
    /(?:contract|deal|extension|agreement|terms|renewed|extended|signed|signing|stay|tied|commit\w*)[^.\n]{0,110}?(?:until|through|to|till|expir\w+(?: in| on)?|running to|ending in|up to)\s+(?:the (?:end|summer|conclusion) of (?:the )?|at least |(?:the )?summer (?:of )?)?((?:30 )?(?:June|July|May|December|31 December|30 June)?,?\s*)?(20[2-3]\d)(?:[–-](\d{2,4}))?/gi;
  for (const m of t.matchAll(motif)) {
    if (/\bloan\b/i.test(t.slice(Math.max(0, m.index - 25), m.index) + m[0]) && !/contract|permanent/i.test(m[0]))
      continue;
    const an = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : +m[2];
    if (an <= annee || an > annee + 9) continue;
    r = { annee: an, extrait: m[0].slice(0, 160), index: m.index, signature: anneeAvant(t, m.index, annee) };
  }
  /* « signed a four-year contract » : fin = année de signature + durée, si la mention est plus récente */
  const duree =
    /\b(?:(one|two|three|four|five|six|seven|eight|\d)(?:[- ]and[- ]a[- ]half)?)[- ]years?[- ](?:professional |long-term |new |permanent |first |initial )?(?:contract|deal|extension|agreement)\b/gi;
  for (const m of t.matchAll(duree)) {
    const signature = anneeAvant(t, m.index, annee, 260),
      autour = t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40);
    if (!signature || /\bloan\b|option|reject|turned down|declin/i.test(autour)) continue;
    const an = signature + (NOMBRES[m[1].toLowerCase()] ?? +m[1]);
    if (an <= annee || an > annee + 9 || (r && r.signature >= signature)) continue;
    r = { annee: an, extrait: autour, index: m.index, signature, duree: true };
  }
  return r;
}
/** Même lecture dans un article français : « jusqu'en 2029 », « contrat de cinq ans ». */
export function lireContratFrancais(texte, annee) {
  const t = corpsArticle(texte);
  let r = null;
  for (const m of t.matchAll(
    /(?:contrat|engage\w*|signe\w*|prolong\w*|lie\w*|bail|paraph\w*)[^.\n]{0,110}?jusqu(?:'|’)(?:en|au|à)\s+(?:l(?:'|’)(?:été|issue de la saison)\s+|la fin de la saison\s+|(?:30 )?(?:juin|mai|juillet|décembre)\s+)?(20[2-3]\d)(?:[–-](\d{2,4}))?/gi,
  )) {
    if (/\bprêt/i.test(m[0])) continue;
    const an = m[2] ? (m[2].length === 2 ? 2000 + +m[2] : +m[2]) : +m[1];
    if (an <= annee || an > annee + 9) continue;
    r = { annee: an, extrait: m[0].slice(0, 160), index: m.index, signature: anneeAvant(t, m.index, annee) };
  }
  for (const m of t.matchAll(
    /(?:contrat|engage\w*|signe\w*|prolong\w*|paraph\w*)[^.\n]{0,50}?\b(?:de|pour) (un|deux|trois|quatre|cinq|six|sept|huit|\d) (?:ans?|saisons?|années?)\b/gi,
  )) {
    const signature = anneeAvant(t, m.index, annee, 260);
    if (!signature || /\bprêt|option/i.test(t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 30))) continue;
    const an = signature + (NOMBRES[m[1].toLowerCase()] ?? +m[1]);
    if (an <= annee || an > annee + 9 || (r && r.signature >= signature)) continue;
    r = { annee: an, extrait: m[0], index: m.index, signature, duree: true };
  }
  return r;
}
const corpsArticle = (texte) =>
  enTexte(
    nettoyer(texte ?? '').split(
      /^==\s*(?:Career statistics|Honours|Personal life|References|Statistiques|Palmarès|Vie privée|Notes et références)/im,
    )[0],
  );
const NOMBRES = Object.fromEntries(
  ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'].flatMap((n, i) => [
    [n, i + 1],
    [['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'][i], i + 1],
  ]),
);
/** Dernière année (jusqu'à l'année courante) écrite avant une position du texte lisible, ou dans la suite de la phrase. */
function anneeAvant(t, index, annee, portee = 700) {
  const suite = t.slice(index, index + 60).split(/[.\n]/)[0],
    l = [...(t.slice(Math.max(0, index - portee), index) + suite).matchAll(/\b(20[0-3]\d)\b/g)]
      .map((m) => +m[1])
      .filter((a) => a <= annee);
  return l.at(-1) ?? null;
}

/* ---------- Statistiques par saison ---------- */
const GROUPES = [
  ['championnat', /^(?:league|division|regular season)/i],
  [
    'coupe nationale',
    /^(?:national cup|cup|fa cup|copa del rey|coppa italia|dfb|coupe de france|domestic cup|state league|taça|knvb|scottish cup|national cups)/i,
  ],
  ['coupe de la ligue', /^(?:league cup|efl cup|coupe de la ligue|taça da liga)/i],
  ['europe', /^(?:europe|continental|uefa|champions league|international)/i],
  ['autre', /^other/i],
  ['total', /^total/i],
];
/** Lignes par club, saison et type de compétition : [{ club, page, saison, competition, nom, matchs, buts, passes }]. */
export function lireStatistiques(texte) {
  const s = section(nettoyer(texte ?? ''), /career statistics|club statistics|^statistics/i);
  if (!s) return [];
  const g = tableaux(s).find((x) => {
    const e = (x[0] ?? []).map((c) => enTexte(c?.t ?? '').toLowerCase());
    return e.some((c) => /^(club|team)/.test(c)) && e.some((c) => c.startsWith('season')) && x.length > 2;
  });
  if (!g) return [];
  const e1 = g[0].map((c) => enTexte(c?.t ?? '')),
    e2 = (g[1] ?? []).map((c) => enTexte(c?.t ?? '')),
    cClub = e1.findIndex((c) => /^(club|team)/i.test(c)),
    cSaison = e1.findIndex((c) => /^season/i.test(c));
  const colonnes = [];
  for (let i = 0; i < e1.length; i++) {
    const groupe = GROUPES.find(([, m]) => m.test(e1[i]))?.[0];
    if (!groupe || i === cClub || i === cSaison) continue;
    if (/^div/i.test(e2[i])) colonnes.push([i, groupe, 'nom']);
    else if (/^app/i.test(e2[i])) colonnes.push([i, groupe, 'matchs']);
    else if (/^goals?$|^gls/i.test(e2[i])) colonnes.push([i, groupe, 'buts']);
    else if (/^assists?$/i.test(e2[i])) colonnes.push([i, groupe, 'passesDecisives']);
  }
  if (!colonnes.some(([, , c]) => c === 'matchs')) return [];
  const r = [];
  for (const l of g.slice(2)) {
    const saison = lireSaisonTexte(enTexte(l[cSaison]?.t ?? '')),
      club = premiereLigne(l[cClub]?.t ?? '');
    if (!saison || !club || /total/i.test(club) || (l[cSaison].entete && /total/i.test(l[cSaison].t))) continue;
    const page = liens(l[cClub].t)[0]?.cible ?? null,
      groupes = {};
    for (const [i, groupe, champ] of colonnes) {
      const c = l[i];
      if (!c) continue;
      const v = enTexte(c.t);
      if (champ === 'nom') (groupes[groupe] ??= {}).nom = v || null;
      else if (/^\d+/.test(v))
        (groupes[groupe] ??= {})[champ] ??= entier(v.replace(/\+.*$/, '').replace(/\[.*?\]|\(.*?\)/g, ''));
    }
    for (const [competition, v] of Object.entries(groupes))
      if (competition !== 'total' && v.matchs != null)
        r.push({
          club: club.replace(/\s*\((?:loan|on loan)[^)]*\)/i, ''),
          page,
          pret: /loan/i.test(l[cClub].t),
          saison,
          competition,
          nom: v.nom ?? null,
          matchs: v.matchs,
          buts: v.buts ?? null,
          passesDecisives: v.passesDecisives ?? null,
        });
  }
  return r;
}
export function lireSaisonTexte(t) {
  let m = /^(\d{4})\s*[–—/-]\s*(\d{2,4})/.exec(t);
  if (m) {
    const a = +m[1];
    return `${a}-${a + 1}`;
  }
  m = /^(\d{4})\b/.exec(t);
  return m ? m[1] : null;
}

/* ---------- Palmarès ---------- */
/** Titres remportés : { collectif: { equipe: { competition: [saisons] } }, individuel: { prix: [saisons] } }. */
export function lirePalmares(texte) {
  const s = section(nettoyer(texte ?? ''), /^honou?rs|^achievements|^titles|^major honou?rs/i);
  const r = { collectif: {}, individuel: {} };
  if (!s) return r;
  let equipe = '';
  const lignes = s.replace(/\{\{(?:div col|div col end|col-begin|col-end|refbegin|refend)[^}]*\}\}/gi, '').split('\n');
  for (const brut of lignes) {
    const l = brut.trim(),
      gras = /^(?:;|''')\s*(.+?)(?:''')?\s*:?$/.exec(l.replace(/<[^>]+>/g, ''));
    if (gras && !l.startsWith('*')) {
      equipe = enTexte(gras[1]).replace(/:$/, '');
      continue;
    }
    if (!l.startsWith('*')) continue;
    const x = enTexte(l.replace(/^\*+/, '')),
      m = /^(.+?)(?:\s*\(\d+\))?\s*:\s*(.+)$/.exec(x);
    if (!m) continue;
    const [, nom, reste] = m,
      individuel = /individual/i.test(equipe);
    if (!individuel && /runner|finalist|third|promotion|bronze|silver|semi/i.test(nom)) continue;
    const gagnes = reste.split(/;?\s*(?:runners?[- ]up|finalists?|third place|promoted)\b/i)[0],
      saisons = [...gagnes.matchAll(/\b((?:19|20)\d{2})(?:\s*[–—/-]\s*(\d{2,4}))?/g)].map((k) =>
        k[2] ? `${k[1]}-${+k[1] + 1}` : k[1],
      );
    if (!saisons.length || nom.length > 80) continue;
    const cible = individuel ? r.individuel : (r.collectif[equipe || '?'] ??= {});
    cible[nom] = [...new Set([...(cible[nom] ?? []), ...saisons])];
  }
  return r;
}

/** Titres gagnés comme entraîneur : seulement si l'article leur consacre une sous-partie distincte. */
export function lirePalmaresEntraineur(texte) {
  const l = sections(nettoyer(texte ?? '')),
    i = l.findIndex(
      (s) =>
        /^(?:as (?:a )?)?(?:manager|head coach|coach)(?:ial|ing)?(?: honou?rs)?$/i.test(s.titre) &&
        s.parents.some((p) => /honou?rs|achievements/i.test(p)),
    );
  if (i < 0) return null;
  let corps = l[i].corps;
  for (let k = i + 1; k < l.length && l[k].niveau > l[i].niveau; k++) corps += `\n${l[k].corps}`;
  const r = lirePalmares(`== Honours ==\n${corps}`).collectif;
  return Object.keys(r).length ? r : null;
}
const POSTES_FR = [
  [/gardien/i, 'GK'],
  [/lat[ée]ral gauche|arri[èe]re gauche|d[ée]fenseur gauche/i, 'LB'],
  [/lat[ée]ral droit|arri[èe]re droit|d[ée]fenseur droit/i, 'RB'],
  [/piston gauche/i, 'LWB'],
  [/piston droit/i, 'RWB'],
  [/d[ée]fenseur central|stoppeur|lib[ée]ro/i, 'CB'],
  [/ailier gauche/i, 'LW'],
  [/ailier droit/i, 'RW'],
  [/avant-centre|buteur/i, 'ST'],
  [/second attaquant|neuf et demi|attaquant de soutien/i, 'SS'],
  [/milieu d[ée]fensif|sentinelle|r[ée]cup[ée]rateur/i, 'DM'],
  [/milieu offensif|meneur de jeu/i, 'AM'],
  [/milieu gauche/i, 'LM'],
  [/milieu droit/i, 'RM'],
  [/milieu (?:central|relayeur|axial)|relayeur/i, 'CM'],
];
/** Complément de l'article français : son encadré indique le pied fort, absent des autres langues. */
export function lireComplementFrancais(texte) {
  const b = infobox(nettoyer(texte ?? ''), /^infobox (?:footballeur|football)/);
  if (!b) return null;
  const pied = enTexte(b.pied ?? ''),
    brutTaille = b.taille ?? '',
    m = /(\d)[.,m ]+(\d{2})\b/.exec(brutTaille.split('<ref')[0]),
    taille = m ? +m[1] * 100 + +m[2] : null,
    /* le lien cible est souvent plus précis que le texte affiché */
    position = `${b.position ?? ''}`.split('<ref')[0],
    postes = POSTES_FR.map(([motif, code]) => [position.search(motif), code])
      .filter(([i]) => i >= 0)
      .sort((x, y) => x[0] - y[0])
      .map(([, code]) => code);
  return {
    pied: /ambidex|deux pieds/i.test(pied) ? 'B' : /gauch/i.test(pied) ? 'G' : /droit/i.test(pied) ? 'D' : null,
    taille: taille >= 150 && taille <= 215 ? taille : null,
    postes: [...new Set(postes)].slice(0, 4),
  };
}

/* ---------- Stade ---------- */
export function lireStade(texte) {
  const b = infobox(nettoyer(texte), /^infobox (?:stadium|venue|sports venue|football stadium|building)/);
  if (!b) return null;
  const dim = enTexte(b.dimensions ?? b.field_size ?? ''),
    brut = `${b.dimensions ?? ''} ${b.field_size ?? ''}`,
    m = /(\d{2,3}(?:\.\d+)?)\s*(?:m(?:etres)?)?\s*(?:[x×*]|by)\s*(\d{2}(?:\.\d+)?)\s*(m\b|metres|yd|yards)?/i.exec(dim),
    c = modeles(brut, (n) => /^(convert|cvt)$/.test(n))[0]?.params;
  let dims = null;
  const yards = (v) => Math.round(v * 0.9144 * 10) / 10;
  if (c && /^(?:x|by|×)$/.test(c[2] ?? ''))
    dims = /^y/.test(c[4] ?? '') ? [yards(+c[1]), yards(+c[3])] : /^m/.test(c[4] ?? '') ? [+c[1], +c[3]] : null;
  else if (m)
    dims = /^y/i.test(m[3] ?? '')
      ? [yards(+m[1]), yards(+m[2])]
      : /^m/i.test(m[3] ?? '') || /m/.test(dim)
        ? [+m[1], +m[2]]
        : null;
  if (dims && !(dims[0] >= 90 && dims[0] <= 120 && dims[1] >= 50 && dims[1] <= 90)) dims = null;
  const s = enTexte(b.surface ?? '').toLowerCase();
  return {
    capacite: entier(b.capacity ?? b.seating_capacity ?? ''),
    ouverture: lireDateModele(b.opened ?? ''),
    dimensions: dims,
    pelouse: !s
      ? null
      : /hybrid|desso|sisgrass|grassmaster|mixto/.test(s)
        ? 'hybride'
        : /artificial|synthetic|turf|astro/.test(s) && !/natural/.test(s)
          ? 'synthétique'
          : /grass|natural|turf/.test(s)
            ? 'naturelle'
            : null,
    proprietaire: premiereLigne(b.owner ?? '') || null,
    ville: premiereLigne(b.location ?? '').split(',')[0] || null,
  };
}

/* ---------- Classement, résultats et règles d'une saison ---------- */
/**
 * Lit le modèle « Sports table ». Renvoie { maj, clubs: { ABR: { page, nom } }, matchs: [[dom, ext, butsDom, butsExt]],
 * lignes: { ABR: { g, n, p, bp, bc, penalite } }, departage: texte, zones: [{ rangs, texte }] } ou null.
 */
export function lireClassement(texte) {
  const m = modeles(nettoyer(texte), (n) => /^#invoke:sports table/.test(n))[0];
  if (!m) return null;
  const p = m.params,
    r = {
      maj: lireDateAnglaise(p.update ?? ''),
      clubs: {},
      matchs: [],
      lignes: {},
      departage: enTexte(p.class_rules ?? '') || null,
      zones: [],
    },
    codes = {};
  for (const [k, v] of Object.entries(p)) {
    const n = /^name_(\S+)$/.exec(k);
    if (!n) continue;
    const lien = liens(v)[0],
      abr = n[1].toUpperCase();
    codes[n[1]] = abr;
    r.clubs[abr] = { page: lien?.cible ?? null, nom: lien?.texte ?? enTexte(v) };
  }
  for (const [k, v] of Object.entries(p)) {
    const n = /^match_([^_]+)_([^_]+)$/.exec(k),
      s = n && /(\d+)\s*[–-]\s*(\d+)/.exec(enTexte(v));
    if (s && codes[n[1]] && codes[n[2]]) r.matchs.push([codes[n[1]], codes[n[2]], +s[1], +s[2]]);
  }
  for (const [c, abr] of Object.entries(codes)) {
    const nb = (x) => entier(p[`${x}_${c}`] ?? '');
    if (nb('win') !== null) r.lignes[abr] = { g: nb('win'), n: nb('draw'), p: nb('loss'), bp: nb('gf'), bc: nb('ga') };
    const pen = Number(p[`adjust_points_${c}`]?.replace('−', '-')) || 0;
    if (pen) (r.penalites ??= {})[abr] = pen;
  }
  const zones = {};
  for (const [k, v] of Object.entries(p)) {
    const n = /^result(\d+)$/.exec(k);
    if (n && v.trim()) (zones[v.trim().toLowerCase()] ??= []).push(+n[1]);
  }
  for (const [z, rangs] of Object.entries(zones))
    r.zones.push({ rangs: rangs.sort((a, b) => a - b), texte: enTexte(p[`text_${z}`] ?? '') });
  return r;
}
/** Bilan par club calculé à partir des matchs, ou des totaux publiés si les matchs manquent. */
export function bilans(c) {
  const b = Object.fromEntries(
    Object.keys(c.clubs).map((a) => [a, { j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: c.penalites?.[a] ?? 0 }]),
  );
  if (c.matchs.length)
    for (const [d, e, x, y] of c.matchs)
      for (const [a, pour, contre] of [
        [d, x, y],
        [e, y, x],
      ]) {
        const l = b[a];
        l.j++;
        l.bp += pour;
        l.bc += contre;
        l[pour > contre ? 'g' : pour < contre ? 'p' : 'n']++;
        l.pts += pour > contre ? 3 : pour === contre ? 1 : 0;
      }
  else
    for (const [a, l] of Object.entries(c.lignes))
      Object.assign(b[a], l, { j: l.g + l.n + l.p, pts: b[a].pts + 3 * l.g + l.n });
  return Object.entries(b)
    .map(([a, l]) => ({ abr: a, ...l }))
    .sort((x, y) => y.pts - x.pts || y.bp - y.bc - (x.bp - x.bc) || y.bp - x.bp || (x.abr < y.abr ? -1 : 1));
}
const SAISONS = /\b((?:18|19|20)\d{2})(?:\s*[–—/-]\s*(\d{2,4}))?/g;
const lireSaisons = (t) => [...new Set([...t.matchAll(SAISONS)].map((k) => (k[2] ? `${k[1]}-${+k[1] + 1}` : k[1])))];
const PAS_UN_TITRE = /runners?|final|third|fourth|place|promot|relegat|bronze|silver|round|play-?off|participation/i;
const GAGNE = /^(?:winners?|champions?|titles?|gold|won|victor\w*)\b/i;

/** Titres d'un club : { compétition: [saisons] }, que l'article les présente en tableau ou en liste. */
export function lirePalmaresClub(texte) {
  const s = section(
      nettoyer(texte ?? ''),
      /^honou?rs|^achievements|^titles|^major honou?rs|^palmar/i,
      /player|award|individual|personal|women|youth|reserve|academy|other sports/i,
    ),
    r = {};
  if (!s) return r;
  const ajouter = (nom, saisons) => {
    const n = nom
      .replace(/\s*\(\d+\).*$/, '')
      .replace(/[:*†‡]+$/, '')
      .trim();
    if (!n || n.length > 80 || !saisons.length || GAGNE.test(n) || PAS_UN_TITRE.test(n) || /^\d+$/.test(n)) return;
    r[n] = [...new Set([...(r[n] ?? []), ...saisons])];
  };
  for (const g of tableaux(s)) {
    const c = entete(g, /^(?:competitions?|honou?rs?|titles?|trophy|tournament)$/i),
      a = entete(g, /^(?:seasons?|winning years|years?|years won|winners?|winning seasons)/i);
    if (c < 0 || a < 0 || a === c) continue;
    for (const l of g.slice(1)) {
      if (l[c]?.suite) continue;
      ajouter(premiereLigne(l[c]?.t ?? ''), lireSaisons(enTexte((l[a]?.t ?? '').split(/runners?[- ]up/i)[0])));
    }
  }
  if (Object.keys(r).length) return r;
  let competition = '',
    gagne = true;
  for (const brut of s.split('\n')) {
    const l = brut.trim();
    if (/^(?:=|\{|\||!)/.test(l)) {
      competition = '';
      continue;
    }
    if (!/^[*:#]|^\d{4}/.test(l)) {
      /* compétition écrite en gras, sans puce */
      if (/^(?:;|'{2,3})/.test(l)) {
        competition = enTexte(l.replace(/^;/, '')).split(':')[0];
        gagne = true;
      }
      continue;
    }
    const x = enTexte(l.replace(/^[*:#]+\s*/, '')).trim();
    if (/^\*(?![*:])/.test(l)) {
      const m = /^(.*?)(?:\s*\(\d+[^)]*\))?\s*(?:[:–—]\s+|:$|$)(.*)$/s.exec(x),
        nom = m?.[1] ?? x;
      if (GAGNE.test(nom) || PAS_UN_TITRE.test(nom)) {
        gagne = GAGNE.test(nom);
        if (gagne && competition) ajouter(competition, lireSaisons(m?.[2] ?? ''));
        continue;
      }
      /* « Coupe Winners (3) : … » sur une seule ligne */
      const t = /^(.*?)\s*[,–—-]?\s*(winners?|champions?)\s*(?:\(\d+\))?\s*:?(.*)$/i.exec(x);
      competition = nom.replace(/\b(?:19|20)\d{2}.*$/, '').trim() || nom;
      gagne = true;
      if (t && t[1] && lireSaisons(t[3]).length && !lireSaisons(t[1]).length) competition = t[1];
      ajouter(competition, lireSaisons((m?.[2] || '').split(/runners?[- ]up|finalists?/i)[0]));
      continue;
    }
    if (!competition) continue;
    const debut = x.slice(0, 40).split(/[:\d]/)[0];
    if (GAGNE.test(debut)) gagne = true;
    else if (PAS_UN_TITRE.test(debut)) gagne = false;
    if (gagne) ajouter(competition, lireSaisons(x.split(/runners?[- ]up|finalists?/i)[0]));
  }
  return r;
}

/** Phases finales internationales disputées, d'après les palettes d'effectifs en bas d'article. */
export function lireCompetitionsInternationales(texte) {
  const r = new Set();
  for (const m of (texte ?? '').matchAll(/\{\{\s*[^{}|]+? squads? ([^{}|]*\d{4}[^{}|]*?)\s*\}\}/gi)) {
    const nom = m[1].replace(/_/g, ' ').trim();
    if (
      /world cup|euro\b|copa am[eé]rica|africa(?:n)? (?:cup|nations)|asian cup|gold cup|olympics|confederations|championship|nations league/i.test(
        nom,
      ) &&
      !/club/i.test(nom)
    )
      r.add(nom);
  }
  return [...r];
}
/** Indemnité citée pour une arrivée : phrase contenant le club, l'année et un montant. Montant en centimes. */
export function lireIndemnite(texte, club, annee) {
  const t = enTexte(nettoyer(texte ?? '').split(/^==\s*(?:Career statistics|Honours|References)/m)[0]);
  const DEVISES = { '€': 'EUR', '£': 'GBP', $: 'USD' };
  for (const paragraphe of t.split('\n')) {
    if (!paragraphe.includes(String(annee)) || !paragraphe.includes(club)) continue;
    for (const phrase of paragraphe.split(/(?<=[a-z)\]])\.\s+(?=[A-Z])/)) {
      if (!phrase.includes(club) || !/\b(?:sign|join|mov|transfer|complet|acquir|bought|purchas)/i.test(phrase))
        continue;
      if (/\bfree transfer\b/i.test(phrase) && !/\bloan\b/i.test(phrase))
        return { type: 'libre', montant: null, devise: null };
      const m =
        /(?:fee|for|worth|deal|cost)[^.€£$]{0,45}([€£$])\s?(\d{1,3}(?:[.,]\d{1,3})?)\s*(?:-?\s?(million|m\b|,000\b|k\b))/i.exec(
          phrase,
        );
      if (
        m &&
        !/release clause|buy-?out|per (?:week|year)|a (?:week|year)|salary|wage/i.test(
          phrase.slice(Math.max(0, m.index - 60), m.index + m[0].length + 25),
        )
      ) {
        const n = Number(m[2].replace(',', '.')) * (/^m/i.test(m[3]) ? 1e6 : 1e3);
        return { type: 'transfert', montant: Math.round(n * 100), devise: DEVISES[m[1]] };
      }
    }
  }
  return null;
}
