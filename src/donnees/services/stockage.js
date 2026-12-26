/**
 * Rangement des carrières. Dans le navigateur : IndexedDB, adapté aux gros volumes. Ailleurs : mémoire.
 * Les deux offrent lire, ecrire, lister, supprimer ; une carrière lue est toujours une copie migrée.
 */
import { migrer } from './carriere.js';

const resume = ({ id, nom, dateJeu, saison, versionDonnees }) => ({ id, nom, dateJeu, saison, versionDonnees });

export class StockageMemoire {
  constructor() {
    this.m = new Map();
  }
  async ecrire(c) {
    this.m.set(c.id, structuredClone(c));
  }
  async lire(id) {
    return this.m.has(id) ? migrer(this.m.get(id)) : null;
  }
  async lister() {
    return [...this.m.values()].map(resume);
  }
  async supprimer(id) {
    this.m.delete(id);
  }
}

const promesse = (r) =>
  new Promise((ok, ko) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });

export class StockageNavigateur {
  constructor(nom = 'manager-foot') {
    this.nom = nom;
  }
  ouvrir() {
    this.db ??= new Promise((ok, ko) => {
      const r = indexedDB.open(this.nom, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('carrieres', { keyPath: 'id' });
        r.result.createObjectStore('resumes', { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    return this.db;
  }
  async transaction(mode, action) {
    const t = (await this.ouvrir()).transaction(['carrieres', 'resumes'], mode),
      fin = new Promise((ok, ko) => {
        t.oncomplete = ok;
        t.onerror = t.onabort = () => ko(t.error);
      }),
      r = await action(t.objectStore('carrieres'), t.objectStore('resumes'));
    await fin;
    return r;
  }
  ecrire(c) {
    return this.transaction('readwrite', (carrieres, resumes) =>
      Promise.all([promesse(carrieres.put(c)), promesse(resumes.put(resume(c)))]),
    );
  }
  async lire(id) {
    const c = await this.transaction('readonly', (carrieres) => promesse(carrieres.get(id)));
    return c ? migrer(c) : null;
  }
  lister() {
    return this.transaction('readonly', (_, resumes) => promesse(resumes.getAll()));
  }
  supprimer(id) {
    return this.transaction('readwrite', (carrieres, resumes) =>
      Promise.all([promesse(carrieres.delete(id)), promesse(resumes.delete(id))]),
    );
  }
}
