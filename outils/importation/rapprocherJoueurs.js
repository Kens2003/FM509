/**
 * Joueurs dont l'effectif ne donne que le nom : recherche dans Wikidata parmi les footballeurs rattachés au même club.
 * Un rapprochement n'est retenu que s'il est unique : même nom complet, même club, né après 1985.
 */
import { normaliser } from '../../src/donnees/services/gestionIdentifiants.js';
import { lireEntites, sparql } from './wiki.js';

const REQUETE = (qid) => `SELECT ?p ?nom ?n WHERE {
  ?p wdt:P54 wd:${qid}; wdt:P106 wd:Q937857; wdt:P569 ?n.
  FILTER(?n > "1985-01-01T00:00:00Z"^^xsd:dateTime)
  ?p rdfs:label|skos:altLabel ?nom.
  FILTER(LANG(?nom) IN ("en","fr","de","es","it","pt","mul"))
}`;

/** Renvoie Map(« club|nom normalisé » → identifiant Wikidata) et complète brut.entites. */
export async function rapprocherJoueurs(brut, { suivi = () => {} } = {}) {
  const r = new Map(),
    pris = new Set(brut.saisons.flatMap((s) => s.clubs.flatMap((c) => c.fiche.joueurs.map((j) => j.qid)))),
    clubs = brut.saisons
      .flatMap((s) => s.clubs)
      .map((c) => ({ c, sans: c.fiche.joueurs.filter((j) => !j.titre && !j.qid) }));
  for (const { c, sans } of clubs) {
    if (!sans.length || !c.qid) continue;
    const lignes = await sparql(REQUETE(c.qid)),
      parNom = new Map();
    for (const l of lignes) {
      const n = normaliser(l.nom),
        q = l.p.split('/').at(-1);
      parNom.set(n, (parNom.get(n) ?? new Set()).add(q));
    }
    for (const j of sans) {
      const l = [...(parNom.get(normaliser(j.nom)) ?? [])].filter((q) => !pris.has(q));
      if (l.length === 1 && normaliser(j.nom).includes(' ')) r.set(`${c.titre}|${normaliser(j.nom)}`, l[0]);
    }
  }
  suivi(`joueurs sans article retrouvés dans Wikidata : ${r.size}`);
  const qids = [...r.values()],
    double = new Set(qids.filter((q, i) => qids.indexOf(q) !== i));
  for (const [k, q] of r) if (double.has(q)) r.delete(k);
  for (const [q, e] of await lireEntites([...r.values()], { suivi })) brut.entites.set(q, e);
  const pays = [...r.values()].flatMap((q) => (brut.entites.get(q)?.nationalites ?? []).map((n) => n.v)),
    autres = [...r.values()].flatMap((q) =>
      ['pied', 'langues', 'lieuNaissance'].flatMap((k) => (brut.entites.get(q)?.[k] ?? []).map((n) => n.v)),
    );
  for (const [q, e] of await lireEntites([...pays, ...autres], { suivi, leger: true })) brut.noms.set(q, e);
  return r;
}
