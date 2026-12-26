/**
 * `npm run data:clean` : montre ce qui peut être supprimé ; --appliquer le supprime vraiment.
 * Concerne les propositions abandonnées, l'import d'essai et les sauvegardes au-delà des --garder dernières (3).
 * --cache=90 ajoute les pages en cache plus vieilles que 90 jours. La base publiée n'est jamais touchée.
 */
import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { DOSSIER_BASE, DOSSIER_SAUVEGARDES } from '../base/fichiers.js';
import { options } from '../base/options.js';
import { DOSSIER_CACHE, lireJson } from '../importation/reseau.js';

const o = options(),
  garder = Number(o.garder ?? 3),
  cibles = [];
const existe = (c) => stat(c).catch(() => null);
for (const c of [
  `${DOSSIER_BASE.replace(/\/$/, '')}.proposition`,
  join(DOSSIER_CACHE, 'essai'),
  join(DOSSIER_CACHE, 'essai.proposition'),
])
  if (await existe(c)) cibles.push(c);
const sauvegardes = await Promise.all(
  (await readdir(DOSSIER_SAUVEGARDES).catch(() => [])).map(async (n) => ({
    c: join(DOSSIER_SAUVEGARDES, n),
    t: (await stat(join(DOSSIER_SAUVEGARDES, n))).mtimeMs,
  })),
);
cibles.push(
  ...sauvegardes
    .sort((a, b) => b.t - a.t)
    .slice(garder)
    .map((s) => s.c),
);
if (o.cache) {
  const limite = new Date(Date.now() - Number(o.cache) * 864e5).toISOString();
  for (const site of ['wikipedia', 'wikidata', 'sparql'])
    for (const n of await readdir(join(DOSSIER_CACHE, site), { recursive: true }).catch(() => [])) {
      if (!n.endsWith('.json')) continue;
      const c = join(DOSSIER_CACHE, site, n);
      if (((await lireJson(c))?.collecte ?? '9') < limite) cibles.push(c);
    }
}
for (const c of cibles.slice(0, 30)) console.log(c);
if (cibles.length > 30) console.log(`… et ${cibles.length - 30} autres`);
if (o.appliquer) for (const c of cibles) await rm(c, { recursive: true, force: true });
console.log(`${cibles.length} élément(s) ${o.appliquer ? 'supprimé(s)' : 'à supprimer (--appliquer pour le faire)'}.`);
