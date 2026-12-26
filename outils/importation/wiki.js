/** Wikipédia (textes, CC BY-SA 4.0) et Wikidata (CC0), par leurs fonctions publiques d'export et de requête, avec cache par page. */
import { Client, DOSSIER_CACHE, ecrireFichier, empreinteCle, journal, lireJson, parLots } from './reseau.js';

const clients = new Map();
export const clientDe = (site) => {
  if (!clients.has(site)) clients.set(site, new Client(site, { quota: Number(process.env.DONNEES_QUOTA) || Infinity }));
  return clients.get(site);
};
const cheminPage = (langue, titre) => `${DOSSIER_CACHE}/wikipedia/${langue}/${empreinteCle(titre)}.json`;
/** Remet un titre en forme canonique : pas d'ancre, espaces, première lettre en capitale. */
export function titrePropre(t) {
  const s = t.split('#')[0].replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Pages demandées : Map titre demandé → { titre, texte, date, qid } ou null si la page n'existe pas.
 * apres : date ISO ; une page mise en cache avant est relue (mise à jour des effectifs).
 */
export async function lirePages(langue, titres, { apres = '', suivi } = {}) {
  const r = new Map(),
    manquants = [];
  for (const t of new Set(titres.map(titrePropre).filter(Boolean))) {
    const c = await lireJson(cheminPage(langue, t));
    if (c && c.collecte >= apres) r.set(t, c.absent ? null : c);
    else manquants.push(t);
  }
  const site = `${langue}.wikipedia.org`;
  for (const [i, lot] of parLots(manquants, 200).entries()) {
    const pages = await exporter(site, lot),
      qids = await lireQids(
        site,
        [...pages.values()].map((p) => p.titre),
      ),
      collecte = new Date().toISOString();
    for (const t of lot) {
      const p = pages.get(t),
        c = p ? { ...p, qid: qids.get(p.titre), collecte } : { titre: t, absent: true, collecte };
      await ecrireFichier(cheminPage(langue, t), JSON.stringify(c));
      r.set(t, c.absent ? null : c);
    }
    suivi?.(`${site} : ${Math.min(manquants.length, (i + 1) * 200)}/${manquants.length} pages`);
  }
  if (manquants.length) await journal({ site, pages: manquants.length, deja: r.size - manquants.length });
  return r;
}
/**
 * Export groupé de Wikipédia (Special:Export) : 200 textes par requête, quatre fois moins de requêtes que l'interface
 * habituelle. Il ne suit pas les redirections : une seconde requête lit leurs cibles.
 * Renvoie Map titre demandé → { titre, texte, date, revision } ; une page inexistante est absente.
 */
async function exporter(site, titres) {
  const lues = new Map(),
    vers = new Map();
  let aLire = titres;
  for (let tour = 0; tour < 4 && aLire.length; tour++) {
    const pages = await demanderExport(site, aLire),
      suite = new Set();
    for (const p of pages)
      if (p.redirection) {
        const cible = titrePropre(p.redirection);
        vers.set(p.titre, cible);
        if (!lues.has(cible)) suite.add(cible);
      } else lues.set(p.titre, p);
    aLire = [...suite].filter((t) => !lues.has(t) && !vers.has(t));
  }
  const r = new Map();
  for (const t of titres) {
    let v = t.normalize('NFC');
    for (let k = 0; k < 4 && vers.has(v); k++) v = vers.get(v);
    if (lues.has(v)) r.set(t, lues.get(v));
  }
  return r;
}
const demanderExport = async (site, titres) =>
  lireExport(
    await clientDe(site).texte(`https://${site}/wiki/Special:Export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ pages: titres.join('\n'), curonly: '1', wpDownload: '0' }).toString(),
    }),
  );
const ENTITES = { lt: '<', gt: '>', quot: '"', amp: '&', '#039': "'" };
const decoder = (t) => t.replace(/&(lt|gt|quot|amp|#039);/g, (_, e) => ENTITES[e]);
/** Pages d'un fichier d'export de MediaWiki. */
export function lireExport(xml) {
  if (!xml.includes('<mediawiki')) throw new Error('Export de Wikipédia illisible');
  return xml
    .split('<page>')
    .slice(1)
    .map((p) => {
      const lire = (motif) => motif.exec(p)?.[1];
      return {
        titre: decoder(lire(/<title>([^<]*)<\/title>/)),
        texte: decoder(lire(/<text[^>]*>([^<]*)<\/text>/) ?? ''),
        date: lire(/<timestamp>([^<]*)</),
        revision: Number(lire(/<revision>\s*<id>(\d+)</)),
        ...(p.includes('<redirect ') ? { redirection: decoder(lire(/<redirect title="([^"]*)"/)) } : {}),
      };
    });
}
/** Identifiants Wikidata d'articles : Map titre → qid. */
async function lireQids(site, titres) {
  const r = new Map();
  for (const lot of parLots([...new Set(titres)], 200)) {
    const valeurs = lot.map((t) => `${JSON.stringify(t)}@${site.split('.')[0]}`).join(' ');
    for (const x of await sparql(
      `SELECT ?t ?i WHERE { VALUES ?t { ${valeurs} } ?a schema:name ?t ; schema:isPartOf <https://${site}/> ; schema:about ?i }`,
      { memoire: false },
    ))
      r.set(x.t, finUri(x.i));
  }
  return r;
}

