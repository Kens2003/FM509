/**
 * Contrôle d'ensemble : une saison complète des dix championnats, des coupes, de l'Europe et des deux marchés, puis le
 * passage à la saison suivante. Une seule saison, une graine fixe. Chaque étape demandée est jouée pendant cette saison.
 * Usage : npm run saison   (graine facultative : npm run saison -- 12)
 */
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { ouvrirBase } from '../src/donnees/services/lecteurNode.js';
import { exceptions } from '../src/competitions/espacement.js';
import { Monde } from '../src/carriere/monde.js';
import { changerDeSaison, saisonFinie } from '../src/carriere/saisons.js';
import * as N from '../src/carriere/negociations.js';
import { RAISONS } from '../src/carriere/regles.js';
import { plafondAutorise } from '../src/carriere/budgets.js';
import { ageDe } from '../src/carriere/joueurs.js';
import { avisDuJoueur, prixDemande, salaireAttendu } from '../src/carriere/marche.js';
import { disponible } from '../src/carriere/finances.js';
import { decider, enCours } from '../src/carriere/presse/entretien.js';

export const GRAINE = 509;
export const CLUB = 'C000048';
const millions = (c) => `${(c / 1e8).toFixed(1).replace('.', ',')} M€`;

/** Données communes à plusieurs mondes. */
export async function preparer() {
  const base = await ouvrirBase(),
    contrats = new Map();
  await Promise.all(
    [...base.editions.keys()].map(async (l) => {
      await base.chargerChampionnat(l);
      for (const c of await base.contratsDe(l)) contrats.set(c.id, c);
    }),
  );
  const profils = JSON.parse(await readFile(new URL('../src/donnees/coachs/profils.json', import.meta.url), 'utf8'));
  const selections = JSON.parse(
    await readFile(new URL('../src/donnees/selections/selections.json', import.meta.url), 'utf8'),
  );
  return { base, contrats, profils, selections };
}
/** Un jour de plus ; notre match est joué par notre entraîneur, avec les mêmes règles que les autres. L'adjoint répond à la presse. */
export function passerUnJour(m) {
  if (m.matchDuJour) m.simuler(m.matchDuJour);
  m.jour();
  for (let e = enCours(m); e; e = enCours(m))
    decider(m, { id: e.id, choix: e.statut === 'cours' ? 'quitter' : 'deleguer' });
}
const cause = (f) => {
  try {
    f();
    return null;
  } catch (e) {
    return e.message;
  }
};
/** Va jusqu'à la réponse du club, en suivant ses contre-propositions, puis signe. */
function acheter(m, joueurId, extra = {}) {
  const j = m.joueurs.get(joueurId),
    id = N.offrir(m, { joueurId, montant: Math.round(prixDemande(m, j) * 0.8), ...extra }),
    o = m.dossiers.find((x) => x.id === id);
  for (let k = 0; k < 8 && o.statut !== 'acceptee' && N.actif(o); k++) {
    if (o.statut === 'contre') N.repondre(m, { id, choix: 'accepter' });
    else passerUnJour(m);
  }
  if (o.statut !== 'acceptee') return { o, accord: false, motif: o.motif };
  return { o, ...signer(m, joueurId, id) };
}
function signer(m, joueurId, offreId) {
  let salaire = salaireAttendu(m, m.joueurs.get(joueurId), m.moi),
    r = null;
  for (let k = 0; k < 3; k++) {
    r = N.contracter(m, { joueurId, salaire, duree: 3, offreId });
    if (r.accord || r.refus) break;
    salaire = r.contre.salaire;
  }
  return r;
}
export const cibles = (m, filtre) =>
  [...m.joueurs.values()]
    .filter((j) => !j.retraite && !j.fictif && !j.pret && j.clubId !== m.moi && filtre(j))
    .sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1));
const interesse = (m, j) => avisDuJoueur(m, j, m.moi, { salaire: salaireAttendu(m, j, m.moi) * 1.1 }).reponse === 'oui';

