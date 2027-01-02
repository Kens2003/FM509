/**
 * Construit `src/donnees/selections/selections.json` : 211 associations, classement, sélectionneurs, joueurs appelés et archive
 * du Mondial 2026. Source : Wikipédia en anglais (CC BY-SA 4.0), page et date gardées pour chaque nation. Un joueur déjà
 * connu de la base n'est jamais recréé : on écrit son identifiant. Relancer l'outil garde les identifiants attribués.
 * Usage : node outils/selections/importer.js <dossier du cache>
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { ASSOCIATIONS } from '../../src/donnees/configuration/associations.js';

const cache = process.argv[2] ?? '.cache-donnees/selections',
  BASE = new URL('../../src/donnees/base/', import.meta.url),
  SORTIE = new URL('../selections/selections.json', BASE);
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
/** Une page de Wikipédia, gardée sur disque ; une requête à la fois, avec un délai. */
async function page(titre, revision = null) {
  const f = `${cache}/${(revision ? `${titre}@${revision}` : titre).replaceAll(' ', '_').replaceAll('/', '_')}.txt`;
  if (existsSync(f)) return readFile(f, 'utf8');
  const u = `https://en.wikipedia.org/w/index.php?action=raw&title=${encodeURIComponent(titre)}${revision ? `&oldid=${revision}` : ''}`;
  for (let k = 0; k < 5; k++) {
    await attendre(1000 * (1 + k * 15));
    const r = await fetch(u, { headers: { 'user-agent': 'FM509-base/1.0 (mise à jour ponctuelle)' } });
    if (r.status === 429 || r.status >= 500) continue;
    const t = r.ok ? await r.text() : '404';
    await writeFile(f, t);
    return t;
  }
  throw new Error(`Page refusée : ${titre}`);
}
const normal = (t) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[øðłß]/g, (c) => ({ ø: 'o', ð: 'd', ł: 'l', ß: 'ss' })[c])
    .replace(/[^a-z ]/g, ' ')
    .trim();
