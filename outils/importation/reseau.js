/**
 * Accès réseau poli : une requête à la fois par site, délai entre deux requêtes, respect de Retry-After,
 * reprise après erreur, cache sur disque et journal. Interrompre puis relancer ne refait que ce qui manque.
 */
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

export const DOSSIER_CACHE =
  process.env.DONNEES_CACHE ?? fileURLToPath(new URL('../../.cache-donnees/', import.meta.url));
const AGENT = 'football-data-importer/1.0 (generic client)';
export const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
export const empreinteCle = (t) => createHash('sha1').update(t).digest('hex').slice(0, 20);

/** Écriture atomique : un arrêt au mauvais moment ne laisse jamais un fichier à moitié écrit. */
export async function ecrireFichier(chemin, texte) {
  await mkdir(dirname(chemin), { recursive: true });
  const tmp = `${chemin}.${process.pid}.tmp`;
  await writeFile(tmp, texte);
  await rename(tmp, chemin);
}
export async function lireJson(chemin, defaut = null) {
  try {
    return JSON.parse(await readFile(chemin, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return defaut;
    throw e;
  }
}
export async function journal(evenement) {
  await mkdir(DOSSIER_CACHE, { recursive: true });
  await appendFile(
    `${DOSSIER_CACHE}/journal.jsonl`,
    JSON.stringify({ date: new Date().toISOString(), ...evenement }) + '\n',
  );
}

/** Après un premier refus, le client passe à ce rythme : sous les dix requêtes par minute laissées aux clients anonymes. */
export const DELAI_LIMITE = 6500;

export class QuotaEpuise extends Error {}

/** Client d'un site. delai : ms entre deux requêtes ; quota : nombre maximal de requêtes pour cette exécution. */
export class Client {
  constructor(
    nom,
    {
      delai = 300,
      quota = Infinity,
      essais = 8,
      fetch: f = globalThis.fetch,
      attendre: a = attendre,
      noter = journal,
    } = {},
  ) {
    Object.assign(this, {
      nom,
      delai,
      quota,
      essais,
      fetch: f,
      attendre: a,
      noter,
      requetes: 0,
      file: Promise.resolve(),
    });
  }
  texte(url, options) {
    return this.json(url, { ...options, texte: true });
  }
  /** Les appels se suivent toujours, même lancés ensemble. */
  json(url, options) {
    const p = this.file.then(() => this.demander(url, options));
    this.file = p.catch(() => {});
    return p;
  }
  async demander(url, { texte = false, ...options } = {}) {
    for (let essai = 1; ; essai++) {
      if (this.requetes >= this.quota)
        throw new QuotaEpuise(`Quota de ${this.quota} requêtes atteint pour ${this.nom}`);
      this.requetes++;
      let erreur,
        pause,
        refus = false;
      try {
        const r = await this.fetch(url, {
          ...options,
          headers: { 'User-Agent': AGENT, 'Accept-Encoding': 'gzip', ...options.headers },
        });
        if (r.ok) {
          const j = texte ? await r.text() : await r.json();
          if (texte || !j.error) {
            await this.attendre(this.delai);
            return j;
          }
          erreur = `${j.error.code} : ${j.error.info}`;
          if (!['maxlag', 'ratelimited', 'readonly'].includes(j.error.code))
            throw Object.assign(new Error(erreur), { definitive: true });
        } else {
          erreur = `HTTP ${r.status}`;
          refus = r.status === 429;
          if (refus) this.delai = Math.max(this.delai, DELAI_LIMITE);
          if (r.status < 500 && r.status !== 429 && r.status !== 408)
            throw Object.assign(new Error(`${erreur} sur ${this.nom}`), { definitive: true });
        }
        pause = Number(r.headers.get('retry-after')) * 1000 || 0;
      } catch (e) {
        if (e.definitive) throw e;
        erreur ??= e.cause?.code ?? e.message;
      }
      await this.noter({ site: this.nom, essai, erreur });
      if (essai >= this.essais) throw new Error(`${this.nom} ne répond pas après ${essai} essais : ${erreur}`);
      /* insister après un refus consomme le même quota : mieux vaut attendre franchement */
      const recul = refus ? 12000 * essai : 1000 * 2 ** (essai - 1);
      await this.attendre(Math.max(pause ?? 0, Math.min(60000, recul)) + 500);
    }
  }
}

export const parLots = (liste, n) =>
  Array.from({ length: Math.ceil(liste.length / n) }, (_, i) => liste.slice(i * n, i * n + n));
