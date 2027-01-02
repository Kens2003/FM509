/** Parcours réels dans Chromium : `npm run test:ecran`. Non lancé par `npm test`. */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build, createServer, preview } from 'vite';

let serveur, navigateur, base;
before(async () => {
  serveur = await createServer({ server: { port: 0 }, logLevel: 'error' });
  await serveur.listen();
  base = serveur.resolvedUrls.local[0];
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  await serveur?.close();
});

/** Ouvre une page neuve ; le test échoue à la moindre erreur de script. */
async function ouvrir(adresse, { mobile = false, prefs, ...options } = {}, essai) {
  const contexte = await navigateur.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: 'reduce',
    acceptDownloads: true,
    ...options,
  });
  const p = await contexte.newPage(),
    erreurs = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => erreurs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  if (prefs) await p.addInitScript(prefs);
  try {
    await p.goto(base + adresse);
    await essai(p);
    assert.deepEqual(erreurs, []);
  } finally {
    await contexte.close();
  }
}
const chemin = (p) => new URL(p.url()).hash;
const aller = async (p, h) => {
  await p.evaluate((x) => (location.hash = x), h);
  await p.waitForFunction((x) => location.hash === x, h);
};
const identite = async (p, naissance = '1986-05-10') => {
  await p.getByLabel('Prénom').fill('Alex');
  await p.getByLabel('Nom', { exact: true }).fill('Test');
  await p.getByLabel('Date de naissance').fill(naissance);
};
/** Identité remplie : le patrimoine proposé, puis le résumé. */
const commencer = async (p) => {
  await p.getByRole('button', { name: 'Suivant' }).click();
  await p.getByRole('heading', { name: 'Patrimoine de départ' }).waitFor();
  await p.getByRole('button', { name: 'Suivant' }).click();
  await p.getByRole('button', { name: 'Commencer la carrière' }).click();
};
/** Sans club, avance de nouvelle en nouvelle jusqu'à voir cet élément sur la page Emplois. */
async function jusqua(p, cible) {
  for (let k = 0; k < 6 && !(await cible.count()); k++) {
    const jour = await p.locator('.barre-date').getAttribute('datetime');
    await p.getByRole('button', { name: /Avancer jusqu/ }).click();
    await p.waitForFunction((x) => document.querySelector('.barre-date').getAttribute('datetime') !== x, jour);
    await p.waitForTimeout(400);
    const tard = p.locator('dialog[open]').getByRole('button', { name: 'Plus tard' });
    if (await tard.count()) await tard.click();
    await aller(p, '#/carriere/emplois');
  }
  await cible.waitFor();
}
/** Préférences posées avant l'ouverture du jeu. */
const preferer = (x) => ({
  content: `localStorage.setItem('fm509.preferences', ${JSON.stringify(JSON.stringify(x))})`,
});
const RUBRIQUES =
  'quartier calendrier messagerie effectif formation tactique preparation transferts finances personnel competitions monde chiffres emplois professionnel'.split(
    ' ',
  );

