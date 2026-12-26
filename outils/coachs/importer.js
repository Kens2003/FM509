/**
 * `node outils/coachs/importer.js <fichier.html>` : extrait les entraîneurs du fichier Club President, sans jamais
 * exécuter la page, et les rapproche de ceux de la base. Deux imports du même fichier donnent les mêmes octets.
 * Écrit src/donnees/coachs/profils.json et docs/import-entraineurs.md.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { LIBELLES_ATTAQUE, LIBELLES_DEFENSE } from '../../src/tactique/styles.js';
import { FORMATIONS } from '../../src/tactique/formations.js';
import { empreinte } from '../../src/donnees/services/hasard.js';
import { normaliser } from '../../src/donnees/services/gestionIdentifiants.js';

const racine = (c) => fileURLToPath(new URL(`../../${c}`, import.meta.url));

/** Texte de l'objet littéral affecté à une constante, trouvé par comptage des accolades hors des chaînes. */
export function objetDe(texte, nom) {
  const m = new RegExp(`\\b${nom}\\s*=\\s*\\{`).exec(texte);
  if (!m) throw new Error(`${nom} est introuvable dans le fichier.`);
  const debut = m.index + m[0].length - 1;
  let p = 0,
    guillemet = null;
  for (let i = debut; i < texte.length; i++) {
    const c = texte[i];
    if (guillemet) {
      if (c === '\\') i++;
      else if (c === guillemet) guillemet = null;
    } else if (c === '"' || c === "'") guillemet = c;
    else if (c === '{') p++;
    else if (c === '}' && !--p) return texte.slice(debut, i + 1);
  }
  throw new Error(`${nom} n'est pas refermé.`);
}
/** Clés du premier niveau présentes deux fois : JSON.parse garderait la dernière sans le dire. */
export function clesDoublees(json) {
  const vues = new Set(),
    doubles = [];
  let p = 0;
  for (const m of json.matchAll(/"((?:[^"\\]|\\.)*)"\s*(:)?|[{}[\]]/g)) {
    if (m[0] === '{' || m[0] === '[') p++;
    else if (m[0] === '}' || m[0] === ']') p--;
    else if (m[2] && p === 1) vues.has(m[1]) ? doubles.push(m[1]) : vues.add(m[1]);
  }
  return doubles;
}
/** Formations du catalogue absentes du jeu → la plus proche. */
const FORMATION_PROCHE = {
  '4-2-2-2': '4-4-2',
  '4-1-3-2': '4-4-2 losange',
  '4-3-1-2': '4-4-2 losange',
  '3-2-4-1': '3-4-2-1',
  '3-4-1-2': '3-5-2',
  '3-3-1-3': '3-4-3',
};
const formation = (f) => (FORMATIONS[f] ? f : (FORMATION_PROCHE[f] ?? null));

export function extraire(texte) {
  const brutProfils = objetDe(texte, 'CP35_PROFILES'),
    brutCatalogue = objetDe(texte, 'COACH_CATALOG');
  return {
    profils: JSON.parse(brutProfils),
    catalogue: JSON.parse(brutCatalogue),
    doublees: clesDoublees(brutProfils),
  };
}