/** Propriétés de Wikidata conservées. Le reste n'est jamais stocké. */
export const PROPRIETES = {
  P569: 'naissance',
  P19: 'lieuNaissance',
  P27: 'nationalites',
  P2048: 'taille',
  P2067: 'poids',
  P8006: 'pied',
  P1477: 'nomNaissance',
  P1412: 'langues',
  P2446: 'transfermarkt',
  P5750: 'fbref',
  P2574: 'nft',
  P2276: 'uefa',
  P2369: 'soccerway',
  P571: 'fondation',
  P1083: 'capacite',
  P1619: 'ouverture',
  P625: 'coordonnees',
  P856: 'site',
  P7223: 'transfermarktClub',
  P298: 'iso3',
};
const DATES = ['P569', 'P571', 'P1619'];
const MESURES = ['P2048', 'P2067', 'P1083'];
/** Plusieurs nationalités possibles à la fois : tous les rangs comptent, sauf une déclaration terminée. */
const ACTUELLES = ['P27'];
/**
 * Lit un lot d'entités dans l'interface de requêtes : elle ne rend que les propriétés utiles et accepte de gros lots,
 * soit dix fois moins d'appels que l'interface habituelle. Une entité vaut
 * { qid, noms: { fr, en }, liens: nombre d'éditions de Wikipédia, pages: { en, fr… }, propriété: [{ v }] }.
 */
const LANGUES = ['fr', 'en', 'mul'];
const finUri = (u) => u.split('/').pop();
async function interroger(lot, leger) {
  const sujets = `VALUES ?e { ${lot.map((q) => `wd:${q}`).join(' ')} }`,
    r = new Map(lot.map((q) => [q, { qid: q, noms: {}, liens: 0, pages: {} }]));
  const demander = (q) => sparql(q, { memoire: false });
  const noms = await demander(
    `SELECT ?e ?n (LANG(?n) AS ?l) WHERE { ${sujets} ?e rdfs:label ?n . FILTER(LANG(?n) IN ("fr","en","mul")) }`,
  );
  for (const x of noms) if (LANGUES.includes(x.l)) r.get(finUri(x.e)).noms[x.l] = x.n;
  const ranger = (x, v) => {
    if (v !== null) (r.get(finUri(x.e))[PROPRIETES[x.p.replace(/^.*[/-]/, '')]] ??= []).push({ v });
  };
  const simples = leger
    ? ['P298']
    : Object.keys(PROPRIETES).filter((p) => ![...DATES, ...MESURES, ...ACTUELLES].includes(p));
  /* « wdt: » ne rend que les déclarations de meilleur rang */
  for (const x of await demander(
    `SELECT DISTINCT ?e ?p ?v WHERE { ${sujets} VALUES ?p { ${simples.map((p) => `wdt:${p}`).join(' ')} } ?e ?p ?v }`,
  ))
    ranger(x, valeurRequete(x.v));
  if (!leger) {
    /* dates avec leur précision, mesures avec leur unité */
    const detail = (props, champs) =>
      demander(
        `SELECT DISTINCT ?e ?p ?a ?b WHERE { ${sujets} VALUES (?q ?r ?p) { ${props
          .map((p) => `(p:${p} psv:${p} "${p}")`)
          .join(' ')} } ?e ?q ?s . ?s ?r ?n . ?s a wikibase:BestRank . ${champs} }`,
      );
    for (const x of await detail(DATES, '?n wikibase:timeValue ?a ; wikibase:timePrecision ?b .'))
      ranger(x, { t: `+${x.a}`, p: +x.b });
    for (const x of await detail(MESURES, '?n wikibase:quantityAmount ?a ; wikibase:quantityUnit ?b .'))
      ranger(x, { n: Number(x.a), u: finUri(x.b) });
    for (const x of await demander(
      `SELECT DISTINCT ?e ?p ?v WHERE { ${sujets} VALUES (?q ?r ?p) { ${ACTUELLES.map((p) => `(p:${p} ps:${p} "${p}")`).join(' ')} }
        ?e ?q ?s . ?s ?r ?v ; wikibase:rank ?rang . FILTER(?rang != wikibase:DeprecatedRank)
        FILTER NOT EXISTS { ?s pq:P582 ?fin } }`,
    ))
      ranger(x, valeurRequete(x.v));
    const liens = await demander(
      `SELECT ?e ?site ?titre WHERE { ${sujets} ?a schema:about ?e ; schema:isPartOf ?site ; schema:name ?titre . FILTER(CONTAINS(STR(?site), ".wikipedia.org")) }`,
    );
    for (const x of liens) {
      const e = r.get(finUri(x.e)),
        l = /^https:\/\/(\w+)\.wikipedia/.exec(x.site)?.[1];
      e.liens++;
      if (['en', 'fr', 'de', 'es', 'it'].includes(l)) e.pages[l] = x.titre;
    }
  }
  /* ordre fixe : la requête ne garantit pas le sien */
  const cle = (o) => JSON.stringify(o.v);
  for (const e of r.values())
    for (const l of Object.values(e)) if (Array.isArray(l)) l.sort((x, y) => (cle(x) < cle(y) ? -1 : 1));
  return r;
}
function valeurRequete(v) {
  if (/^https?:\/\/www\.wikidata\.org\/entity\//.test(v)) return finUri(v);
  if (/^https?:\/\/www\.wikidata\.org\/\.well-known|^_:|^t\d+$/.test(v)) return null; // valeur « inconnue »
  const point = /^Point\((-?[\d.]+) (-?[\d.]+)\)$/.exec(v);
  return point ? [+point[2], +point[1]] : v;
}

/** Entités Wikidata réduites aux propriétés utiles : Map qid → entité ou null. leger : noms et code du pays seulement. */
export async function lireEntites(qids, { apres = '', suivi, leger = false } = {}) {
  const r = new Map(),
    manquants = [],
    dossier = `${DOSSIER_CACHE}/wikidata/${leger ? 'noms' : 'entites'}`;
  for (const q of new Set(qids.filter((x) => /^Q\d+$/.test(x ?? '')))) {
    const c = await lireJson(`${dossier}/${q}.json`);
    if (c && c.collecte >= apres) r.set(q, c.absent ? null : c);
    else manquants.push(q);
  }
  const taille = leger ? 400 : 250;
  for (const [i, lot] of parLots(manquants, taille).entries()) {
    const entites = await interroger(lot, leger),
      collecte = new Date().toISOString();
    for (const q of lot) {
      const e = entites.get(q),
        c =
          Object.keys(e).length > 4 || Object.keys(e.noms).length
            ? { ...e, collecte }
            : { qid: q, absent: true, collecte };
      await ecrireFichier(`${dossier}/${q}.json`, JSON.stringify(c));
      r.set(q, c.absent ? null : c);
    }
    suivi?.(`wikidata : ${Math.min(manquants.length, (i + 1) * taille)}/${manquants.length} entités`);
  }
  return r;
}

/** Requête SPARQL sur Wikidata, avec cache par empreinte de requête. */
export async function sparql(requete, { apres = '', memoire = true } = {}) {
  const chemin = `${DOSSIER_CACHE}/sparql/${empreinteCle(requete)}.json`,
    c = memoire && (await lireJson(chemin));
  if (c && c.collecte >= apres) return c.lignes;
  const j = await clientDe('query.wikidata.org').json('https://query.wikidata.org/sparql', {
    method: 'POST',
    headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ query: requete }).toString(),
  });
  const lignes = j.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
  if (memoire) await ecrireFichier(chemin, JSON.stringify({ collecte: new Date().toISOString(), lignes }));
  return lignes;
}
/**
 * Clubs cités dans les parcours : titre Wikipédia → { qid, iso } (pays). Une entrée par titre, gardée en cache,
 * y compris quand rien n'est trouvé.
 */