/** Joue la saison et rend tout ce qu'il faut pour la vérifier et la raconter. */
export function jouerSaison(donnees, { graine = GRAINE, club = CLUB, relire = true } = {}) {
  let m = new Monde({ ...donnees, graine, date: '2026-07-01', moi: club });
  const faits = {},
    debut = Date.now(),
    fin = m.clubs.get(club).fin,
    budgetInitial = fin.budget;
  const jusque = (d) => {
    while (m.date < d) passerUnJour(m);
  };
  /* juillet : arrivée payée, seconde validation, budget insuffisant, refus du joueur, jeune prêté */
  const recrue = cibles(
    m,
    (j) =>
      j.clubId &&
      j.moy >= 76 &&
      prixDemande(m, j) < disponible(fin) * 0.4 &&
      interesse(m, j) &&
      m.effectif(j.clubId).length > 22 &&
      j.poste !== 'GK',
  )[0];
  const vendeur = recrue.clubId,
    achat = acheter(m, recrue.id);
  faits.achat = { joueur: recrue.nom, montant: achat.o.montant, accord: achat.accord, clubId: vendeur };
  faits.double = {
    refus: cause(() => N.contracter(m, { joueurId: recrue.id, salaire: 1, duree: 3, offreId: achat.o.id })),
    exemplaires: [...m.clubs.keys()].filter((c) => m.effectif(c).some((j) => j.id === recrue.id)).length,
  };
  const cher = cibles(m, (j) => j.clubId && prixDemande(m, j) > disponible(fin))[0];
  faits.budget = {
    joueur: cher.nom,
    refus: cause(() => N.offrir(m, { joueurId: cher.id, montant: disponible(fin) + 100 })),
  };
  const vinicius = [...m.joueurs.values()].find((j) => /Vin[ií]cius J/.test(j.nom)),
    rennes = [...m.clubs.values()].find((c) => c.nom === 'Rennes');
  faits.refus = {
    joueur: vinicius.nom,
    ...avisDuJoueur(m, vinicius, rennes.id, { statut: 'icone', salaire: vinicius.contrat.salaire * 1.2 }),
  };
  const jeune = [...m.effectif(club)]
    .filter((j) => !j.pret && ageDe(j, m.date) <= 22)
    .find((j) => N.destinations(m, j.id).length);
  if (jeune) {
    const [d] = N.destinations(m, jeune.id);
    N.preter(m, jeune.id, d.clubId);
    faits.pret = { joueur: jeune.nom, id: jeune.id, clubId: d.clubId };
  }
  /* octobre : marché fermé, puis sauvegarde relue en cours de route */
  jusque('2026-10-12');
  const vise = cibles(m, (j) => j.clubId && j.moy < 74)[0];
  faits.ferme = {
    joueur: vise.nom,
    refus: m
      .appliquer({
        ...{ id: 'essai-ferme', type: 'achat', joueurId: vise.id, de: vise.clubId, vers: club },
        ...{ montant: 100, salaire: 100, duree: 2 },
      })
      .map((r) => RAISONS[r]),
  };
  if (relire) {
    const copie = JSON.stringify(m.enregistrer());
    m = new Monde({ ...donnees, etat: JSON.parse(copie) });
    faits.relecture = { identique: JSON.stringify(m.enregistrer()) === copie, taille: copie.length };
  }
  /* janvier : un joueur en fin de contrat signe pour l'été suivant */
  jusque('2027-01-10');
  const futur = cibles(
    m,
    (j) =>
      j.clubId &&
      j.contrat?.fin === '2027-06-30' &&
      j.moy >= 74 &&
      /* il doit entrer dans la masse salariale, même s'il demande un peu plus */
      m.masse(club) + salaireAttendu(m, j, club) * 1.3 <= plafondAutorise(m, club) &&
      interesse(m, j) &&
      !m.futurs.some((f) => f.joueurId === j.id),
  )[0];
  const offreId = N.offrir(m, { joueurId: futur.id, montant: 0 }),
    accord = signer(m, futur.id, offreId);
  faits.futur = { joueur: futur.nom, id: futur.id, ...accord, chezNousAvant: futur.clubId === club };
  /* jusqu'au dernier match, barrages compris */
  while (!saisonFinie(m)) {
    passerUnJour(m);
    if (m.date > '2027-07-20') throw new Error('La saison ne se termine pas.');
  }
  jusque('2027-07-01');
  const s = m.saison,
    but = s.matchs.reduce((t, x) => t + x.score[0] + x.score[1], 0);
  const resume = {
    graine,
    matchs: s.matchs.length,
    parType: s.matchs.reduce((t, x) => {
      const k =
        x.comp[0] === 'L' ? 'championnats' : x.comp[0] === 'U' ? 'Europe' : x.comp[0] === 'K' ? 'coupes' : 'autres';
      t[k] = (t[k] ?? 0) + 1;
      return t;
    }, {}),
    butsParMatch: Math.round((100 * but) / s.matchs.length) / 100,
    repos72: exceptions(s.matchs, 72),
    repos60: exceptions(s.matchs, 60),
    vainqueurs: Object.values(m.epreuves).map((e) => [e.nom, m.clubs.get(e.vainqueur).nom]),
    joues: s.matchs,
  };
  /* la carrière telle qu'elle est sauvegardée le jour du bilan */
  const bilan = relire ? JSON.stringify(m.enregistrer()) : null,
    archive = changerDeSaison(m),
    encore = changerDeSaison(m);
  faits.passage = { archive, encore, annee: m.annee };
  /* été suivant : arrivée différée, puis un joueur libre */
  jusque('2027-07-06');
  faits.futur.arrive = m.joueurs.get(futur.id).clubId === club;
  if (faits.pret) faits.pret.revenu = m.joueurs.get(faits.pret.id).clubId === club;
  for (const libre of cibles(m, (j) => !j.clubId && j.moy >= 68).slice(0, 12)) {
    const o = N.offrir(m, { joueurId: libre.id }),
      r = signer(m, libre.id, o);
    faits.libre = { joueur: libre.nom, accord: r.accord, motif: r.motif };
    if (r.accord) break;
  }
  const n = m.clubs.get(club);
  return {
    m,
    bilan,
    faits,
    resume: { ...resume, duree: Date.now() - debut },
    budget: { initial: budgetInitial, nouveau: n.fin.budget, caisse: n.fin.caisse, mois: n.fin.mois },
  };
}