/** Texte visible d'un lien ou d'une valeur. */
const lisible = (t) =>
  t
    .replace(/\{\{\s*sortname\|([^|}]*)\|([^|}]*)[^}]*\}\}/gi, '$1 $2')
    .replace(/<ref[^>]*\/>|<ref[^>]*>.*?<\/ref>|<!--.*?-->|<br\s*\/?>.*$/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}|'''?|\(.*?\)|<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
/** Modèles « nat fs » : numéro, poste, nom, naissance, capes, buts, club. */
function joueursDe(texte) {
  const l = [];
  for (const ligne of texte.split('\n')) {
    const m = /\{\{\s*nat fs (g |r )?player\s*\|(.*)$/i.exec(ligne);
    if (!m) continue;
    const champ = (k) =>
      new RegExp(`\\|\\s*${k}\\s*=((?:\\[\\[[^\\]]*\\]\\]|\\{\\{(?:[^{}]|\\{\\{[^{}]*\\}\\})*\\}\\}|[^|{}\\[])*)`, 'i')
        .exec(`|${m[2]}`)?.[1]
        ?.trim() ?? '';
    const nombres = [...champ('age').matchAll(/\|\s*(\d{1,4})\s*(?=\||\}|$)/g)].map((x) => +x[1]),
      /* « birth date and age2 » commence par la date du tournoi */
      [a, mo, j] = nombres.length >= 6 ? nombres.slice(3) : nombres,
      nom = lisible(champ('name')),
      poste = champ('pos').slice(0, 2).toUpperCase();
    if (!nom || !['GK', 'DF', 'MF', 'FW'].includes(poste)) continue;
    l.push({
      ...{ nom, poste, no: +champ('no') || null },
      ne: a > 1970 && a < 2015 && mo && j ? `${a}-${String(mo).padStart(2, '0')}-${String(j).padStart(2, '0')}` : null,
      ...{ caps: parseInt(champ('caps')) || 0, buts: parseInt(champ('goals')) || 0 },
      ...{ club: lisible(champ('club')).slice(0, 40) || null, pays: champ('clubnat').slice(0, 3) || null },
      recent: /^r/i.test(m[1] ?? ''),
    });
  }
  return l;
}

/* ---------- La base : retrouver un joueur par sa date de naissance et son nom ---------- */
async function connus() {
  const par = new Map();
  for (const f of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']
    .map((n) => `L000${n}`)
    .concat('hors-perimetre'))
    for (const j of JSON.parse(await readFile(new URL(`joueurs/${f}.json`, BASE), 'utf8'))) {
      const d = j.identite.dateNaissance;
      if (d) par.set(d, [...(par.get(d) ?? []), { id: j.id, dedans: f !== 'hors-perimetre', i: j.identite }]);
    }
  return par;
}
const ecartes = [];
function trouver(par, x, code) {
  const mots = new Set(
    normal(x.nom)
      .split(' ')
      .filter((m) => m.length > 2),
  );
  const notes = (par.get(x.ne) ?? []).map((y) => {
      const n = new Set(normal(`${y.i.nomUsuel} ${y.i.nomComplet ?? ''}`).split(' ')),
        communs = [...mots].filter((m) => n.has(m)).length,
        /* même jour de naissance et même nom de famille ne suffisent pas entre deux pays : il faut aussi le prénom */
        pays = y.i.nationalites ?? [];
      if (communs !== 1 || mots.size === 1 || pays.includes(code)) return [communs, y];
      ecartes.push(`${code} ${x.nom} / ${y.i.nomUsuel}`);
      return [0, y];
    }),
    max = Math.max(0, ...notes.map(([n]) => n));
  /* deux frères jumeaux : celui dont le prénom correspond aussi ; à égalité, rien n'est fusionné */
  return max ? notes.filter(([n]) => n === max).map(([, y]) => y) : [];
}

const pages = {
  USA: "United States men's national soccer team",
  CAN: "Canada men's national soccer team",
  AUS: "Australia men's national soccer team",
};
await mkdir(cache, { recursive: true });
const ancien = existsSync(SORTIE) ? JSON.parse(await readFile(SORTIE, 'utf8')) : null,
  numeros = new Map((ancien?.joueurs ?? []).map((j) => [`${j[0].slice(0, 4)}|${normal(j[1])}|${j[2]}`, j[0]])),
  module = await page('Module:SportsRankings/data/FIFA World Rankings', process.env.REVISION_CLASSEMENT ?? null),
  codes = new Map([...module.matchAll(/\{\s*"([A-Z]{3})",\s*"([^"]+)"\s*\}/g)].map((m) => [m[2], m[1]])),
  rangs = new Map(
    [...module.matchAll(/\{\s*"([^"]+)",\s*(\d+),\s*-?\d+,\s*([\d.]+)/g)].map((m) => [codes.get(m[1]), [+m[2], +m[3]]]),
  ),
  maj = /data\.updated\s*=\s*\{\s*day\s*=\s*(\d+),\s*month\s*=\s*'(\w+)',\s*year\s*=\s*(\d+)/.exec(module),
  noms = new Map([...module.matchAll(/\{\s*"([^"]+)",\s*\d+,\s*-?\d+,\s*[\d.]+/g)].map((m) => [codes.get(m[1]), m[1]])),
  /* listes finales du Mondial : une section par pays */
  listes = new Map(),
  /* au départ de la carrière, le sélectionneur est celui du Mondial, pas son successeur de l'automne */
  entraineurs = new Map();
{
  const t = await page('2026 FIFA World Cup squads');
  for (const s of t.split(/\n===\s*/).slice(1)) {
    const nom = s.split('===')[0].trim(),
      l = joueursDe(s);
    const code = codes.get(nom);
    if (l.length && code) listes.set(code, l);
    if (code) entraineurs.set(code, lisible(/\nCoach: (.*)/.exec(s)?.[1] ?? ''));
  }
}
const par = await connus(),
  nations = {},
  joueurs = [],
  ambigus = [];
for (const [index, a] of ASSOCIATIONS.entries()) {
  const titre = pages[a.code] ?? `${noms.get(a.code)} national football team`;
  let t = await page(titre);
  const r = /^#redirect\s*\[\[([^\]|#]+)/i.exec(t);
  if (r) t = await page(r[1]);
  if (!/nat fs/i.test(t)) {
    const t2 = await page(`${noms.get(a.code)} men's national football team`);
    if (t2.length > t.length) t = t2;
  }
  const mondial = listes.get(a.code) ?? [],
    actuels = joueursDe(t),
    vus = new Map();
  for (const [x, m] of [...mondial.map((y) => [y, true]), ...actuels.map((y) => [y, false])]) {
    const k = `${x.ne}|${normal(x.nom).split(' ').at(-1)}`;
    if (vus.has(k)) continue;
    vus.set(k, { ...x, mondial: m });
  }
  const liste = [...vus.values()],
    appeles = [],
    pris = new Set();
  let k = 0;
  const libre = (cle) => {
    if (numeros.has(cle)) return numeros.get(cle);
    const occupes = new Set([...numeros.values(), ...joueurs.map((j) => j[0])]);
    for (;;) {
      const id = `P7${String(index + 1).padStart(3, '0')}${String(k++).padStart(2, '0')}00`;
      if (!occupes.has(id)) return id;
    }
  };
  for (const x of liste) {
    const l = trouver(par, x, a.code);
    if (l.length > 1) ambigus.push(`${a.code} ${x.nom} : ${l.map((y) => y.id).join(', ')}`);
    const connu = l.length === 1 ? l[0] : null;
    let id = connu?.id;
    /* hors des dix championnats, un joueur connu garde son identifiant, et sa fiche légère suit */
    if (!connu?.dedans) {
      if (!id && appeles.length - pris.size >= 90) continue;
      id ??= libre(`P7${String(index + 1).padStart(3, '0')}`.slice(0, 4) + `|${normal(x.nom)}|${x.ne}`);
      if (!joueurs.some((j) => j[0] === id)) joueurs.push([id, x.nom, x.ne, a.code, x.poste, x.club, x.pays]);
    }
    if (pris.has(id)) continue;
    pris.add(id);
    appeles.push([id, x.caps, x.buts, x.mondial ? 1 : 0]);
  }
  const actuel = lisible(/\|\s*Coach\s*=\s*(.*)/i.exec(t)?.[1] ?? ''),
    coach = entraineurs.get(a.code) || (/vacant|tbd|tba/i.test(actuel) ? '' : actuel),
    etat =
      /(?:caps and goals|statistics)[^.\n]*?as of[^\d\n]*(\d{1,2} \w+ \d{4}|\w+ \d{1,2},? \d{4})/i.exec(t)?.[1] ?? null;
  nations[a.code] = {
    ...{ rang: rangs.get(a.code)?.[0] ?? null, points: rangs.get(a.code)?.[1] ?? null },
    ...{ coach: coach || null, source: titre.replaceAll(' ', '_'), listeDu: etat, mondial2026: mondial.length },
    appeles,
  };
}

/* ---------- Mondial 2026 : résultats officiels ---------- */
const MOIS = { June: '06', July: '07' },
  drapeau = /\|(?:fb|fb-rt)\|([A-Z]{3})/g,
  matchs = [];
for (const g of 'ABCDEFGHIJKL') {
  const t = await page(`2026 FIFA World Cup Group ${g}`);
  for (const m of t.matchAll(
    /\|\s*date\s*=\s*\{\{Start date\|(\d+)\|(\d+)\|(\d+)[\s\S]*?\|\s*team1\s*=\s*(.*)\n\|\s*score\s*=\s*(.*)\n\|\s*team2\s*=\s*(.*)/g,
  )) {
    const [x, y] = /(\d+)\s*–\s*(\d+)/.exec(m[5]).slice(1).map(Number);
    matchs.push([
      `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
      `Groupe ${g}`,
      ...[...`${m[4]}${m[6]}`.matchAll(drapeau)].map((z) => z[1]),
      ...[x, y, null],
    ]);
  }
}
const TOURS = { 32: 'Seizièmes de finale', 16: 'Huitièmes de finale', 8: 'Quarts de finale', 4: 'Demi-finales' };
{
  const t = (await page('2026 FIFA World Cup knockout stage')).split('{{#invoke:RoundN')[1].split('\n}}')[0];
  let tour = '';
  for (const l of t.split('\n')) {
    const c = /<!--\s*(Round of (\d+)|Quarterfinals|Semifinals|Final|Bronze final)\s*-->/.exec(l);
    if (c)
      tour = c[2]
        ? TOURS[c[2]]
        : { Quarterfinals: TOURS[8], Semifinals: TOURS[4], Final: 'Finale', 'Bronze final': 'Troisième place' }[c[1]];
    const d = /(June|July) (\d+)/.exec(l),
      e = [...l.matchAll(drapeau)].map((z) => z[1]);
    if (!d || e.length !== 2 || !tour) continue;
    const s = [...l.matchAll(/\|(\d+)(?: \((\d+)\))?(?=\||$)/g)];
    matchs.push([
      ...[`2026-${MOIS[d[1]]}-${d[2].padStart(2, '0')}`, tour, ...e, +s[0][1], +s[1][1]],
      s[0][2] ? [+s[0][2], +s[1][2]] : /\{\{aet\}\}/.test(l) ? 'ap' : null,
    ]);
  }
}
matchs.sort((a, b) => a[0].localeCompare(b[0]));
if (matchs.length !== 104) throw new Error(`Mondial 2026 : ${matchs.length} matchs lus au lieu de 104.`);
const cite = async (nom, ne) => trouver(par, { nom, ne })[0]?.id ?? nom;
const sortie = {
  source: 'Wikipédia en anglais, CC BY-SA 4.0',
  releve: new Date().toISOString().slice(0, 10),
  classementDu: maj ? `${maj[1]} ${maj[2]} ${maj[3]}` : null,
  nations,
  joueurs: joueurs.sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  mondial2026: {
    hotes: ['CAN', 'MEX', 'USA'],
    matchs,
    prix: {
      joueur: await cite('Rodri', '1996-06-22'),
      buteur: [await cite('Kylian Mbappé', '1998-12-20'), 10, 4],
      gardien: await cite('Unai Simón', '1997-06-11'),
      jeune: await cite('Pau Cubarsí', '2007-01-22'),
    },
  },
};
const lignes = (l) => l.map((x) => JSON.stringify(x)).join(',\n'),
  { nations: N, joueurs: J, ...tete } = sortie;
await writeFile(
  SORTIE,
  `${JSON.stringify(tete).slice(0, -1)},"nations":{\n${Object.entries(N)
    .map(([c, x]) => `"${c}":${JSON.stringify(x)}`)
    .join(',\n')}\n},"joueurs":[\n${lignes(J)}\n]}\n`,
);
const n = Object.values(nations),
  dedans = new Set(joueurs.map((j) => j[0]));
console.log(`homonymes écartés : ${ecartes.join(' ; ')}`);
console.log(
  `${n.length} nations, ${joueurs.length} joueurs hors des championnats, ${n.flatMap((x) => x.appeles).filter((x) => !dedans.has(x[0])).length} déjà dans la base`,
  `\nclassement : ${sortie.classementDu} ; sans sélectionneur : ${Object.entries(nations)
    .filter(([, x]) => !x.coach)
    .map(([c]) => c)}`,
  `\nmoins de 18 joueurs : ${Object.entries(nations)
    .filter(([, x]) => x.appeles.length < 18)
    .map(([c, x]) => `${c} ${x.appeles.length}`)}`,
  `\nambigus : ${ambigus.length} ${ambigus.slice(0, 5)}`,
  `\nmondialistes : ${n.filter((x) => x.mondial2026).length} pays, ${n.reduce((s, x) => s + x.mondial2026, 0)} joueurs`,
);