export async function lireClubsCites(titres, { suivi } = {}) {
  const chemin = `${DOSSIER_CACHE}/clubs-cites.json`,
    cache = (await lireJson(chemin)) ?? {},
    manquants = [...new Set(titres)].filter((t) => !(t in cache)),
    lots = parLots(manquants, 200);
  for (const [i, lot] of lots.entries()) {
    const valeurs = lot.map((t) => JSON.stringify(t) + '@en').join(' ');
    const l = await sparql(
      `SELECT ?t ?i ?iso WHERE { VALUES ?t { ${valeurs} } ?a schema:name ?t ; schema:isPartOf <https://en.wikipedia.org/> ; schema:about ?i . OPTIONAL { ?i wdt:P17 ?p . ?p wdt:P298 ?iso } }`,
    );
    for (const t of lot) cache[t] = null;
    for (const x of l) cache[x.t] ??= { qid: x.i.split('/').pop(), iso: x.iso ?? null };
    await ecrireFichier(chemin, JSON.stringify(cache));
    suivi?.(`clubs cités : ${Math.min(manquants.length, (i + 1) * 200)}/${manquants.length}`);
  }
  return new Map(titres.map((t) => [t, cache[t]]));
}
/** Cible des redirections : titre → vrai titre, ou null si la page n'existe pas. */
export async function lireRedirections(titres, { suivi } = {}) {
  const chemin = `${DOSSIER_CACHE}/redirections.json`,
    cache = (await lireJson(chemin)) ?? {},
    manquants = [...new Set(titres)].filter((t) => !(t in cache));
  for (const [i, lot] of parLots(manquants, 200).entries()) {
    const pages = await demanderExport('en.wikipedia.org', lot),
      vers = new Map(pages.map((p) => [p.titre, p.redirection ? titrePropre(p.redirection) : p.titre]));
    for (const t of lot) cache[t] = vers.get(t.normalize('NFC')) ?? null;
    await ecrireFichier(chemin, JSON.stringify(cache));
    suivi?.(`redirections : ${Math.min(manquants.length, (i + 1) * 200)}/${manquants.length}`);
  }
  return new Map(titres.map((t) => [t, cache[t]]));
}
