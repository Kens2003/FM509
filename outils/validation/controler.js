/**
 * Contrôles de cohérence d'une base entière (résultat de `relire`). Renvoie { erreurs, alertes }.
 * Une erreur bloque la publication ; une alerte signale une donnée douteuse mais utilisable.
 */
import { CLES_ATTRIBUTS, CLES_ENTRAINEUR, CLES_PERSONNALITE } from '../../src/donnees/configuration/attributs.js';
import { SCHEMAS } from '../../src/donnees/schemas/index.js';
import { lire, valider } from '../../src/donnees/schemas/commun.js';
import { calculerAge, lireDate } from '../../src/donnees/services/calculAge.js';
import { niveauAuPoste } from '../../src/donnees/services/calculNiveau.js';
import { normaliser } from '../../src/donnees/services/gestionIdentifiants.js';
import { PROVENANCES } from '../importation/provenances.js';

const EFFECTIF = [18, 48];

export function controler(b) {
  const erreurs = [],
    alertes = [],
    e = (id, texte) => erreurs.push(`${id} : ${texte}`),
    a = (id, texte) => alertes.push(`${id} : ${texte}`);
  const listes = {
    joueur: b.joueurs,
    club: b.clubs,
    entraineur: b.entraineurs,
    stade: b.stades,
    contrat: b.contrats,
    championnat: b.championnats,
    edition: b.editions,
  };

  /* schémas, unicité, provenance */
  const vus = new Set();
  for (const [type, l] of Object.entries(listes))
    for (const { _fichier, ...x } of l) {
      const id = x.id ?? `${x.championnatId}/${x.saison}`;
      if (vus.has(id)) e(id, 'identifiant en double');
      vus.add(id);
      for (const t of valider(SCHEMAS[type], x)) e(id, t);
      const p = x.metadonnees?.provenance;
      if (!p || !x.metadonnees.dateActualisation) {
        e(id, 'sans source ni date');
        continue;
      }
      for (const [code, champs] of Object.entries(p)) {
        if (!PROVENANCES[code]) e(id, `provenance inconnue : ${code}`);
        for (const c of champs.split(' ')) if (lire(x, c) === undefined) e(id, `provenance d'un champ absent : ${c}`);
      }
      const couverts = new Set(Object.values(p).flatMap((c) => c.split(' ')));
      for (const c of Object.keys(SCHEMAS[type].champs))
        if (
          lire(x, c) !== undefined &&
          !/^(?:id|idsExternes|joueurId|clubId|championnatId|saison|contratActuelId|metadonnees\..*)$/.test(c) &&
          !couverts.has(c)
        )
          e(id, `${c} n'a pas de source`);
    }

  /* références entre entités */
  const ids = {
    clubs: new Set(b.clubs.map((c) => c.id)),
    references: new Set(b.references.map((r) => r[0])),
    joueurs: new Map(b.joueurs.map((j) => [j.id, j])),
    entraineurs: new Set(b.entraineurs.map((x) => x.id)),
    stades: new Set(b.stades.map((s) => s.id)),
    contrats: new Map(b.contrats.map((c) => [c.id, c])),
  };
  const club = (id) => ids.clubs.has(id) || ids.references.has(id);
  for (const r of b.references) if (ids.clubs.has(r[0])) e(r[0], 'à la fois jouable et hors périmètre');
  for (const c of b.clubs) {
    if (!b.championnats.some((l) => l.id === c.championnatActuelId)) e(c.id, 'championnat inconnu');
    if (c.stadeId && !ids.stades.has(c.stadeId)) e(c.id, `stade inconnu ${c.stadeId}`);
    if (c.sportif?.entraineurId && !ids.entraineurs.has(c.sportif.entraineurId)) e(c.id, 'entraîneur inconnu');
    if (!c.sportif?.entraineurId) a(c.id, `${c.identite.nomCourt} sans entraîneur`);
    if (!c.stadeId) a(c.id, `${c.identite.nomCourt} sans stade`);
    for (const j of c.sportif?.capitaines ?? []) if (!ids.joueurs.has(j)) e(c.id, `capitaine inconnu ${j}`);
    for (const r of c.rivalites ?? []) if (!ids.clubs.has(r)) e(c.id, `rival inconnu ${r}`);
  }

  /* championnats */
  const place = new Map();
  for (const s of b.editions) {
    for (const c of s.clubs) {
      if (!ids.clubs.has(c)) e(s.championnatId, `club inconnu ${c}`);
      if (place.has(c)) e(c, `dans deux championnats : ${place.get(c)} et ${s.championnatId}`);
      place.set(c, s.championnatId);
    }
    if (s.nombreEquipes && s.clubs.length !== s.nombreEquipes)
      (b.partielle ? a : e)(s.championnatId, `${s.clubs.length} clubs au lieu de ${s.nombreEquipes}`);
    if (s.dateDebut && s.dateFin && s.dateDebut >= s.dateFin) e(s.championnatId, 'dates de saison inversées');
    const l = s.classement?.lignes ?? [];
    if (l.length && !b.partielle) {
      const t = (k) => l.reduce((n, x) => n + x[k], 0);
      if (l.length !== s.clubs.length) e(s.championnatId, 'classement incomplet');
      if (t('bp') !== t('bc')) a(s.championnatId, `buts marqués (${t('bp')}) et encaissés (${t('bc')}) différents`);
      if (t('g') !== t('p')) a(s.championnatId, 'victoires et défaites différentes');
      for (const x of l) if (x.g + x.n + x.p !== x.j) e(s.championnatId, `bilan impossible pour ${x.clubId}`);
    }
  }
  for (const c of b.clubs) if (place.get(c.id) !== c.championnatActuelId) e(c.id, 'absent de son championnat');

  /* joueurs */
  const effectifs = new Map(b.clubs.map((c) => [c.id, []])),
    homonymes = new Map(),
    externes = new Map();
  for (const j of b.joueurs) {
    const nom = j.identite.nomUsuel,
      n = j.identite.dateNaissance;
    for (const k of ['clubActuelId', 'clubProprietaireId']) if (j[k] && !club(j[k])) e(j.id, `${k} inconnu ${j[k]}`);
    if (j.enPret && j.clubActuelId && j.clubActuelId === j.clubProprietaireId) e(j.id, 'prêté à son propre club');
    if (j.enPret === false && j.clubActuelId !== j.clubProprietaireId) e(j.id, 'clubs différents sans prêt');
    if (effectifs.has(j.clubActuelId)) {
      effectifs.get(j.clubActuelId).push(j);
      if (j._fichier !== place.get(j.clubActuelId)) e(j.id, `rangé dans ${j._fichier}`);
    } else if (j._fichier !== 'hors-perimetre') e(j.id, `rangé dans ${j._fichier} sans club jouable`);
    if (n) {
      const age = calculerAge(n, b.dateDonnees);
      if (age !== null && (age < 14 || age > 48)) e(j.id, `âge impossible (${age})`);
      if (!lireDate(n)) e(j.id, 'date de naissance illisible');
      const cle = `${normaliser(nom)}|${n}`;
      if (homonymes.has(cle)) e(j.id, `même nom et même naissance que ${homonymes.get(cle)}`);
      homonymes.set(cle, j.id);
    }
    for (const [s, v] of Object.entries(j.idsExternes ?? {})) {
      const cle = `${s}:${v}`;
      if (externes.has(cle))
        (s === 'wikidata' || s === 'wikipedia' ? e : a)(j.id, `${cle} aussi porté par ${externes.get(cle)}`);
      externes.set(cle, j.id);
    }
    const ps = j.profilSportif ?? {};
    if (!ps.postePrincipal) e(j.id, 'sans poste');
    if (ps.postesSecondaires?.includes(ps.postePrincipal)) e(j.id, 'poste principal répété');
    if (
      (ps.postePrincipal === 'GK') !== (ps.postesSecondaires?.includes('GK') ?? ps.postePrincipal === 'GK') &&
      ps.postesSecondaires?.includes('GK')
    )
      e(j.id, 'joueur de champ et gardien');
    if (j.contratActuelId) {
      const c = ids.contrats.get(j.contratActuelId);
      if (!c) e(j.id, 'contrat introuvable');
      else if (c.joueurId !== j.id || c.clubId !== j.clubProprietaireId) e(j.id, 'contrat incohérent');
    }
    if ('caracteristiques' in j || 'personnaliteSimulee' in j) e(j.id, 'estimation rangée parmi les faits');
  }
  for (const [id, l] of effectifs) {
    if (l.length < EFFECTIF[0] || l.length > EFFECTIF[1]) a(id, `effectif de ${l.length} joueurs`);
    if (l.filter((j) => j.profilSportif?.postePrincipal === 'GK').length < 2) a(id, 'moins de deux gardiens');
    const numeros = l.map((j) => j.profilSportif?.numero).filter(Boolean);
    if (new Set(numeros).size !== numeros.length) a(id, 'numéros en double');
  }
  for (const c of b.contrats) {
    if (!ids.joueurs.has(c.joueurId)) e(c.id, 'joueur inconnu');
    if (!club(c.clubId) || (c.clubPretId && !club(c.clubPretId))) e(c.id, 'club inconnu');
    if (c.dateDebut && c.dateExpiration && c.dateDebut > c.dateExpiration) e(c.id, 'expire avant de commencer');
    if (c.dateExpiration && c.dateExpiration < b.dateDonnees.slice(0, 4)) e(c.id, `expiré en ${c.dateExpiration}`);
  }
  for (const t of b.entraineurs) if (t.clubActuelId && !ids.clubs.has(t.clubActuelId)) e(t.id, 'club inconnu');

  /* blocs rattachés aux joueurs */
  const transferts = new Set();
  for (const dossier of ['historique', 'statistiques', 'transferts'])
    for (const id of Object.keys(b[dossier])) if (!ids.joueurs.has(id)) e(id, `${dossier} sans joueur`);
  for (const [id, l] of Object.entries(b.statistiques))
    for (const [saison, c, , , matchs, buts] of l) {
      if (!/^\d{4}(?:-\d{4})?$/.test(saison)) e(id, `saison illisible ${saison}`);
      if (!c.startsWith('=') && !club(c)) e(id, `statistiques : club inconnu ${c}`);
      if (matchs > 85 || buts > 80) e(id, `statistiques impossibles : ${matchs} matchs, ${buts} buts`);
    }
  for (const [id, l] of Object.entries(b.transferts))
    for (const t of l) {
      if (transferts.has(t.id)) e(t.id, 'transfert en double');
      transferts.add(t.id);
      for (const x of valider(SCHEMAS.transfert, { joueurId: id, ...t })) e(t.id, x);
      for (const k of ['deClubId', 'versClubId']) if (t[k] && !club(t[k])) e(t.id, `club inconnu ${t[k]}`);
      if (t.montant && !t.devise) e(t.id, 'montant sans devise');
    }
  for (const [id, h] of Object.entries(b.historique))
    for (const c of [...(h.jeunes ?? []), ...(h.clubs ?? [])])
      if (c.clubId && !club(c.clubId)) e(id, `parcours : club inconnu ${c.clubId}`);

  /* estimations */
  const est = b.estimations;
  if (est) {
    const note = (v) => Number.isInteger(v) && v >= 1 && v <= 99;
    for (const j of b.joueurs) {
      const x = est.joueurs[j.id];
      if (!x) {
        e(j.id, 'sans estimation');
        continue;
      }
      if (x.notes.length !== CLES_ATTRIBUTS.length || !x.notes.every(note)) e(j.id, 'attributs invalides');
      if (x.personnalite.length !== CLES_PERSONNALITE.length || !x.personnalite.every(note))
        e(j.id, 'personnalité invalide');
      const p = x.profil;
      if (Math.abs(niveauAuPoste(x.notes, j.profilSportif.postePrincipal) - p.niveauGeneral) > 1)
        e(j.id, 'niveau général différent des attributs');
      if (!(p.niveauGeneral <= p.potentiel && p.potentielMin <= p.potentiel && p.potentiel <= p.potentielMax))
        e(j.id, 'potentiel incohérent');
      if (!Number.isSafeInteger(x.valeur) || x.valeur < 0) e(j.id, 'valeur invalide');
    }
    for (const id of Object.keys(est.joueurs)) if (!ids.joueurs.has(id)) e(id, 'estimation sans joueur');
    for (const c of b.clubs) if (!est.clubs[c.id]) e(c.id, 'club sans estimation');
    for (const t of b.entraineurs)
      if (est.entraineurs[t.id]?.qualites.length !== CLES_ENTRAINEUR.length) e(t.id, 'entraîneur sans estimation');
  }
  return { erreurs, alertes };
}

