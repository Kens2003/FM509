/** Lecture et écriture de la base sur le disque. L'ordre et la forme sont fixes : deux imports identiques donnent les mêmes octets. */
import { cp, mkdir, readFile, readdir, rename, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { DOSSIER_BASE } from '../../src/donnees/services/lecteurNode.js';
import { HORS_PERIMETRE, blocDe } from '../../src/donnees/services/chargementDonnees.js';
import { VERSION_NIVEAUX } from '../../src/donnees/configuration/niveauxClubs.js';
import { VERSION_NOTATION } from '../../src/donnees/configuration/notation.js';
import { VERSION_FINANCES } from '../../src/donnees/configuration/finances.js';
import { VERSION_SCHEMA } from '../../src/donnees/schemas/commun.js';
import { FORMATS } from '../../src/donnees/services/gestionIdentifiants.js';
import { CHAMPIONNATS } from '../importation/championnats.js';
import { PAYS } from '../importation/pays.js';
import { PROVENANCES } from '../importation/provenances.js';
import { SOURCES } from '../importation/sources.js';
import { DOSSIER_CACHE, ecrireFichier, lireJson } from '../importation/reseau.js';

export { DOSSIER_BASE, HORS_PERIMETRE };
export const DOSSIER_SAUVEGARDES = join(DOSSIER_CACHE, 'sauvegardes');
const FICHIERS_JOUEURS = [...CHAMPIONNATS.map((c) => c.id), HORS_PERIMETRE];

const parId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** Une entité par ligne : les différences entre deux versions restent lisibles. */
const liste = (l) => (l.length ? `[\n${l.map((x) => JSON.stringify(x)).join(',\n')}\n]\n` : '[]\n');
const table = (o) => {
  const e = Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));
  return e.length ? `{\n${e.map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n` : '{}\n';
};
const joli = (o) => JSON.stringify(o, null, 2) + '\n';

/** Faits + estimations + registres → Map(chemin → texte), manifeste compris. */
export function construire(faits, est, registres) {
  const f = new Map();
  f.set('championnats.json', liste(faits.championnats));
  f.set(`saisons/${faits.editions[0].saison}.json`, liste(faits.editions));
  for (const [saison, l] of Object.entries(faits.autresSaisons ?? {})) f.set(`saisons/${saison}.json`, liste(l));
  f.set('clubs.json', liste([...faits.clubs].sort(parId)));
  f.set('stades.json', liste([...faits.stades].sort(parId)));
  f.set('entraineurs.json', liste([...faits.entraineurs].sort(parId)));
  f.set('clubs-references.json', liste([...faits.references].sort((a, b) => (a[0] < b[0] ? -1 : 1))));
  f.set('pays.json', liste(PAYS));
  f.set('estimations/clubs.json', table(est.clubs));
  f.set('estimations/entraineurs.json', table(est.entraineurs));
  const joueurs = [...faits.joueurs].sort(parId),
    fichier = new Map(joueurs.map((j) => [j.id, j._fichier]));
  for (const id of FICHIERS_JOUEURS) {
    const l = joueurs.filter((j) => j._fichier === id);
    f.set(`joueurs/${id}.json`, liste(l.map(({ _fichier, ...j }) => j)));
    f.set(
      `estimations/joueurs/${id}.json`,
      table(Object.fromEntries(l.filter((j) => est.joueurs[j.id]).map((j) => [j.id, est.joueurs[j.id]]))),
    );
    f.set(`contrats/${id}.json`, liste(faits.contrats.filter((c) => fichier.get(c.joueurId) === id).sort(parId)));
  }
  f.set(
    'annuaire.json',
    liste(
      joueurs.map((j) => [
        j.id,
        j.identite.nomUsuel,
        j._fichier,
        j.clubActuelId ?? null,
        j.profilSportif?.postePrincipal ?? null,
        est.joueurs[j.id]?.profil.niveauGeneral ?? null,
        j.identite.nationalites?.[0] ?? null,
      ]),
    ),
  );
  for (const dossier of ['historique', 'statistiques', 'transferts']) {
    const blocs = {};
    for (const [id, v] of Object.entries(faits[dossier])) (blocs[blocDe(id)] ??= {})[id] = v;
    for (const [b, v] of Object.entries(blocs)) f.set(`${dossier}/${b}.json`, table(v));
  }
  if (registres)
    for (const [type, r] of Object.entries(registres)) {
      const { suivant, entrees } = r.exporter();
      f.set(`registres/${type}.json`, `{"type":"${type}","suivant":${suivant},"entrees":${table(entrees).trim()}}\n`);
    }
  f.set('sources.json', joli(SOURCES));
  f.set('LICENCE.md', LICENCE);
  const manifeste = {
    versionSchema: VERSION_SCHEMA,
    versionDonnees: faits.dateDonnees.replaceAll('-', '.'),
    versionNotation: `${VERSION_NOTATION}.${VERSION_NIVEAUX}`,
    versionFinances: VERSION_FINANCES,
    dateReference: faits.dateDonnees,
    saison: faits.editions[0].saison,
    compteurs: {
      championnats: faits.championnats.length,
      clubs: faits.clubs.length,
      joueurs: joueurs.length,
      joueursDansLesDixChampionnats: joueurs.filter((j) => j._fichier !== HORS_PERIMETRE).length,
      entraineurs: faits.entraineurs.length,
      stades: faits.stades.length,
      contrats: faits.contrats.length,
      clubsCites: faits.references.length,
    },
    provenances: PROVENANCES,
    fichiers: Object.fromEntries(
      [...f].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, Buffer.byteLength(v)]),
    ),
  };
  f.set('manifeste.json', joli(manifeste));
  return f;
}