describe('parcours', { concurrency: 4 }, () => {
  test('introduction : elle se passe, et ne se rejoue plus si on le demande', () =>
    ouvrir('', { reducedMotion: 'no-preference' }, async (p) => {
      await p.getByText('Uchimaki et OusenSama').waitFor({ state: 'attached' });
      await p.getByLabel('Ne plus rejouer').check();
      await p.getByRole('button', { name: 'Passer' }).click();
      await p.getByRole('navigation', { name: 'Menu principal' }).waitFor();
      await p.reload();
      await p.getByRole('navigation', { name: 'Menu principal' }).waitFor();
      assert.equal(await p.locator('.intro').count(), 0);
    }));

  test('introduction : elle se termine seule', () =>
    ouvrir('', { reducedMotion: 'no-preference' }, async (p) => {
      await p.locator('.intro').waitFor();
      const t = Date.now();
      await p.locator('.menu-principal').waitFor({ timeout: 14000 });
      assert.ok(Date.now() - t > 7000);
    }));

  test('menu : chaque entrée mène quelque part', () =>
    ouvrir('#/menu', {}, async (p) => {
      for (const nom of [
        'Nouvelle carrière',
        'Continuer une carrière',
        'Défis',
        'Match test',
        'Personnaliser le jeu',
        'Paramètres',
        'Crédits',
      ]) {
        await p.locator('.menu-grille a', { hasText: nom }).click();
        await p.getByRole('heading', { level: 1, name: nom }).waitFor();
        await p.getByRole('link', { name: 'Retour', exact: true }).click();
        await p.locator('.menu-principal').waitFor();
      }
      await p.locator('.menu-grille a', { hasText: 'Voir l’interface' }).click();
      await p.locator('.ruban', { hasText: 'Aperçu' }).waitFor();
      assert.match(chemin(p), /^#\/apercu/);
    }));

  test('carrière : âge refusé, création, renommage, export, import, suppression', () =>
    ouvrir('#/nouvelle', {}, async (p) => {
      await p.getByRole('button', { name: /Commencer sans club/ }).click();
      await identite(p, '2009-07-02');
      await p.getByRole('button', { name: 'Suivant' }).click();
      await p.getByText('au moins 18 ans').waitFor();
      await p.getByLabel('Date de naissance').fill('2008-07-01');
      await p.getByRole('button', { name: 'Suivant' }).click();
      await p.getByRole('heading', { name: 'Patrimoine de départ' }).waitFor();
      await p.getByRole('button', { name: 'Suivant' }).click();
      const creer = p.getByRole('button', { name: 'Commencer la carrière' });
      await creer.dblclick().catch(() => {});
      await p.getByRole('heading', { level: 1, name: 'Alex Test' }).waitFor();
      for (const r of RUBRIQUES) {
        await aller(p, `#/carriere/${r}`);
        await p.locator('h1').waitFor();
        assert.doesNotMatch(await p.locator('#page').innerText(), /undefined|NaN|\[object|introuvable/, r);
      }
      await aller(p, '#/continuer');
      assert.equal(await p.locator('.sauvegarde').count(), 1, 'un double clic ne crée qu’une carrière');
      await p.getByRole('button', { name: /^Renommer/ }).click();
      await p.locator('dialog input').fill('Ma partie');
      await p.keyboard.press('Enter');
      await p.getByRole('heading', { name: 'Ma partie' }).waitFor();
      const attente = p.waitForEvent('download');
      await p.getByRole('button', { name: /^Exporter/ }).click();
      const fichier = await (await attente).path();
      let choix = p.waitForEvent('filechooser');
      await p.getByRole('button', { name: 'Importer' }).click();
      await (await choix).setFiles(fichier);
      await p.locator('dialog').getByText('Alex Test').waitFor();
      await p.locator('dialog').getByRole('button', { name: 'Importer' }).click();
      await p.waitForFunction(() => document.querySelectorAll('.sauvegarde').length === 2);
      choix = p.waitForEvent('filechooser');
      await p.getByRole('button', { name: 'Importer' }).click();
      await (await choix).setFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":') });
      await p.getByText('illisible ou incomplet').waitFor();
      await p
        .getByRole('button', { name: /^Supprimer/ })
        .first()
        .click();
      await p.locator('dialog').getByRole('button', { name: 'Annuler' }).click();
      assert.equal(await p.locator('.sauvegarde').count(), 2);
      await p
        .getByRole('button', { name: /^Supprimer/ })
        .first()
        .click();
      await p.locator('dialog').getByRole('button', { name: 'Supprimer' }).click();
      await p.waitForFunction(() => document.querySelectorAll('.sauvegarde').length === 1);
    }));

  test('aperçu : les quinze rubriques, isolées des carrières', () =>
    ouvrir('#/apercu', {}, async (p) => {
      const liens = p.locator('.lateral nav a');
      await liens.first().waitFor();
      assert.equal(await liens.count(), 15);
      for (const [i, r] of RUBRIQUES.entries()) {
        await liens.nth(i).click();
        await p.waitForFunction((x) => location.hash === `#/apercu/${x}`, r);
        assert.equal(await liens.nth(i).getAttribute('aria-current'), 'page');
        const texte = await p.locator('#page').innerText();
        assert.doesNotMatch(texte, /undefined|NaN|\[object|introuvable/, r);
        assert.doesNotMatch(texte, /\bmoral\b|coh[ée]sion|promouvoir/i, r);
      }
      const cles = await p.evaluate(() => Object.keys(localStorage));
      assert.ok(!cles.some((k) => k.includes('carriere.')), cles.join());
    }));

  test('site construit : l’aperçu est ouvert à tout le monde depuis le menu', async () => {
    const outDir = await mkdtemp(join(tmpdir(), 'fm509-'));
    let site;
    try {
      await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } });
      site = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 0 } });
      const p = await (await navigateur.newContext({ reducedMotion: 'reduce' })).newPage();
      await p.goto(site.resolvedUrls.local[0] + '#/menu');
      assert.doesNotMatch(await p.locator('.menu-principal').innerText(), /développeur/i);
      await p.getByRole('link', { name: /Voir l’interface/ }).click();
      await p.locator('.ruban', { hasText: 'Aperçu' }).waitFor();
      await p.getByRole('heading', { level: 1, name: 'Barcelona' }).waitFor();
      await p.context().close();
    } finally {
      await site?.close();
      await rm(outDir, { recursive: true, force: true });
    }
  });

  test('barre latérale : réduite, elle garde ses info-bulles et son état', () =>
    ouvrir('#/apercu/quartier', {}, async (p) => {
      await p.getByRole('button', { name: 'Replier ou déplier le menu' }).click();
      await p.waitForFunction(() => document.querySelector('.lateral').offsetWidth < 90);
      await p.locator('.lateral nav a').nth(3).hover();
      await p.locator('.bulle', { hasText: 'Effectif' }).waitFor();
      await p.reload();
      await p.locator('.lateral').waitFor();
      assert.ok((await p.locator('.lateral').evaluate((e) => e.offsetWidth)) < 90);
    }));

  test('mobile : le tiroir s’ouvre, navigue et se ferme', () =>
    ouvrir('#/apercu/quartier', { mobile: true }, async (p) => {
      await p.getByRole('button', { name: /menu/i }).first().click();
      await p.locator('.lateral nav a', { hasText: 'Tactique' }).click();
      await p.getByRole('heading', { level: 1, name: 'Tactique' }).waitFor();
      await p.locator('.lateral').waitFor({ state: 'hidden' });
    }));

  test('recherche, fiche joueur, club, précédent et suivant', () =>
    ouvrir('#/apercu/effectif', {}, async (p) => {
      const nom = await p.locator('tbody .lien-joueur').first().innerText();
      await p.locator('h1').waitFor();
      await p.keyboard.press('/');
      await p.locator('dialog input').fill(nom.toUpperCase());
      await p.locator('#trouves a').first().waitFor();
      await p.keyboard.press('Enter');
      await p.getByRole('heading', { level: 1, name: nom }).waitFor();
      await p.locator('.tete-joueur').getByRole('link', { name: 'Barcelona' }).click();
      await p.getByRole('heading', { level: 1, name: 'Barcelona' }).waitFor();
      await p.getByRole('button', { name: 'Page précédente' }).click();
      await p.getByRole('heading', { level: 1, name: nom }).waitFor();
      await p.getByRole('button', { name: 'Page suivante' }).click();
      await p.getByRole('heading', { level: 1, name: 'Barcelona' }).waitFor();
    }));

  test('effectif : filtres, tri et menu contextuel', () =>
    ouvrir('#/apercu/effectif', {}, async (p) => {
      const lignes = p.locator('tbody tr');
      await lignes.first().waitFor();
      const total = await lignes.count();
      await p.getByLabel('État').selectOption({ index: 1 });
      await p.waitForFunction((n) => document.querySelectorAll('tbody tr').length !== n || true, total);
      await p.getByLabel('Poste').selectOption({ index: 1 });
      await p.waitForFunction((n) => document.querySelectorAll('tbody tr').length < n, total);
      await aller(p, '#/apercu/effectif');
      await p.locator('thead button', { hasText: 'Âge' }).click();
      await p.locator('th[aria-sort] button', { hasText: 'Âge' }).waitFor();
      const ages = await lignes.evaluateAll((l) =>
        l.map((x) => +x.cells[x.closest('table').querySelector('th[aria-sort]').cellIndex].innerText),
      );
      const tri = [...ages].sort((a, b) => a - b);
      assert.ok([tri.join(), tri.reverse().join()].includes(ages.join()));
      await lignes.first().click({ button: 'right' });
      const menu = p.locator('.menu-contexte');
      await menu.waitFor();
      assert.doesNotMatch(await menu.innerText(), /message|promouvoir/i);
      await p.keyboard.press('Escape');
      await menu.waitFor({ state: 'detached' });
    }));

  test('Continuer s’arrête sur une décision, puis reprend après la réponse', () =>
    ouvrir('#/apercu/quartier', {}, async (p) => {
      const continuer = p.locator('.btn.continuer');
      await continuer.click();
      await p.getByRole('heading', { level: 1, name: 'Messagerie' }).waitFor();
      await p
        .locator('.decision')
        .getByRole('button', { name: /refuser/i })
        .click();
      const d = p.locator('dialog');
      if (await d.count()) await d.getByRole('button', { name: 'Refuser' }).click();
      await p.getByText('Décision prise').waitFor();
      const avant = await p.locator('.barre-date').innerText();
      await continuer.click();
      await p.waitForFunction((x) => document.querySelector('.barre-date').innerText !== x, avant);
    }));

  test('tactique : échanger, annuler, sortir, placer sur une place vide, abandonner', () =>
    ouvrir('#/apercu/tactique', {}, async (p) => {
      const xi = () =>
        p.locator('.pion').evaluateAll((l) =>
          l
            .map((x) => [x.dataset.place, x.querySelector('b').textContent])
            .sort()
            .join('|'),
        );
      const centre = async (s) => {
        const r = await p.locator(s).boundingBox();
        return [r.x + r.width / 2, r.y + r.height / 3];
      };
      const glisser = async (a, b, lacher = true) => {
        await p.mouse.move(...a);
        await p.mouse.down();
        await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 });
        await p.mouse.move(...b, { steps: 4 });
        if (lacher) await p.mouse.up();
      };
      await p.locator('.pion').nth(10).waitFor();
      const depart = await xi();
      const nom = (k) => p.locator(`.pion[data-place="xi:${k}"] b`).innerText();
      const [n5, n8] = [await nom(5), await nom(8)];
      await glisser(await centre('.pion[data-place="xi:5"]'), await centre('.pion[data-place="xi:8"]'));
      assert.deepEqual([await nom(5), await nom(8)], [n8, n5]);
      await p.getByRole('button', { name: 'Annuler' }).click();
      assert.equal(await xi(), depart);
      await glisser(await centre('.pion[data-place="xi:5"]'), [700, 40]);
      assert.equal(await xi(), depart, 'lâcher hors du terrain ne change rien');
      await glisser(await centre('.pion[data-place="xi:5"]'), await centre('.pion[data-place="xi:8"]'), false);
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.equal(await xi(), depart, 'Échap abandonne le déplacement');
      await p.locator('.pion[data-place="xi:9"]').click();
      await p
        .getByRole('button', { name: /Sortir|banc/i })
        .first()
        .click();
      await p.locator('.place.libre').waitFor();
      assert.equal(await p.locator('.pion').count(), 10);
      await glisser(await centre('.banc [data-place="banc:4"]'), await centre('.place.libre'));
      assert.equal(await p.locator('.pion').count(), 11);
      await p.getByRole('button', { name: /Formation/ }).click();
      await p.locator('dialog [data-formation="3-5-2"]').click();
      await p.locator('#nom-formation', { hasText: '3-5-2' }).waitFor();
      assert.equal(await p.locator('.pion').count(), 11);
    }));

  test('tactique au clavier et au doigt', () =>
    ouvrir('#/apercu/tactique', { mobile: true }, async (p) => {
      const nom = (k) => p.locator(`.pion[data-place="xi:${k}"] b`).innerText();
      await p.locator('.pion').nth(10).waitFor();
      const [a, b] = [await nom(5), await nom(8)];
      await p.locator('.pion[data-place="xi:5"]').tap();
      await p.locator('.pion[data-place="xi:8"]').tap();
      assert.deepEqual([await nom(5), await nom(8)], [b, a]);
      await p.locator('.pion[data-place="xi:5"]').focus();
      await p.keyboard.press('Enter');
      await p.locator('.pion[data-place="xi:8"]').focus();
      await p.keyboard.press('Enter');
      assert.deepEqual([await nom(5), await nom(8)], [a, b]);
      /* Appui long puis glissement, avec de vrais événements tactiles. */
      const cdp = await p.context().newCDPSession(p);
      const pt = async (k) => {
        const r = await p.locator(`.pion[data-place="xi:${k}"]`).boundingBox();
        return { x: r.x + r.width / 2, y: r.y + r.height / 3 };
      };
      const [d, v] = [await pt(5), await pt(8)];
      const doigt = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [x] : [] });
      await doigt('touchStart', d);
      await p.locator('.fantome').waitFor();
      for (let k = 1; k <= 5; k++)
        await doigt('touchMove', { x: d.x + ((v.x - d.x) * k) / 5, y: d.y + ((v.y - d.y) * k) / 5 });
      await doigt('touchEnd');
      await p.locator('.fantome').waitFor({ state: 'detached' });
      assert.deepEqual([await nom(5), await nom(8)], [b, a]);
    }));

  test('lecture seule : préparation, personnel, académie, finances', () =>
    ouvrir('#/apercu/preparation', {}, async (p) => {
      for (const r of ['preparation', 'personnel', 'finances']) {
        await aller(p, `#/apercu/${r}`);
        const onglets = p.locator('[role=tab]');
        for (let k = 0; k < (await onglets.count()); k++) {
          await onglets.nth(k).click();
          const boutons = await p.locator('#page button:visible, #page a.btn:visible').allInnerTexts();
          assert.ok(!boutons.some((t) => /recruter|licencier|modifier|enregistrer|promouvoir|assigner/i.test(t)), r);
        }
      }
    }));

  test('chiffres : le filtre de compétition change les totaux', () =>
    ouvrir('#/apercu/chiffres', {}, async (p) => {
      assert.doesNotMatch((await p.locator('.trois-cartes').allInnerTexts()).join(), /[−-]\d/, 'aucun écart négatif');
      const bloc = p.locator('.vedettes'),
        avant = await bloc.innerText();
      const f = p.getByLabel('Compétition');
      await f.selectOption({ index: 1 });
      await p.waitForFunction((x) => document.querySelector('.vedettes').innerText !== x, avant);
    }));

  test('carrière avec un club : la base du jeu alimente les écrans', () =>
    ouvrir('#/nouvelle', {}, async (p) => {
      await p.getByRole('button', { name: /^France/ }).click();
      await p.getByRole('button', { name: 'Suivant' }).click();
      await p.getByRole('button', { name: /Paris Saint-Germain/ }).click();
      await p.getByRole('button', { name: /^Continuer avec/ }).click();
      await identite(p);
      await commencer(p);
      await p.getByRole('button', { name: 'Sauter le tutoriel' }).click();
      await p.getByRole('heading', { level: 1, name: 'Paris Saint-Germain' }).waitFor();
      for (const r of [...RUBRIQUES, 'club/C000096', 'competition/L00005', 'palmares']) {
        await aller(p, `#/carriere/${r}`);
        await p.locator('.page h1').waitFor();
        assert.doesNotMatch(await p.locator('#page').innerText(), /undefined|NaN|null|\[object|introuvable/, r);
        const x = await p.evaluate(controler);
        assert.deepEqual(x, { contraste: [], sansNom: [], largeur: 0 }, r);
      }
      await p.keyboard.press('/');
      await p.locator('dialog input').fill('david raya');
      await p.locator('#trouves a', { hasText: 'David Raya' }).waitFor();
      await p.keyboard.press('Enter');
      await p.getByRole('heading', { level: 1, name: 'David Raya' }).waitFor();
      await p.locator('summary', { hasText: 'Gardien' }).waitFor();
      await aller(p, '#/carriere/tactique');
      await p.getByRole('button', { name: 'Composition rapide' }).click();
      await p.getByText('Composition incomplète').waitFor({ state: 'detached' });
      await p.reload();
      await p.getByRole('heading', { level: 1, name: 'Tactique' }).waitFor();
    }));

  test('carrière : programme choisi, staff remplacé, comptes du mois', () =>
    ouvrir('#/nouvelle', {}, async (p) => {
      p.setDefaultTimeout(20000);
      await p.getByRole('button', { name: /^France/ }).click();
      await p.getByRole('button', { name: 'Suivant' }).click();
      await p.getByRole('button', { name: /Paris Saint-Germain/ }).click();
      await p.getByRole('button', { name: /^Continuer avec/ }).click();
      await identite(p);
      await commencer(p);
      await p.getByRole('button', { name: 'Sauter le tutoriel' }).click();
      await p.getByRole('heading', { level: 1, name: 'Paris Saint-Germain' }).waitFor();
      const net = async (r) => {
        assert.doesNotMatch(await p.locator('#page').innerText(), /undefined|NaN|null|\[object/, r);
        assert.deepEqual(await p.evaluate(controler), { contraste: [], sansNom: [], largeur: 0 }, r);
      };
      await aller(p, '#/carriere/preparation?onglet=entrainement');
      await p.getByRole('button', { name: 'Technique', exact: true }).click();
      await p.getByLabel('Lundi').selectOption('repos');
      await p.getByText('Programme enregistré').waitFor();
      await p.reload();
      assert.equal(await p.getByLabel('Lundi').inputValue(), 'repos');
      assert.equal(await p.getByLabel('Mardi').inputValue(), 'technique');
      await net('entraînement');
      /* un départ, puis une embauche malgré un double clic */
      await aller(p, '#/carriere/personnel');
      await p.locator('.staff', { hasText: 'Kinésithérapeute' }).click();
      await p.getByRole('tab', { name: 'Contrat' }).click();
      await p.getByRole('button', { name: 'Se séparer' }).click();
      await p.locator('dialog').getByRole('button', { name: 'Se séparer' }).click();
      await p.getByText('Poste à pourvoir').waitFor();
      await net('candidats');
      await p.getByRole('button', { name: 'Embaucher' }).first().click();
      await p.locator('dialog').getByRole('button', { name: 'Embaucher' }).dblclick();
      await p.getByText('Poste à pourvoir').waitFor({ state: 'detached' });
      assert.equal(await p.locator('.staff', { hasText: 'Kinésithérapeute' }).count(), 1);
      await aller(p, '#/carriere/finances?onglet=details');
      await p.getByText('Juillet 2026 (en cours)').waitFor();
      await p.getByText('Indemnités de départ').waitFor();
      await net('finances');
      for (const largeur of [390, 1366]) {
        await p.setViewportSize({ width: largeur, height: 844 });
        for (const r of ['preparation?onglet=entrainement', 'personnel', 'finances']) {
          await aller(p, `#/carriere/${r}`);
          /* la mise en page suit le changement de largeur ; un vrai débordement, lui, reste */
          await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
          await net(`${r} ${largeur}`);
          if (process.env.CAPTURES)
            await p.screenshot({ path: `${process.env.CAPTURES}/${r.split('?')[0]}-${largeur}.png`, fullPage: true });
        }
      }
    }));

  test('carrière : « Continuer » mène au match, le résultat compte et survit au rechargement', () =>
    ouvrir('#/nouvelle', { prefs: suivreEcran }, async (p) => {
      p.setDefaultTimeout(20000);
      await p.getByRole('button', { name: /^France/ }).click();
      await p.getByRole('button', { name: 'Suivant' }).click();
      await p.getByRole('button', { name: /Paris Saint-Germain/ }).click();
      await p.getByRole('button', { name: /^Continuer avec/ }).click();
      await identite(p);
      await commencer(p);
      await p.getByRole('button', { name: 'Sauter le tutoriel' }).click();
      await p.getByRole('heading', { level: 1, name: 'Paris Saint-Germain' }).waitFor();
      const continuer = p.locator('.btn.continuer'),
        calme = () => p.waitForFunction(() => !document.querySelector('.continuer.charge'));
      /* une conférence ou une offre retient le calendrier : on répond, puis on continue */
      const repondre = async () => {
        /* les nouvelles des compétitions se lisent, puis se ferment */
        const nouvelles = p.locator('dialog[open]:has(.nouvelle)');
        await p.waitForTimeout(500);
        if (await nouvelles.count()) {
          await nouvelles.getByRole('button', { name: 'Fermer' }).last().click();
          await nouvelles.waitFor({ state: 'detached' });
        }
        const attente = p.locator('dialog.attente-decision');
        const retenu = await attente.waitFor({ timeout: 1500 }).then(
          () => true,
          () => false,
        );
        /* le double-clic qui ouvre la décision ne la referme pas aussitôt */
        assert.ok(retenu || !(await p.locator('.barre-raison.attend').count()), 'une décision attend sans fenêtre');
        if (retenu) {
          await attente
            .getByRole('button', { name: /^Refuser/ })
            .last()
            .click();
          await attente.waitFor({ state: 'detached' });
        }
      };
      for (let k = 0; k < 25 && !/\/match\//.test(chemin(p)); k++) {
        await continuer.dblclick();
        await calme();
        await repondre();
      }
      assert.match(chemin(p), /\/match\//);
      /* un onze est proposé d'office */
      await p.getByRole('link', { name: 'Entrer sur le terrain' }).click();
      await lancer(p);
      await jouerJusqua(p, 'mi-temps');
      await p.locator('dialog').getByRole('button', { name: 'Reprendre le match' }).click();
      await jouerJusqua(p, 'fin');
      await p.getByRole('heading', { level: 1, name: /Victoire|Match nul|Défaite/ }).waitFor();
      await p.getByRole('link', { name: 'Rapport complet' }).click();
      await p.getByRole('heading', { level: 1, name: /Rapport/ }).waitFor();
      await aller(p, '#/carriere/quartier');
      const veille = await p.locator('.barre-date').innerText();
      /* le match peut amener une conférence, qui passe avant le jour suivant */
      for (let k = 0; k < 6 && (await p.locator('.barre-date').innerText()) === veille; k++) {
        await continuer.click();
        await calme();
        await repondre();
      }
      assert.notEqual(await p.locator('.barre-date').innerText(), veille, 'le jour suivant arrive');
      const jour = await p.locator('.barre-date').innerText();
      await p.reload();
      await p.locator('.bande-resultats a').waitFor();
      assert.equal(await p.locator('.barre-date').innerText(), jour);
      const joue = (await p.locator('.bande-resultats a').first().getAttribute('href')).split('/').at(-1);
      for (const r of [
        ...RUBRIQUES,
        'calendrier',
        'calendrier?vue=mois&mois=2026-08',
        'competition/L00005',
        'competition/L00001?onglet=statistiques',
        'competition/L00001?onglet=resultats',
        'journee/L00005/1',
        `rapport/${joue}`,
        'competition/UCL',
        'competition/K-FRA',
        'finances',
        'club/C000100',
        'palmares',
        'manager?onglet=statistiques',
      ]) {
        await aller(p, `#/carriere/${r}`);
        await p.locator('#page h1').first().waitFor({ state: 'attached' });
        await p.waitForFunction(() => !document.querySelector('#page .rotor'));
        assert.doesNotMatch(await p.locator('#page').innerText(), /undefined|NaN|null|\[object|introuvable|inconnu/, r);
        assert.deepEqual(await p.evaluate(controler), { contraste: [], sansNom: [], largeur: 0 }, r);
      }
    }));

  test('tactique : onze joueurs, note et validation visibles sans défiler, ballon au clavier', async () => {
    for (const [width, height] of [
      [1366, 768],
      [1280, 720],
      [390, 844],
      [375, 667],
    ])
      await ouvrir('#/apercu/tactique', { viewport: { width, height } }, async (p) => {
        await p.locator('.terrain-tactique').waitFor();
        await p.waitForTimeout(250);
        const x = await p.evaluate(() =>
          [...document.querySelectorAll('.terrain-tactique .pion')].map((e) => ({
            bas: e.getBoundingClientRect().bottom,
            texte: e.innerText,
          })),
        );
        assert.equal(x.length, 11);
        for (const { bas, texte } of x) {
          assert.ok(bas <= height, `${width}×${height} : ${texte} à ${bas}`);
          assert.match(texte, /\d/);
        }
        const ballon = p.locator('.ballon-tactique');
        await ballon.focus();
        await p.keyboard.press('ArrowUp');
        assert.equal(await p.locator('.appuis path').count(), 3);
        await p.keyboard.press('Escape');
        assert.equal(await p.locator('.appuis path').count(), 0);
      });
  });

  test('match test : deux équipes choisies, changements en direct, aucune sauvegarde', () =>
    ouvrir('#/match-test', { prefs: suivreEcran }, async (p) => {
      p.setDefaultTimeout(20000);
      await p.locator('[name="formation:0"]').selectOption('3-5-2');
      await p.getByRole('button', { name: 'Jouer le match' }).click();
      await lancer(p);
      await p.getByRole('button', { name: 'Tactique' }).click();
      await p.locator('.changements').waitFor();
      await p.keyboard.press('Escape');
      await jouerJusqua(p, 'mi-temps');
      await p.locator('dialog').getByRole('button', { name: 'Reprendre le match' }).click();
      await jouerJusqua(p, 'fin');
      await p.getByRole('heading', { level: 1, name: 'Score final' }).waitFor();
      await aller(p, '#/continuer');
      await p.getByRole('heading', { level: 1 }).waitFor();
      assert.equal(await p.locator('.sauvegarde').count(), 0);
    }));

  test('défi, marché et calendrier : une seule carrière, « inconnu » distinct du refus', () =>
    ouvrir('#/defis/sommets', {}, async (p) => {
      p.setDefaultTimeout(30000);
      await p.locator('[name=nom]').fill('Alex Test');
      await p.getByRole('button', { name: 'Relever le défi' }).dblclick();
      await p.waitForFunction(() => location.hash === '#/carriere/quartier');
      await p.locator('.suivi-defi').waitFor();
      await p.getByRole('button', { name: 'Sauter le tutoriel' }).click();
      await p.locator('dialog[open]').waitFor({ state: 'detached' });
      await aller(p, '#/carriere/tactique');
      await p.locator('.terrain-tactique').waitFor();
      assert.equal(await p.getByText('Composition incomplète').count(), 0, 'un onze est proposé à l’ouverture');
      await aller(p, '#/carriere/transferts');
      await p.locator('.alerte', { hasText: /Le marché ferme|Marché fermé/ }).waitFor();
      const lignes = p.locator('tr[data-joueur]');
      await lignes.first().waitFor();
      assert.ok((await p.locator('tr[data-joueur]', { hasText: 'Inconnu' }).count()) > 0);
      await aller(p, '#/carriere/transferts?interesses=1');
      await p.waitForTimeout(300);
      assert.equal(await p.locator('tr[data-joueur]', { hasText: /Inconnu|Pas intéressé/ }).count(), 0);
      await aller(p, '#/carriere/calendrier');
      await p.locator('.prochain').first().waitFor();
      assert.equal(await p.getByRole('link', { name: 'Jouer', exact: true }).count(), 0, 'pas de match ce jour-là');
      await aller(p, '#/continuer');
      await p.locator('.sauvegarde').first().waitFor();
      assert.equal(await p.locator('.sauvegarde').count(), 1);
    }));

  test(
    'carrière du manager : création complète, entretien, négociation, signature, rechargement',
    { timeout: 120000 },
    () =>
      ouvrir('#/nouvelle', { viewport: { width: 1366, height: 768 } }, async (p) => {
        p.setDefaultTimeout(20000);
        await p.getByRole('button', { name: /Commencer sans club/ }).click();
        await p.getByLabel('Prénom').fill('Jerry');
        await p.getByLabel('Nom', { exact: true }).fill('Compère');
        await p.getByLabel('Date de naissance').fill('1990-03-12');
        await p.getByLabel('Ville de naissance').fill('Jacmel');
        await p.getByLabel('Pays de naissance').selectOption({ label: 'Haïti' });
        await p.getByLabel('Nationalité').selectOption({ label: 'Haïti' });
        await p.getByLabel('Anglais').selectOption({ label: 'Courant' });
        await p.getByLabel('Créole haïtien').selectOption({ label: 'Maternelle' });
        await p.getByLabel('Philosophie').selectOption('offensive');
        await p.locator('.carte-manager', { hasText: 'Intégration rapide : France, Angleterre' }).waitFor();
        await commencer(p);
        await p.getByRole('heading', { level: 1, name: 'Jerry Compère' }).waitFor();
        await aller(p, '#/carriere/professionnel?onglet=parcours');
        await p.locator('.fiche', { hasText: '12 mars 1990, Jacmel' }).waitFor();

        /* sans diplôme, aucun banc : le premier diplôme se paie, puis le calendrier y mène d'un trait */
        await aller(p, '#/carriere/professionnel?onglet=formations');
        await p.getByRole('button', { name: 'Payer : Diplôme C' }).click();
        const oui = p.locator('dialog[open]').getByRole('button').last();
        if (await oui.isVisible().catch(() => false)) await oui.click();
        await p.waitForTimeout(300);
        await p.getByRole('button', { name: 'Avancer plus loin' }).focus();
        await p.keyboard.press('Enter');
        await p.getByRole('menuitem', { name: /Jusqu’au prochain match/ }).waitFor();
        assert.equal(
          await p.getByRole('menuitem', { name: /Jusqu’au prochain match/ }).getAttribute('aria-disabled'),
          'true',
          'sans club, pas de prochain match',
        );
        await p.getByRole('menuitem', { name: /Jusqu’au diplôme/ }).click();
        await p.locator('.avance-arret', { hasText: 'Vous êtes arrivé au 1er octobre 2026' }).waitFor();
        await p.locator('.avance-arret').getByRole('button', { name: 'Rester ici' }).click();
        await aller(p, '#/carriere/emplois');
        const dossier = p.locator('.dossiers a').first();
        await jusqua(p, dossier);
        await dossier.click();
        await p.getByText('Entretien à passer').waitFor();
        const terminer = p.getByRole('button', { name: /^Terminer l’entretien/ });
        assert.equal(await terminer.isDisabled(), true, 'il reste des questions');
        for (const v of ['maintien', 'un', 'effectif', 'equilibre', 'culture'])
          await p.locator(`.dire input[value=${v}]`).check();
        /* recharger au milieu ne perd aucune réponse */
        await p.waitForTimeout(400);
        await p.reload();
        await p.locator('.dire input[value=garder]').check();
        assert.equal(await p.locator('.dire input:checked').count(), 6);
        await terminer.click();
        await p.getByRole('heading', { name: 'Le club réfléchit' }).waitFor();

        await aller(p, '#/carriere/emplois');
        const offre = p.locator('.dossiers a', { hasText: 'Proposition reçue' }).first();
        await jusqua(p, offre);
        await offre.click();
        const salaire = p.locator('[name=salaire]'),
          avant = Number(await salaire.inputValue());
        await salaire.fill(String(avant + 1000));
        await p.getByRole('button', { name: 'Proposer ces conditions' }).click();
        await p.locator('.carte', { hasText: 'Réponse du club à votre demande' }).locator('.puce').first().waitFor();
        await p.getByRole('button', { name: 'Accepter', exact: true }).click();
        await p.locator('dialog').getByRole('button', { name: 'Signer' }).click();
        await p.waitForFunction(() => location.hash === '#/carriere/quartier');
        await p.getByRole('button', { name: 'Sauter le tutoriel' }).click();
        await p.reload();
        await aller(p, '#/carriere/professionnel?onglet=parcours');
        await p.locator('.clubs-diriges .puce', { hasText: 'En poste' }).waitFor();
        assert.equal(await p.locator('.clubs-diriges > li').count(), 1);
        await aller(p, '#/carriere/professionnel');
        const texte = await p.locator('#page').innerText();
        assert.match(texte, /Prélèvements \(30 %/);
        assert.doesNotMatch(texte, /undefined|NaN|\[object/);
      }),
  );

  test('avance : date choisie, arrêt expliqué, reprise après rechargement, abandon', { timeout: 90000 }, () =>
    ouvrir('#/nouvelle', { mobile: true }, async (p) => {
      p.setDefaultTimeout(20000);
      await p.getByRole('button', { name: /Commencer sans club/ }).click();
      await identite(p);
      await commencer(p);
      await p.waitForFunction(() => location.hash === '#/carriere/quartier');
      await aller(p, '#/carriere/professionnel?onglet=formations');
      await p.getByRole('button', { name: 'Payer : Diplôme C' }).click();
      const oui = p.locator('dialog[open]').getByRole('button').last();
      if (await oui.isVisible().catch(() => false)) await oui.click();
      await p.waitForTimeout(300);
      const vers = async (jour) => {
        await p.getByRole('button', { name: 'Avancer plus loin' }).click();
        await p.getByRole('menuitem', { name: /date précise/ }).click();
        await p.getByLabel('Date visée').fill(jour);
        await p.locator('dialog[open]').getByRole('button', { name: 'Avancer' }).click();
      };
      await vers('2026-06-30');
      await p.locator('dialog .erreur-bloc', { hasText: 'passée' }).waitFor();
      await p.keyboard.press('Escape');
      /* le diplôme tombe en route : l'avance s'arrête, garde sa cible et se propose encore après un rechargement */
      await vers('2026-10-20');
      await p.locator('.avance-arret', { hasText: 'Vos formations' }).waitFor();
      assert.equal(await p.locator('.barre-date').getAttribute('datetime'), '2026-10-01');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(400);
      await p.reload();
      await p.locator('.ruban.avance', { hasText: '20 octobre 2026' }).waitFor();
      assert.equal(await p.locator('.barre-date').getAttribute('datetime'), '2026-10-01', 'rien ne repart seul');
      await p.getByRole('button', { name: /^Reprendre/ }).click();
      await p.locator('.avance-arret, .avis.vu').first().waitFor();
      assert.ok((await p.locator('.barre-date').getAttribute('datetime')) > '2026-10-01');
      if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
      const abandonner = p.getByRole('button', { name: 'Abandonner' });
      if (await abandonner.count()) await abandonner.click();
      await p.locator('.ruban.avance').waitFor({ state: 'detached' });
    }),
  );

  test('carrière du manager : formation payée une fois, demande de moyens, démission', { timeout: 120000 }, () =>
    /* toujours le même club modeste : selon le tirage, un sur quatre n'a rien à dégager */
    ouvrir('#/nouvelle', { prefs: () => (Math.random = () => 0.96) }, async (p) => {
      p.setDefaultTimeout(20000);
      await p.getByRole('button', { name: /Un club modeste/ }).click();
      const continuer = p.getByRole('button', { name: /^Continuer avec|^Suivant/ });
      if (!(await p.getByLabel('Prénom').isVisible())) await continuer.click();
      await identite(p);
      await p.locator('.profil', { hasText: 'Manager confirmé' }).click();
      await commencer(p);
      await p.getByRole('button', { name: 'Sauter le tutoriel' }).click();
      await p.locator('dialog[open]').waitFor({ state: 'detached' });

      await aller(p, '#/carriere/professionnel?onglet=situation');
      const solde = async () => {
        await aller(p, '#/carriere/professionnel?onglet=situation');
        const t = await p.locator('.chiffre', { hasText: 'Solde personnel' }).locator('strong').innerText();
        return Number(t.replace(/[^\d,-]/g, '').replace(',', '.'));
      };
      const depart = await solde();
      await aller(p, '#/carriere/professionnel?onglet=formations');
      await p.getByRole('button', { name: 'Payer : Module tactique' }).dblclick();
      const oui = p.locator('dialog[open]').getByRole('button').last();
      if (await oui.isVisible().catch(() => false)) await oui.dblclick().catch(() => {});
      await p.waitForTimeout(400);
      assert.equal(await solde(), depart - 5000, 'un double clic ne paie qu’une fois');

      await aller(p, '#/carriere/finances?onglet=direction');
      await p.getByRole('button', { name: 'Préparer une demande' }).click();
      const d = p.locator('dialog[open]');
      await d.getByLabel('Montant demandé').fill('300000000');
      await d.getByText('hors de portée').waitFor();
      await d.getByLabel('Montant demandé').fill('100000');
      await d.getByText('hors de portée').waitFor({ state: 'detached' });
      await d.getByRole('button', { name: 'Envoyer la demande' }).click();
      await d.waitFor({ state: 'detached' });

      await aller(p, '#/carriere/emplois');
      assert.equal(await p.getByRole('button', { name: /Avancer jusqu/ }).count(), 0, 'réservé au manager libre');

      /* démissionner : le mandat reste dans le parcours, la vie sans club commence */
      await aller(p, '#/carriere/manager?onglet=direction');
      await p.getByRole('button', { name: 'Démissionner' }).click();
      await p.locator('dialog[open]').getByRole('button', { name: 'Démissionner' }).click();
      await p.waitForFunction(() => location.hash === '#/carriere/quartier');
      await aller(p, '#/carriere/emplois');
      await p.getByRole('button', { name: /Avancer jusqu/ }).waitFor();
      await aller(p, '#/carriere/professionnel?onglet=parcours');
      await p.locator('.clubs-diriges .puce', { hasText: 'Démission' }).waitFor();
    }),
  );

  test('premier jour : club choisi, briefing, tutoriel repris après rechargement, tactique rendue', () =>
    ouvrir('#/nouvelle', {}, async (p) => {
      p.setDefaultTimeout(20000);
      await p.getByRole('button', { name: /^France/ }).click();
      await p.getByRole('button', { name: 'Suivant' }).click();
      const club = p.getByRole('button', { name: /Paris Saint-Germain/ }).first();
      await club.click();
      assert.equal(await club.getAttribute('aria-pressed'), 'true');
      await p.getByText('Club sélectionné').first().waitFor();
      await p.getByRole('button', { name: /^Continuer avec Paris/ }).click();
      await identite(p);
      await commencer(p);
      const d = p.locator('dialog[open]');
      await d.getByText('Formation', { exact: true }).first().click();
      await d
        .getByText(/conseill|recommand/i)
        .first()
        .waitFor();
      await d.getByRole('button', { name: 'Commencer le tutoriel' }).click();
      const aide = p.locator('.tuto-carte, .tutoriel').first();
      await aide.waitFor();
      const etape = await aide.locator('h2, h3, b').first().innerText();
      await p.reload();
      await aide.waitFor();
      assert.equal(await aide.locator('h2, h3, b').first().innerText(), etape);
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
      await aide
        .getByRole('button', { name: /Quitter/ })
        .first()
        .click();
      await aide.waitFor({ state: 'detached' });
    }));

  test('sélectionneur : carrière créée, écrans adaptés au poste, liste proposée par l’adjoint, petit mobile', () =>
    ouvrir('#/nouvelle', {}, async (p) => {
      p.setDefaultTimeout(30000);
      await p.getByText('Une sélection nationale').click();
      await identite(p);
      const nation = p.locator('[name=nation]');
      /* sans diplôme, aucune fédération n'est ouverte */
      assert.equal(await nation.locator('option').count(), 1);
      await p.locator('[name=diplome]').selectOption('A');
      await nation.selectOption('HAI');
      await commencer(p);
      await p.getByRole('heading', { name: 'Haïti', level: 1 }).waitFor();
      const menu = p.locator('.menu, nav').first();
      await menu.getByRole('link', { name: 'Ma sélection' }).waitFor();
      assert.equal(await menu.getByRole('link', { name: 'Transferts' }).count(), 0);
      assert.equal(await menu.getByRole('link', { name: 'Finances' }).count(), 0);
      await p.setViewportSize({ width: 320, height: 640 });
      for (const [h, titre] of [
        ['selection?onglet=liste', 'Haïti'],
        ['selections', 'Sélections'],
        ['selections?onglet=mondial', 'Sélections'],
        ['selections/FRA', 'France'],
        ['emplois', 'Emplois'],
        ['calendrier', 'Calendrier'],
        ['tactique', 'Tactique'],
      ]) {
        await aller(p, `#/carriere/${h}`);
        await p.getByRole('heading', { name: titre, level: 1 }).waitFor();
        await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
        if (/^selection/.test(h))
          assert.deepEqual(await p.evaluate(controler), { contraste: [], sansNom: [], largeur: 0 }, h);
      }
    }));

  test('match test : pays, division, puis équipe', () =>
    ouvrir('#/match-test', {}, async (p) => {
      p.setDefaultTimeout(20000);
      const camp = p.locator('.choix-equipe').first();
      await camp.getByRole('button', { name: /Pays/ }).click();
      await p
        .getByRole('group', { name: 'Pays' })
        .getByRole('button', { name: /Angleterre/ })
        .click();
      await p
        .getByRole('group', { name: 'Division' })
        .getByRole('button', { name: /Premier League/ })
        .click();
      await p.getByRole('group', { name: 'Équipe' }).getByRole('button', { name: 'Arsenal' }).click();
      await camp.getByRole('button', { name: /Équipe\s*Arsenal/ }).waitFor();
    }));

  test('négociation : offre avec bonus, pause, reprise, retrait, puis budget salarial', () =>
    ouvrir('#/nouvelle', {}, async (p) => {
      p.setDefaultTimeout(20000);
      await p.getByRole('button', { name: /^France/ }).click();
      await p.getByRole('button', { name: 'Suivant' }).click();
      await p.getByRole('button', { name: /Paris Saint-Germain/ }).click();
      await p.getByRole('button', { name: /^Continuer avec/ }).click();
      await identite(p);
      await commencer(p);
      await p.getByRole('button', { name: 'Sauter le tutoriel' }).click();
      await p.getByRole('heading', { level: 1, name: 'Paris Saint-Germain' }).waitFor();
      await aller(p, '#/carriere/proposer/P00001582');
      await p.locator('[name=offreMontant]').fill('60000000');
      await p.getByText('Bonus et clauses').click();
      await p.locator('[name=clause-buts]').fill('5000000');
      await p.locator('[name=revente]').fill('99');
      await p.getByRole('button', { name: 'Proposer', exact: true }).click();
      await p.getByText('nombre entier de 0 à 40').waitFor();
      await p.locator('[name=revente]').fill('10');
      await p.getByRole('button', { name: 'Proposer', exact: true }).click();
      await p.locator('dialog .btn.fort').dblclick();
      await p.locator('.nego-tete').waitFor();
      await p.getByText('après 15 buts marqués').first().waitFor();
      assert.equal(await p.locator('.fil-offre li').count(), 1, 'un double appui n’envoie qu’une offre');
      if (process.env.CAPTURES) await p.screenshot({ path: `${process.env.CAPTURES}/offre.png`, fullPage: true });
      await p.getByRole('button', { name: 'Mettre en pause' }).click();
      await p.getByRole('button', { name: 'Reprendre la discussion' }).click();
      await p.getByRole('button', { name: 'Se retirer' }).click();
      await p.locator('dialog').getByRole('button', { name: 'Se retirer' }).click();
      await p.getByRole('button', { name: 'Se retirer' }).waitFor({ state: 'detached' });
      await aller(p, '#/carriere/finances');
      await p.getByRole('button', { name: 'Transférer du budget' }).click();
      await p.locator('[name=somme]').fill('1000000');
      await p.locator('dialog').getByRole('button', { name: 'Valider' }).click();
      await p.getByText(/ajoutés au budget salarial/).waitFor();
      await p.setViewportSize({ width: 320, height: 720 });
      if (process.env.CAPTURES) await p.screenshot({ path: `${process.env.CAPTURES}/finances.png`, fullPage: true });
      await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
    }));

  describe('carrière de novembre', () => {
    let sauvegarde;
    before(async () => {
      sauvegarde = (
        await promisify(execFile)(process.execPath, [fileURLToPath(new URL('./carrierePrete.js', import.meta.url))], {
          maxBuffer: 64e6,
        })
      ).stdout;
    });
    const photo = (p, nom) => process.env.CAPTURES && p.screenshot({ path: `${process.env.CAPTURES}/${nom}.png` });
    const reprendre = async (p) => {
      p.setDefaultTimeout(20000);
      await p.evaluate(async (t) => {
        const { importer } = await import('/src/interface/noyau/sauvegardes.js');
        importer(t);
      }, sauvegarde);
      await aller(p, '#/continuer');
      await p.locator('[data-a=reprendre]').first().click();
      await p.locator('.coquille').waitFor();
    };
    const convocation = (p) => p.locator('dialog.evenement-fenetre', { hasText: 'La direction vous convoque' });
    const repondre = async (p) => {
      await convocation(p).getByRole('button', { name: 'Présenter un plan précis' }).click();
      await convocation(p).waitFor({ state: 'detached' });
    };
    const jour = (p) => p.locator('.barre-date').getAttribute('datetime');

    test('la convocation bloque le calendrier, ne se rouvre pas seule, puis Espace continue', { timeout: 90000 }, () =>
      ouvrir('#/menu', {}, async (p) => {
        await reprendre(p);
        await convocation(p).waitFor();
        await photo(p, 'convocation');
        await p.keyboard.press('Escape');
        await convocation(p).waitFor({ state: 'detached' });
        const avant = await jour(p);
        await aller(p, '#/carriere/effectif');
        await p.locator('tbody tr').first().waitFor();
        assert.equal(await p.locator('dialog').count(), 0, 'une fenêtre vue ne revient pas');
        await p.evaluate(() => document.activeElement?.blur());
        await p.keyboard.press('Space');
        /* Espace mène droit à ce qui bloque */
        await p.getByRole('heading', { level: 1, name: 'Messagerie' }).waitFor();
        assert.equal(await jour(p), avant, 'la décision bloque toujours');
        await p.locator('.decision').getByRole('button', { name: 'Présenter un plan précis' }).click();
        await p.locator('dialog').getByRole('button', { name: 'Présenter un plan précis' }).click();
        await p.getByText('Décision prise').waitFor();

        /* dans un champ, sur un bouton, dans un menu : Espace garde son sens */
        await aller(p, '#/carriere/effectif');
        const champ = p.locator('input[type=search]').first();
        await champ.click();
        await p.keyboard.press('Space');
        assert.equal(await champ.inputValue(), ' ');
        await champ.fill('');
        await p.locator('tbody tr').first().click({ button: 'right' });
        await p.locator('.menu-contexte').waitFor();
        await p.keyboard.press('Escape');
        assert.equal(await jour(p), avant);

        /* une touche maintenue ne compte qu'une fois */
        await p.evaluate(() => {
          document.activeElement?.blur();
          const e = (repeat) => new KeyboardEvent('keydown', { key: ' ', repeat, bubbles: true, cancelable: true });
          document.body.dispatchEvent(e(true));
        });
        assert.equal(await jour(p), avant);
        await p.keyboard.press('Space');
        /* un journaliste attend encore : la fenêtre s'ouvre, X refuse, puis Espace reprend */
        const attente = p.locator('dialog.attente-decision');
        for (
          let k = 0;
          k < 4 &&
          (await attente.waitFor({ timeout: 2500 }).then(
            () => true,
            () => false,
          ));
          k++
        ) {
          assert.equal(await jour(p), avant, 'le calendrier attend');
          await p.keyboard.press('x');
          await attente.waitFor({ state: 'detached' });
          await p.keyboard.press('Space');
        }
        await p.waitForFunction(
          (d) =>
            document.querySelector('.barre-date').getAttribute('datetime') !== d || location.hash.includes('/match/'),
          avant,
        );
      }),
    );

    test('menu du joueur : consigne, remplacement prévu, échange, puis tout se relit', { timeout: 90000 }, () =>
      ouvrir('#/menu', {}, async (p) => {
        await reprendre(p);
        await repondre(p);
        await aller(p, '#/carriere/tactique');
        const menu = p.locator('.menu-contexte'),
          pion = p.locator('.pion[data-place="xi:6"]');
        const choisir = async (nom) => {
          await pion.click({ button: 'right' });
          await menu.getByRole('menuitem', { name: nom }).click();
          await p.locator('dialog').waitFor();
        };
        await pion.click({ button: 'right' });
        assert.deepEqual(
          await menu.locator('[role=group]').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label'))),
          ['Profil', 'Sportif', 'Interactions', 'Contrat', 'Transfert', 'Suivi'],
        );
        await photo(p, 'menu-joueur');
        await p.keyboard.press('Escape');
        await choisir('Rôle et consigne individuelle');
        await p.locator('dialog select').selectOption({ index: 1 });
        await p.locator('dialog').getByRole('button', { name: 'Enregistrer' }).click();
        await p.locator('.plans-joueurs li').first().waitFor();
        await choisir('Prévoir son remplacement');
        await p.locator('dialog').getByRole('button', { name: 'Prévoir', exact: true }).click();
        await p.locator('.plans-joueurs li').nth(1).waitFor();
        await photo(p, 'consigne-individuelle');
        await choisir('Discuter');
        await p.locator('dialog').getByRole('button', { name: 'Le féliciter' }).click();
        await p.locator('dialog').getByRole('button', { name: 'Fermer' }).last().click();
        await pion.click({ button: 'right' });
        assert.match(
          await menu.getByRole('menuitem', { name: /Féliciter/ }).innerText(),
          /Vous lui avez parlé récemment/,
        );
        await p.keyboard.press('Escape');
        await p.locator('[data-a=retirerPrevu]').click();
        await p.waitForFunction(() => document.querySelectorAll('.plans-joueurs li').length === 1);
      }),
    );

    test('au doigt : le bouton « Actions » ouvre le même menu, et l’entretien se joue', { timeout: 90000 }, () =>
      ouvrir('#/menu', { mobile: true }, async (p) => {
        await reprendre(p);
        await repondre(p);
        await aller(p, '#/carriere/effectif');
        await p.locator('[data-a=menuJoueur]').first().tap();
        const menu = p.locator('.menu-contexte');
        await menu.getByRole('menuitem', { name: 'Discuter' }).waitFor();
        await photo(p, 'menu-joueur-mobile');
        assert.ok(await menu.evaluate((x) => x.getBoundingClientRect().right <= innerWidth));
        await p.keyboard.press('Escape');
        await aller(p, '#/carriere/presse');
        await p.getByRole('link', { name: 'Ouvrir l’entretien' }).click();
        await p.getByRole('button', { name: 'Répondre à la presse' }).click();
        let vues = 0;
        for (; vues < 12; vues++) {
          await p.locator('.reponse').or(p.getByText('Entretien terminé')).first().waitFor();
          if (!(await p.locator('.reponse').count())) break;
          const q = await p.locator('#question').innerText();
          if (!vues) await photo(p, 'interview-mobile');
          await p.locator('.reponse').first().click();
          await p.waitForFunction((t) => document.querySelector('#question').innerText !== t, q);
        }
        assert.ok(vues >= 3, `${vues} questions`);
        await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
      }),
    );
  });

  test(
    'Ballon d’or : nommés, cérémonie pas à pas, reprise, classement et éditions passées',
    { timeout: 120000 },
    async () => {
      /* une vraie saison, jouée dans un autre processus pour ne pas figer les autres parcours */
      const { stdout: sauvegarde } = await promisify(execFile)(
        process.execPath,
        [fileURLToPath(new URL('./saisonPrete.js', import.meta.url))],
        { maxBuffer: 64e6 },
      );
      await ouvrir('#/menu', {}, async (p) => {
        p.setDefaultTimeout(30000);
        const photo = (nom) =>
          process.env.CAPTURES && p.screenshot({ path: `${process.env.CAPTURES}/${nom}.png`, fullPage: true });
        await p.evaluate(async (t) => {
          const { importer } = await import('/src/interface/noyau/sauvegardes.js');
          importer(t);
        }, sauvegarde);
        await aller(p, '#/continuer');
        await p
          .getByRole('button', { name: /Continuer|Reprendre|Ouvrir/ })
          .first()
          .click();
        await p.locator('.coquille').waitFor();
        await aller(p, '#/carriere/monde');
        await p.locator('.bo-bandeau').click();
        assert.equal(await p.locator('.bo-nommes li').count(), 30);
        assert.equal(await p.locator('.bo-rang').count(), 0);
        const noms = (await p.locator('.bo-nommes li b').allInnerTexts()).map((x) => x.trim());
        assert.deepEqual(
          noms,
          [...noms].sort((a, b) => a.localeCompare(b, 'fr')),
        );
        await photo('ballon-or-nommes');
        await aller(p, '#/carriere/ballon-dor/2026/ceremonie');
        await p.locator('.bo-nommes').waitFor();
        /* le temps avance jusqu'à la cérémonie */
        await p.evaluate(async () => {
          const { carriereOuverte } = await import('/src/interface/noyau/session.js');
          const s = carriereOuverte();
          while (s.monde.date < '2027-10-26') {
            const x = s.matchDuJour;
            if (x) s.monde.simuler(x);
            s.monde.jour();
          }
          s.synchroniser();
          s.garder();
        });
        await aller(p, '#/carriere/ballon-dor');
        await p.getByRole('link', { name: 'Voir la cérémonie' }).click();
        const suivant = p.getByRole('button', { name: 'Continuer', exact: true }).last();
        await p.getByText('Excellence individuelle').waitFor();
        await photo('ballon-or-ouverture');
        await suivant.click();
        await p.getByRole('heading', { name: 'De la 30e à la 26e place' }).waitFor();
        assert.equal(await p.locator('.bo-rang').count(), 5);
        await p.keyboard.press('ArrowRight');
        await p.getByRole('heading', { name: 'De la 25e à la 21e place' }).waitFor();
        assert.equal(await p.locator('.bo-rang').count(), 10);
        /* rechargement au milieu : même étape */
        await p.evaluate(async () => (await import('/src/interface/noyau/stockage.js')).ecrituresFinies());
        await p.reload();
        await p.getByRole('heading', { name: 'De la 25e à la 21e place' }).waitFor();
        for (const t of [
          'De la 20e à la 16e place',
          'De la 15e à la 11e place',
          ...[10, 9, 8, 7, 6, 5, 4].map((n) => `${n}e place`),
        ]) {
          await suivant.click();
          await p.getByRole('heading', { name: t, exact: true }).waitFor();
        }
        assert.equal(await p.locator('.bo-rang').count(), 27);
        await photo('ballon-or-rangs');
        assert.equal(await p.getByRole('link', { name: 'Voir le classement intégral' }).count(), 0);
        await suivant.click();
        await p.getByRole('heading', { name: 'IL N’EN RESTE QUE TROIS' }).waitFor();
        assert.equal(await p.locator('.bo-finaliste').count(), 3);
        assert.doesNotMatch(await p.locator('.bo-scene').innerText(), /points|1er/);
        await photo('ballon-or-trois');
        await suivant.click();
        const laureat = (await p.locator('.bo-remise h1').innerText()).trim();
        await photo('ballon-or-laureat');
        await p.getByRole('button', { name: 'Précédent', exact: true }).click();
        await p.getByRole('heading', { name: 'IL N’EN RESTE QUE TROIS' }).waitFor();
        await suivant.click();
        await suivant.click();
        await p.getByRole('heading', { name: 'Le podium' }).waitFor();
        await p.getByRole('link', { name: 'Voir le classement intégral' }).click();
        assert.equal(await p.locator('.bo-rang').count(), 30);
        assert.equal((await p.locator('.bo-rang b').first().innerText()).trim(), laureat);
        await photo('ballon-or-classement');
        for (const largeur of [390, 320]) {
          await p.setViewportSize({ width: largeur, height: 760 });
          await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
          await photo(`ballon-or-${largeur}`);
        }
        await aller(p, '#/carriere/ballon-dor/2026/ceremonie?etape=13');
        await p.locator('.bo-remise').waitFor();
        await p.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
        await photo('ballon-or-320-laureat');
        await aller(p, '#/carriere/ballon-dor/2025');
        await p.getByText('Lauréat de la saison 2025-2026').waitFor();
        await aller(p, '#/carriere/palmares?onglet=prix');
        assert.equal(await p.locator('.vitrine .titre-gagne').count(), 2);
        await aller(p, '#/carriere/monde');
        await p.getByText(`${laureat} remporte le Ballon d’or`).first().waitFor();
      });
    },
  );

  test('base illisible : le jeu le dit et permet de réessayer', async () => {
    const contexte = await navigateur.newContext(),
      p = await contexte.newPage();
    try {
      await p.route(/clubs\.json/, (r) => r.abort());
      await p.goto(base + '#/nouvelle');
      await p.getByText('n’ont pas pu être chargés').waitFor();
      await p.unroute(/clubs\.json/);
      await p.getByRole('button', { name: 'Réessayer' }).click();
      await p.getByRole('heading', { name: 'Où voulez-vous entraîner ?' }).waitFor();
    } finally {
      await contexte.close();
    }
  });

  test('match amical : choisir deux clubs de la base', () =>
    ouvrir('#/amical', { prefs: suivreEcran }, async (p) => {
      await p.getByRole('link', { name: 'Entrer sur le terrain' }).click();
      const jeu = p.frameLocator('iframe');
      await jeu.locator('#equipes').click();
      const [dom, ext] = [jeu.locator('fieldset').nth(0), jeu.locator('fieldset').nth(1)];
      await dom.locator('select').first().selectOption('L00005');
      await dom.locator('select').nth(1).selectOption('C000100');
      await ext.locator('select').first().selectOption('L00005');
      await ext.locator('select').nth(1).selectOption('C000096');
      await jeu.getByRole('button', { name: 'Valider' }).click();
      await p.locator('.direct-noms', { hasText: 'Paris Saint-Germain – Marseille' }).waitFor();
      await jeu.locator('#lancer').click();
      await jouerJusqua(p, 'mi-temps');
      await p.locator('dialog').getByRole('button', { name: 'Reprendre le match' }).click();
      await jouerJusqua(p, 'fin');
      await p.getByRole('heading', { name: 'Score final' }).waitFor();
      await p.locator('.tableau-score', { hasText: 'Marseille' }).waitFor();
    }));

  test('match amical : le direct, la mi-temps, le score final', () =>
    ouvrir('#/amical', { prefs: suivreEcran }, async (p) => {
      await p.getByRole('link', { name: 'Entrer sur le terrain' }).click();
      const jeu = p.frameLocator('iframe');
      await jeu.locator('#lancer').click();
      await p.getByRole('button', { name: 'Statistiques' }).click();
      await p.locator('.direct-panneau .duels').waitFor();
      await jouerJusqua(p, 'mi-temps');
      const d = p.locator('dialog');
      await d.getByRole('heading', { name: 'Mi-temps' }).waitFor();
      await d.getByRole('button', { name: 'Statistiques' }).click();
      await d.getByRole('button', { name: 'Reprendre le match' }).click();
      await jouerJusqua(p, 'fin');
      await p.getByRole('heading', { name: 'Score final' }).waitFor();
      await p.getByRole('link', { name: 'Rapport complet' }).click();
      for (const o of ['Joueurs', 'Statistiques', 'Événements']) await p.getByRole('tab', { name: o }).click();
      assert.equal(await p.getByRole('button', { name: /temps forts/i }).count(), 0);
    }));

  test('jour de match de l’aperçu : composition, direct, résultat enregistré une seule fois', () =>
    ouvrir('#/apercu/quartier', { prefs: suivreEcran }, async (p) => {
      await p.locator('[data-a-change=scenario]').selectOption('debut');
      const continuer = p.locator('.btn.continuer');
      await p.waitForFunction(() => document.querySelector('.barre-date').innerText.includes('2026'));
      for (let k = 0; k < 40 && !/\/match\//.test(chemin(p)); k++) {
        if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
        await continuer.click();
        await p.waitForFunction(() => !document.querySelector('.continuer.charge'));
        await p.waitForTimeout(60);
      }
      await p.getByRole('link', { name: 'Entrer sur le terrain' }).click();
      await lancer(p);
      await jouerJusqua(p, 'mi-temps');
      await p.locator('dialog').getByRole('button', { name: 'Reprendre le match' }).click();
      await jouerJusqua(p, 'fin');
      await p.getByRole('heading', { level: 1, name: /Victoire|Match nul|Défaite/ }).waitFor();
      const final = chemin(p);
      await p.evaluate((x) => (location.hash = x), final.replace('final', 'direct'));
      await p.waitForFunction(() => location.hash.includes('/rapport/'));
      assert.equal(await p.locator('iframe').count(), 0, 'un match joué ne se rejoue pas');
    }));

  test('erreurs : adresse inconnue et carrière absente', () =>
    ouvrir('#/apercu/joueur/inconnu', {}, async (p) => {
      await p.getByRole('heading', { name: 'Page introuvable' }).waitFor();
      await aller(p, '#/apercu/nimporte');
      await p.getByRole('heading', { name: 'Page introuvable' }).waitFor();
      await p.evaluate(() => (location.hash = '#/carriere/quartier'));
      await p.getByRole('heading', { name: 'Continuer une carrière' }).waitFor();
    }));

  test('contraste, noms accessibles et débordements, en ordinateur, en mobile et en thème sombre', async () => {
    for (const [mobile, theme] of [
      [false, 'clair'],
      [true, 'clair'],
      [false, 'sombre'],
    ])
      await ouvrir('#/menu', { mobile, prefs: preferer({ theme }) }, async (p) => {
        assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), theme);
        for (const r of ['menu', 'nouvelle', 'parametres', ...RUBRIQUES.map((x) => `apercu/${x}`), 'apercu/etats']) {
          await aller(p, `#/${r}`);
          await p.locator('h1').first().waitFor();
          const x = await p.evaluate(controler);
          assert.deepEqual(
            x,
            { contraste: [], sansNom: [], largeur: 0 },
            `${r}${mobile ? ' (mobile)' : ''} (${theme})`,
          );
        }
      });
  });

  test('mouvement réduit : aucune animation ne dure', () =>
    ouvrir('#/apercu/quartier', {}, async (p) => {
      const longues = await p.evaluate(
        () => document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime > 50).length,
      );
      assert.equal(longues, 0);
    }));
});

/** Garde une référence à l'écran de match pour faire défiler le temps plus vite que l'horloge. */
function suivreEcran() {
  let v;
  Object.defineProperty(window, 'fm509Match', {
    configurable: true,
    get: () => v,
    set(x) {
      const pret = x.pret;
      v = { ...x, pret: (e) => ((window.ecranTest = e), pret(e)) };
    },
  });
}
/** Donne le coup d'envoi une fois l'écran de match prêt. */
async function lancer(p) {
  await p.waitForFunction(() => window.ecranTest);
  await p.frameLocator('iframe').locator('#lancer').click();
}
const jouerJusqua = (p, moment) =>
  p.evaluate((quoi) => {
    const m = window.ecranTest.match;
    for (let k = 0; k < 60000; k++) {
      if (m.phase === 'end' || (quoi === 'mi-temps' && m.phase === 'half')) return;
      m.step();
    }
  }, moment);

/** Contraste AA du texte visible, boutons sans nom, largeur en trop. */
function controler() {
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const lire = (t) => (t.match(/[\d.]+/g) || []).map(Number);
  const contraste = new Set();
  const marche = document.createTreeWalker(document.querySelector('#jeu'), NodeFilter.SHOW_TEXT);
  for (let n; (n = marche.nextNode());) {
    const e = n.parentElement;
    if (
      !n.data.trim() ||
      e.closest('svg, :disabled, [aria-disabled=true], .invisible, .evitement, option') ||
      !e.checkVisibility()
    )
      continue;
    let fond = null;
    for (let x = e; x && !fond; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (s.backgroundImage.includes('gradient')) {
        /* Dans un dégradé, on retient la couleur la moins favorable. */
        const l = [...s.backgroundImage.matchAll(/rgba?\([^)]+\)/g)]
          .map((c) => lire(c[0]))
          .filter((c) => (c[3] ?? 1) > 0.9);
        const t = lum(lire(getComputedStyle(e).color));
        fond = l.sort((a, b) => Math.abs(lum(a) - t) - Math.abs(lum(b) - t))[0] || null;
      } else {
        const c = lire(s.backgroundColor);
        if ((c[3] ?? 1) > 0.85) fond = c;
      }
    }
    const s = getComputedStyle(e),
      a = lum(lire(s.color)),
      b = lum(fond || [255, 255, 255]),
      r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      taille = parseFloat(s.fontSize),
      grand = taille >= 24 || (taille >= 18.6 && +s.fontWeight >= 700);
    if (r < (grand ? 3 : 4.5))
      contraste.add(`${e.className || e.tagName}: ${n.data.trim().slice(0, 20)} ${r.toFixed(2)}`);
  }
  const sansNom = [...document.querySelectorAll('#jeu button, #jeu a, #jeu input, #jeu select')]
    .filter((e) => e.checkVisibility())
    .filter(
      (e) =>
        !(
          e.getAttribute('aria-label') ||
          e.title ||
          e.textContent.trim() ||
          e.labels?.length ||
          e.querySelector('[aria-label], title')
        ),
    )
    .map((e) => e.outerHTML.slice(0, 80));
  const d = document.documentElement;
  return { contraste: [...contraste], sansNom, largeur: Math.max(0, d.scrollWidth - d.clientWidth) };
}