/** Le même contrôle, raconté. */
export function raconter({ m, faits: f, resume: r, budget: b }) {
  const nom = (id) => m.clubs.get(id)?.nom,
    types = m.transferts.reduce((t, x) => ({ ...t, [x.type]: (t[x.type] ?? 0) + 1 }), {});
  return [
    `Saison 2026-2027 jouée avec la graine ${r.graine} en ${(r.duree / 1000).toFixed(1)} s : ${r.matchs} matchs (${Object.entries(
      r.parType,
    )
      .map(([k, n]) => `${n} ${k}`)
      .join(', ')}), ${String(r.butsParMatch).replace('.', ',')} buts par match.`,
    `En juillet, ${nom(CLUB)} recrute ${f.achat.joueur} à ${nom(f.achat.clubId)} pour ${millions(f.achat.montant)}. Une seconde validation est refusée : « ${f.double.refus} »`,
    `Une offre pour ${f.budget.joueur} est refusée : « ${f.budget.refus} » ${f.refus.joueur} refuse Rennes : « ${f.refus.motif} »`,
    f.pret
      ? `${f.pret.joueur} part en prêt à ${nom(f.pret.clubId)}${f.pret.revenu ? ' et revient en juillet' : ''}.`
      : '',
    `En octobre, l’arrivée de ${f.ferme.joueur} est refusée : « ${f.ferme.refus.join(' ')} »`,
    `En janvier, ${f.futur.joueur} signe pour l’été${f.futur.arrive ? ' et arrive bien le 1er juillet' : ''}.`,
    f.libre ? `En juillet 2027, ${f.libre.joueur}, libre : ${f.libre.motif}` : 'Aucun joueur libre intéressé.',
    `Vainqueurs : ${r.vainqueurs.map(([e, c]) => `${e}, ${c}`).join(' ; ')}.`,
    `Mouvements : ${Object.entries(types)
      .map(([k, n]) => `${k.toLowerCase()} ${n}`)
      .join(
        ', ',
      )}. Budget de transfert : ${millions(b.initial)} au départ, ${millions(b.nouveau)} pour la saison suivante.`,
    `Repos : ${r.repos60.length} cas sous 60 heures, ${r.repos72.length} sous 72 heures${r.repos72.length ? ` (${r.repos72.map((x) => `${nom(x.clubId)} ${x.heures} h`).join(', ')})` : ''}.`,
    `Incidents : ${m.incidents.length ? m.incidents.map((i) => `${i.date} ${nom(i.clubId) ?? m.joueurs.get(i.joueurId)?.nom ?? ''} ${i.type}`).join(' ; ') : 'aucun'}.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  console.log(raconter(jouerSaison(await preparer(), { graine: Number(process.argv[2]) || GRAINE })));