/** Relit une base entière sous la forme attendue par `construire`, avec ses estimations. Null si le dossier n'en contient pas. */
export async function relire(dossier = DOSSIER_BASE) {
  const lire = (c) => lireJson(join(dossier, c)),
    manifeste = await lire('manifeste.json');
  if (!manifeste) return null;
  const chemins = Object.keys(manifeste.fichiers),
    fusionner = async (prefixe) =>
      Object.assign({}, ...(await Promise.all(chemins.filter((c) => c.startsWith(prefixe)).map(lire)))),
    noms = chemins.filter((c) => c.startsWith('joueurs/')).map((c) => c.slice(8, -5));
  const [
    championnats,
    editions,
    clubs,
    stades,
    entraineurs,
    references,
    joueurs,
    contrats,
    historique,
    statistiques,
    transferts,
    estJoueurs,
    estClubs,
    estEntraineurs,
  ] = await Promise.all([
    lire('championnats.json'),
    lire(`saisons/${manifeste.saison}.json`),
    lire('clubs.json'),
    lire('stades.json'),
    lire('entraineurs.json'),
    lire('clubs-references.json'),
    Promise.all(noms.map(async (n) => (await lire(`joueurs/${n}.json`)).map((j) => ({ ...j, _fichier: n })))),
    Promise.all(noms.map((n) => lire(`contrats/${n}.json`))),
    fusionner('historique/'),
    fusionner('statistiques/'),
    fusionner('transferts/'),
    fusionner('estimations/joueurs/'),
    lire('estimations/clubs.json'),
    lire('estimations/entraineurs.json'),
  ]);
  const autresSaisons = {};
  for (const c of chemins) {
    const m = /^saisons\/(.+)\.json$/.exec(c);
    if (m && m[1] !== manifeste.saison) autresSaisons[m[1]] = await lire(c);
  }
  return {
    manifeste,
    dateDonnees: manifeste.dateReference,
    championnats,
    editions,
    autresSaisons,
    clubs,
    stades,
    entraineurs,
    references,
    joueurs: joueurs.flat().sort(parId),
    contrats: contrats.flat(),
    historique,
    statistiques,
    transferts,
    estimations: { joueurs: estJoueurs, clubs: estClubs, entraineurs: estEntraineurs },
  };
}

/** Écrit la proposition dans un dossier neuf, à côté de la base, sans toucher à celle-ci. */
export async function proposer(fichiers, dossier) {
  await rm(dossier, { recursive: true, force: true });
  for (const [chemin, texte] of fichiers) {
    await mkdir(dirname(join(dossier, chemin)), { recursive: true });
    await ecrireFichier(join(dossier, chemin), texte);
  }
}

/** Remplace la base par la proposition : l'ancienne est d'abord sauvegardée, puis l'échange se fait par renommage. */
export async function remplacer(proposition, dossier = DOSSIER_BASE) {
  let sauvegarde = null;
  if (existsSync(join(dossier, 'manifeste.json'))) {
    const m = await lireJson(join(dossier, 'manifeste.json'));
    for (let n = 1; !sauvegarde || existsSync(sauvegarde); n++)
      sauvegarde = join(DOSSIER_SAUVEGARDES, `${m.versionDonnees}-${n}`);
    await mkdir(DOSSIER_SAUVEGARDES, { recursive: true });
    await cp(dossier, sauvegarde, { recursive: true });
  }
  await rm(dossier, { recursive: true, force: true });
  await mkdir(dirname(dossier), { recursive: true });
  try {
    await rename(proposition, dossier);
  } catch {
    /* autre système de fichiers, ou renommage refusé */
    await cp(proposition, dossier, { recursive: true });
    await rm(proposition, { recursive: true, force: true });
  }
  return sauvegarde;
}

/** Fichiers présents dans un dossier, chemins relatifs. */
export async function lister(dossier) {
  const l = await readdir(dossier, { recursive: true, withFileTypes: true }).catch(() => []);
  return l
    .filter((e) => e.isFile())
    .map((e) => relative(dossier, join(e.parentPath, e.name)))
    .sort();
}
/** Fichiers ajoutés, modifiés et retirés entre la base et une proposition. */
export async function differences(fichiers, dossier = DOSSIER_BASE) {
  const r = { ajoutes: [], modifies: [], retires: [] };
  for (const [chemin, texte] of fichiers) {
    const avant = await readFile(join(dossier, chemin), 'utf8').catch(() => null);
    if (avant === null) r.ajoutes.push(chemin);
    else if (avant !== texte) r.modifies.push(chemin);
  }
  r.retires = (await lister(dossier)).filter((c) => !fichiers.has(c));
  return r;
}

const LICENCE = `# Licence des données de ce dossier

Les données factuelles de ce dossier sont adaptées de **Wikipédia en anglais et en français** (textes et tableaux, licence
[Creative Commons Attribution - Partage dans les mêmes conditions 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr))
et de **Wikidata** (licence [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.fr)).

Le contenu de ce dossier, et lui seul, est donc distribué sous **CC BY-SA 4.0**. Le code du jeu n'est pas concerné.

- Attribution : contributeurs de Wikipédia. L'article d'origine de chaque fiche est
  \`https://en.wikipedia.org/wiki/\` suivi de \`idsExternes.wikipedia\` ; son historique y cite les auteurs.
- Modifications : extraction automatique, conversion de formats, rapprochement avec Wikidata, calculs et estimations.
- Les fichiers de \`estimations/\` (niveaux, attributs, potentiels, personnalités, valeurs, salaires, finances) sont
  des créations du projet. Les traits de personnalité et les finances sont **fictifs** et ne décrivent pas les personnes
  ni les clubs réels.

Le registre complet des sources est dans \`sources.json\` et \`docs/base-de-donnees/sources.md\`.
`;
