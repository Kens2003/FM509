import test from 'node:test';
import assert from 'node:assert/strict';

/** IndexedDB minimale : une table partagée par les deux « onglets », transactions exécutées une par une. */
function fausseBase() {
  const table = new Map();
  let file = Promise.resolve();
  const demande = (resultat) => {
    const r = {};
    queueMicrotask(() => {
      r.result = resultat();
      r.onsuccess?.();
    });
    return r;
  };
  const transaction = () => {
    const t = {},
      ecritures = [],
      attente = [];
    let annulee = false;
    const op = (faire) => {
      const r = {};
      attente.push(() => {
        r.result = faire();
        r.onsuccess?.();
      });
      return r;
    };
    t.objectStore = () => ({
      get: (c) => op(() => table.get(c)),
      getAll: () => op(() => [...table.values()]),
      getAllKeys: () => op(() => [...table.keys()]),
      put: (v, c) => op(() => ecritures.push(() => table.set(c, v))),
      delete: (c) => op(() => ecritures.push(() => table.delete(c))),
    });
    t.abort = () => (annulee = true);
    file = file.then(
      () =>
        new Promise((ok) =>
          setImmediate(() => {
            while (attente.length) attente.shift()();
            if (annulee) t.onabort?.();
            else {
              ecritures.forEach((e) => e());
              t.oncomplete?.();
            }
            ok();
          }),
        ),
    );
    return t;
  };
  return { table, indexedDB: { open: () => demande(() => ({ transaction, createObjectStore() {} })) } };
}

test('deux onglets : la version ancienne n’écrase pas, une carrière supprimée ne revient pas', async () => {
  const fausse = fausseBase();
  globalThis.indexedDB = fausse.indexedDB;
  const a = await import('../src/interface/noyau/stockage.js?onglet=a'),
    b = await import('../src/interface/noyau/stockage.js?onglet=b');
  await a.preparerStockage();
  a.stockage.ecrire('carriere.essai', 'v1');
  await a.ecrituresFinies();
  await b.preparerStockage();
  let conflits = 0;
  b.signalerConflit(() => conflits++);

  a.stockage.ecrire('carriere.essai', 'v2');
  await a.ecrituresFinies();
  b.stockage.ecrire('carriere.essai', 'ancienne');
  await b.ecrituresFinies();
  assert.equal(fausse.table.get('carriere.essai'), 'v2');
  assert.equal(conflits, 1);
  assert.equal(b.etatEcriture(), 'conflit');

  a.stockage.effacer('carriere.essai');
  await a.ecrituresFinies();
  b.stockage.ecrire('carriere.essai', 'fantome');
  await b.ecrituresFinies();
  assert.equal(fausse.table.has('carriere.essai'), false);
  delete globalThis.indexedDB;
});
