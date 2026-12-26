/**
 * `npm run data:report` : écrit dans docs/base-de-donnees/ le rapport de couverture, le registre des sources et le
 * dictionnaire des données, à partir de la base publiée et des schémas.
 */
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { CATEGORIES } from '../../src/donnees/schemas/commun.js';
import { SCHEMAS } from '../../src/donnees/schemas/index.js';
import { ouvrirBase } from '../../src/donnees/services/lecteurNode.js';
import { DOSSIER_BASE, lister, relire } from '../base/fichiers.js';
import { options } from '../base/options.js';
import { DATE_EVALUATION, SOURCES } from '../importation/sources.js';
import { PROVENANCES } from '../importation/provenances.js';
import { controler } from '../validation/controler.js';
import { ESSENTIELS, POIDS_COMPLETUDE, mesurer } from './mesurer.js';

const o = options(),
  dossier = o.dossier ?? DOSSIER_BASE,
  docs = o.sortie ?? fileURLToPath(new URL('../../docs/base-de-donnees/', import.meta.url));
const pc = (x, n = 0) => `${(100 * x).toFixed(n).replace('.', ',')} %`,
  nb = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ' '),
  mo = (x) => `${(x / 1e6).toFixed(1).replace('.', ',')} Mo`,
  tableau = (entetes, lignes) =>
    [entetes, entetes.map((_, i) => (i ? '---:' : '---')), ...lignes].map((l) => `| ${l.join(' | ')} |`).join('\n'),
  texte = (s) => String(s).replaceAll('|', '\\|');

const base = await relire(dossier);
if (!base) throw new Error(`Aucune base dans ${dossier}`);
const m = mesurer(base),
  { erreurs, alertes } = controler(base);

/* taille et temps de chargement */
let brut = 0,
  gz = 0;
for (const c of await lister(dossier)) {
  const t = await readFile(join(dossier, c));
  if (c.startsWith('registres/')) continue;
  brut += t.length;
  gz += gzipSync(t).length;
}
const chrono = async (f) => {
  const t = performance.now(),
    r = await f();
  return [r, performance.now() - t];
};
const mesures = [];
for (let i = 0; i < 5; i++) {
  const [b, ouverture] = await chrono(() => ouvrirBase(dossier)),
    premier = [...b.editions.keys()][0],
    [, championnat] = await chrono(() => b.chargerChampionnat(premier)),
    [, recherche] = await chrono(() => b.rechercher('martinez')),
    [, tout] = await chrono(() => Promise.all([...b.editions.keys()].map((l) => b.chargerChampionnat(l))));
  mesures.push({ ouverture, championnat, recherche, tout });
}
const mediane = (k) => mesures.map((x) => x[k]).sort((a, b) => a - b)[2];

const S = ['verified', 'calculated', 'estimated', 'simulated', 'unknown'],
  NOMS = { verified: 'Vérifié', calculated: 'Calculé', estimated: 'Estimé', simulated: 'Simulé', unknown: 'Inconnu' },
  TYPES = {
    joueur: 'Joueurs',
    contrat: 'Contrats',
    club: 'Clubs',
    entraineur: 'Entraîneurs',
    stade: 'Stades',
    total: 'Total',
  };
const dates = {};
for (const l of [base.joueurs, base.clubs, base.entraineurs, base.stades])
  for (const x of l)
    for (const s of x.metadonnees.sources)
      dates[s] = [
        dates[s]?.[0] && dates[s][0] < x.metadonnees.dateActualisation ? dates[s][0] : x.metadonnees.dateActualisation,
        dates[s]?.[1] > x.metadonnees.dateActualisation ? dates[s][1] : x.metadonnees.dateActualisation,
      ];