/** Compare deux bases : évolution des effectifs et de la couverture, et motifs de refus d'un remplacement automatique. */
export const CHUTE_MAX = 0.15;
export function comparer(avant, apres) {
  const compter = (b) => {
    const r = {
      total: b.joueurs.length,
      naissance: b.joueurs.filter((j) => j.identite.dateNaissance).length,
      clubs: b.clubs.length,
      entraineurs: b.entraineurs.length,
    };
    for (const j of b.joueurs) if (j._fichier !== 'hors-perimetre') r[j._fichier] = (r[j._fichier] ?? 0) + 1;
    return r;
  };
  const a = avant ? compter(avant) : {},
    p = compter(apres),
    refus = [];
  for (const [k, n] of Object.entries(a))
    if ((p[k] ?? 0) < n * (1 - CHUTE_MAX)) refus.push(`${k} : ${n} → ${p[k] ?? 0}`);
  const ici = new Set(apres.joueurs.map((j) => j.id)),
    connus = new Map((avant?.joueurs ?? []).map((j) => [j.id, j]));
  for (const id of connus.keys()) if (!ici.has(id)) refus.push(`joueur disparu : ${id}`);
  const nouveaux = apres.joueurs.filter((j) => !connus.has(j.id)),
    mouvements = apres.joueurs.filter((j) => connus.has(j.id) && connus.get(j.id).clubActuelId !== j.clubActuelId);
  return {
    avant: a,
    apres: p,
    refus,
    nouveaux: nouveaux.length,
    mouvements: mouvements.map((j) => ({
      id: j.id,
      nom: j.identite.nomUsuel,
      de: connus.get(j.id).clubActuelId ?? null,
      vers: j.clubActuelId ?? null,
    })),
  };
}