/** `entraineurs` : fiches de la base. `clubs` : Map id → nom. Rend les profils et les cas à signaler. */
export function rapprocher({ profils, catalogue }, entraineurs, clubs) {
  const parNom = new Map();
  for (const e of entraineurs)
    for (const n of new Set([e.identite.nomUsuel, e.identite.nomComplet].filter(Boolean).map(normaliser)))
      parNom.set(n, [...(parNom.get(n) ?? []), e]);
  const emplois = new Map(),
    noter = (nom, x) => emplois.set(nom, [...(emplois.get(nom) ?? []), x]);
  for (const x of catalogue.clubAssignments) noter(x.coach, { type: 'club', lieu: x.gameClub, grade: x.grade });
  for (const x of catalogue.externalAssignments) noter(x.coach, { type: 'externe', lieu: x.club, grade: x.grade });
  for (const x of catalogue.nationalTeams) noter(x.coach, { type: 'selection', lieu: x.country, grade: x.grade });
  for (const x of catalogue.freeAgents) noter(x.coach, { type: 'libre', lieu: null, grade: x.grade });

  const r = { conflits: [], homonymes: [], doubles: [], inconnus: [], formations: new Set() },
    lignes = [],
    pris = new Set();
  /* un même nom écrit de deux façons dans le fichier reste une seule personne */
  const noms = new Map();
  for (const nom of [...new Set([...Object.keys(profils), ...emplois.keys()])].sort()) {
    const n = normaliser(nom);
    noms.set(n, [...(noms.get(n) ?? []), nom]);
  }
  for (const [n, variantes] of noms) {
    const nom = variantes.find((v) => profils[v]) ?? variantes[0],
      p = profils[nom] ?? null,
      e = variantes.flatMap((v) => emplois.get(v) ?? []),
      fiches = parNom.get(n) ?? [];
    if (fiches.length > 1) {
      r.homonymes.push(`${nom} : ${fiches.map((x) => x.id).join(', ')}`);
      continue;
    }
    if (e.length > 1) r.doubles.push(`${nom} : ${e.map((x) => x.lieu ?? 'libre').join(' et ')}`);
    const base = fiches[0] ?? null;
    if (base) {
      const ici = clubs.get(base.clubActuelId) ?? 'sans club';
      const ailleurs = e.filter((x) => x.type === 'club' && !memeClub(x.lieu, ici));
      if (ailleurs.length) r.conflits.push(`${nom} : ${ailleurs[0].lieu} dans le fichier, ${ici} dans FM509`);
      if (e.some((x) => x.type === 'libre')) r.conflits.push(`${nom} : libre dans le fichier, ${ici} dans FM509`);
      pris.add(base.id);
    }
    for (const f of [p?.formation, p?.secondary]) if (f && !FORMATIONS[f]) r.formations.add(f);
    if (p && !(LIBELLES_ATTAQUE[p.offensiveStyle] && LIBELLES_DEFENSE[p.defensiveStyle]))
      throw new Error(`Style non traduit pour ${nom}`);
    /* le même nom donne toujours le même identifiant ; celui de la base l'emporte */
    lignes.push({
      id: base?.id ?? `X${String(empreinte(`coach|${n}`) % 1e8).padStart(8, '0')}`,
      nom: base?.identite.nomUsuel ?? nom,
      grade: e[0]?.grade ?? null,
      attaque: p ? LIBELLES_ATTAQUE[p.offensiveStyle] : null,
      defense: p ? LIBELLES_DEFENSE[p.defensiveStyle] : null,
      formation: p ? formation(p.formation) : null,
      variante: p ? formation(p.secondary) : null,
      origine: base ? 'base' : (e.find((x) => x.type !== 'club')?.type ?? 'club'),
    });
  }
  const ids = lignes.map((x) => x.id);
  if (new Set(ids).size !== ids.length) throw new Error('Deux entraîneurs ont reçu le même identifiant.');
  r.inconnus = entraineurs.filter((e) => !pris.has(e.id)).map((e) => e.identite.nomUsuel);
  return { lignes: lignes.sort((a, b) => (a.id < b.id ? -1 : 1)), rapport: r };
}
const VIDES = new Set('fc cf ac as sc ssc rc us afc club de cd ud calcio olympique 1 sv vfb vfl tsg'.split(' '));
const mots = (t) =>
  normaliser(t)
    .split(' ')
    .filter((x) => x && !VIDES.has(x));
const memeClub = (a, b) => {
  const x = mots(a),
    y = mots(b);
  return x.some((m) => y.some((n) => m.length > 2 && (m.startsWith(n.slice(0, 5)) || n.startsWith(m.slice(0, 5)))));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const chemin = process.argv[2];
  if (!chemin) throw new Error('Indiquez le chemin du fichier HTML.');
  const donnees = extraire(await readFile(chemin, 'utf8')),
    entraineurs = JSON.parse(await readFile(racine('src/donnees/base/entraineurs.json'), 'utf8')),
    clubs = JSON.parse(await readFile(racine('src/donnees/base/clubs.json'), 'utf8')),
    { lignes, rapport } = rapprocher(donnees, entraineurs, new Map(clubs.map((c) => [c.id, c.identite.nomCourt])));
  await writeFile(
    racine('src/donnees/coachs/profils.json'),
    `[\n${lignes.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`,
  );
  const section = (titre, l) =>
      `## ${titre} (${l.length})\n\n${l.length ? l.map((x) => `- ${x}`).join('\n') : 'Aucun.'}\n`,
    k = donnees.catalogue,
    texte = [
      '# Import des entraîneurs\n',
      'Fichier produit par `node outils/coachs/importer.js <fichier.html>`. Les styles, les formations et les grades viennent du fichier Club President, un univers alternatif 2025-2026 : ce sont des traits de simulation, pas des faits. Les affectations de FM509 pour 2026-2027 ne changent jamais.\n',
      `- Profils détaillés lus : ${Object.keys(donnees.profils).length} ; clés doublées : ${donnees.doublees.length}\n- Affectations : ${k.clubAssignments.length} clubs, ${k.externalAssignments.length} externes, ${k.nationalTeams.length} sélections, ${k.freeAgents.length} libres\n- Personnes distinctes retenues : ${lignes.length}, dont ${lignes.filter((x) => x.origine === 'base').length} déjà dans FM509\n- Formations absentes du jeu, remplacées par la plus proche : ${[...rapport.formations].sort().join(', ')}\n`,
      section('Affectations en conflit, FM509 gardé', rapport.conflits),
      section('Homonymes isolés', rapport.homonymes),
      section('Plusieurs fonctions dans le fichier', rapport.doubles),
      section('Entraîneurs de FM509 sans profil dans le fichier : style estimé', rapport.inconnus),
    ].join('\n');
  const doc = racine('docs/import-entraineurs.md');
  await writeFile(doc, await format(texte, { ...(await resolveConfig(doc)), filepath: doc }));
  console.log(
    `${lignes.length} entraîneurs, ${rapport.conflits.length} conflits, ${rapport.homonymes.length} homonymes`,
  );
}