const couverture = `# Rapport de couverture et de qualité

Généré par \`npm run data:report\` à partir de la base ${base.manifeste.versionDonnees} (saison ${base.manifeste.saison}, situation au ${base.manifeste.dateReference}). Ne pas modifier à la main.

## Par championnat

${tableau(
  ['Championnat', 'Clubs', 'Joueurs', 'Entraîneurs', 'Complétude'],
  [...m.championnats, m.total].map((l) => [
    l.nom === 'Total' ? '**Total**' : l.nom,
    l.clubs,
    nb(l.joueurs),
    l.entraineurs,
    pc(l.completude),
  ]),
)}

S'y ajoutent ${nb(m.volumes.horsPerimetre)} joueurs prêtés à des clubs hors périmètre ou partis, et ${nb(m.volumes.clubsCites)} clubs cités dans les parcours.

**Calcul de la complétude.** Part des informations réelles essentielles connues : ${Object.keys(ESSENTIELS.joueur).length} par joueur (${pc(POIDS_COMPLETUDE.joueur)} du total), ${Object.keys(ESSENTIELS.club).length} par club (${pc(POIDS_COMPLETUDE.club)}), ${Object.keys(ESSENTIELS.entraineur).length} par entraîneur (${pc(POIDS_COMPLETUDE.entraineur)}), listées ci-dessous. Chaque information compte autant. Les estimations, les valeurs simulées et les postes supposés ne comptent pas.

## Informations essentielles

${Object.entries({ joueur: 'Joueurs', club: 'Clubs', entraineur: 'Entraîneurs' })
  .map(
    ([t, nom]) =>
      `### ${nom}\n\n${tableau(
        [nom, 'Total', ...m.championnats.map((c) => c.nom)],
        Object.keys(ESSENTIELS[t]).map((k) => [
          k,
          pc(m.total.couverture[t][k]),
          ...m.championnats.map((c) => pc(c.couverture[t][k])),
        ]),
      )}`,
  )
  .join('\n\n')}

## Fiabilité des champs

Part de chaque statut parmi tous les champs prévus par les schémas, identifiants et métadonnées exclus. « Inconnu » vaut \`null\` : rien n'a été inventé pour le remplir.

${tableau(
  ['Fiches', ...S.map((s) => NOMS[s])],
  Object.entries(TYPES).map(([t, nom]) => {
    const x = m.statuts[t],
      n = S.reduce((s, k) => s + x[k], 0);
    return [nom, ...S.map((k) => pc(x[k] / n, 1))];
  }),
)}

## Couverture demandée

${tableau(
  ['Information', 'Joueurs couverts'],
  Object.entries(m.parts).map(([k, v]) => [k, pc(v)]),
)}

Volumes : ${nb(m.volumes.transferts)} transferts et prêts (${nb(m.volumes.indemnites)} avec indemnité), ${nb(m.volumes.lignesStatistiques)} lignes de statistiques, ${nb(m.volumes.pretes)} joueurs en prêt. Niveaux estimés de ${m.niveaux.min} à ${m.niveaux.max}, médiane ${m.niveaux.mediane}.

## Actualisation

${tableau(
  ['Source', 'Première collecte', 'Dernière collecte'],
  Object.entries(dates).map(([s, [a, z]]) => [s, a, z]),
)}

Classements arrêtés entre le ${
  base.editions
    .map((e) => e.classement?.date)
    .filter(Boolean)
    .sort()[0]
} et le ${base.editions
  .map((e) => e.classement?.date)
  .filter(Boolean)
  .sort()
  .at(-1)}.

## Taille et rapidité

- Base lisible par le jeu : ${mo(brut)}, ${mo(gz)} une fois compressée. Au démarrage, seuls le manifeste, les championnats et les clubs sont lus.
- Sous Node, médiane de cinq mesures : ouverture ${mediane('ouverture').toFixed(0)} ms, un championnat ${mediane('championnat').toFixed(0)} ms, recherche d'un nom ${mediane('recherche').toFixed(0)} ms, dix championnats ${mediane('tout').toFixed(0)} ms.

## Contrôles

${erreurs.length} erreur, ${alertes.length} alertes.${
  alertes.length
    ? `\n\n${alertes
        .slice(0, 60)
        .map((x) => `- ${x}`)
        .join('\n')}`
    : ''
}
`;

const sources = `# Registre des sources et des licences

Généré par \`npm run data:report\`. Évaluation du ${DATE_EVALUATION}. Aucune source payante, aucune clé d'accès.

## Sources utilisées

${SOURCES.filter((s) => s.utilisee)
  .map(fiche)
  .join('\n\n')}

## Sources écartées

${SOURCES.filter((s) => !s.utilisee)
  .map(fiche)
  .join('\n\n')}

## Codes de provenance

Chaque champ réel d'une fiche porte l'un de ces codes dans \`metadonnees.provenance\`.

${tableau(
  ['Code', 'Source', 'Statut', 'Confiance', 'Méthode'],
  Object.entries(PROVENANCES).map(([c, p]) => [`\`${c}\``, p.source, p.statut, p.confiance, texte(p.methode)]),
)}

La confiance est un ordre de grandeur fixé par le projet, pas une mesure statistique.
`;
function fiche(s) {
  const l = {
    Couverture: s.couverture,
    Saisons: s.saisons,
    Actualisation: s.actualisation,
    Champs: s.champs,
    Fiabilité: s.fiabilite,
    Limites: s.limites,
    Conditions: s.conditions,
    Redistribution: s.redistribution,
    Coût: s.cout === 0 ? 'gratuit' : s.cout,
    ...(s.raison ? { 'Raison du rejet': s.raison } : {}),
  };
  return `### ${s.nom}\n\n<${s.url}>\n\n${Object.entries(l)
    .map(([k, v]) => `- **${k}** : ${v}`)
    .join(
      '\n',
    )}${s.references ? `\n- **Textes consultés** :\n${s.references.map((r) => `  - <${r}>`).join('\n')}` : ''}`;
}

const dictionnaire = `# Dictionnaire des données

Généré par \`npm run data:report\` à partir de \`src/donnees/schemas/\`. Un champ inconnu vaut \`null\`. Les montants sont des entiers en centimes de la devise indiquée. Les notes vont de 0 à 100.

${Object.entries(CATEGORIES)
  .map(([k, d]) => `- \`${k}\` : ${d}`)
  .join('\n')}

${Object.entries(SCHEMAS)
  .map(
    ([nom, s]) =>
      `## ${nom} (${Object.keys(s.champs).length} champs)\n\n| Champ | Type | Statut attendu | Description |\n| --- | --- | --- | --- |\n${Object.entries(
        s.champs,
      )
        .map(
          ([c, d]) =>
            `| \`${c}\` | ${d.type}${d.obligatoire ? ', obligatoire' : ''}${d.min !== undefined || d.max !== undefined ? ` (${d.min ?? '…'} à ${d.max ?? '…'})` : ''} | ${d.statut} | ${texte(d.description)}${d.valeurs && d.valeurs.length < 9 ? ` : ${d.valeurs.join(', ')}` : ''} |`,
        )
        .join('\n')}`,
  )
  .join('\n\n')}
`;
for (const [nom, t] of [
  ['rapport-de-couverture.md', couverture],
  ['sources.md', sources],
  ['dictionnaire.md', dictionnaire],
]) {
  await writeFile(join(docs, nom), t);
  console.log(`Écrit : ${join(docs, nom)}`);
}
execFileSync(process.execPath, [
  fileURLToPath(new URL('../../node_modules/prettier/bin/prettier.cjs', import.meta.url)),
  '--write',
  '--log-level=warn',
  docs,
]);
