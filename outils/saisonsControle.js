/**
 * Contrôle au long cours : plusieurs saisons de suite, avec un programme d'entraînement et un staff qui changent. Après
 * chaque saison, la partie est contrôlée ; toute anomalie est écrite, rien n'est corrigé en silence.
 * Usage : npm run saisons -- 4   (nombre de saisons, puis graine facultative)
 */
import { pathToFileURL } from 'node:url';
import { Monde } from '../src/carriere/monde.js';
import { changerDeSaison, classementDe, saisonFinie } from '../src/carriere/saisons.js';
import * as N from '../src/carriere/negociations.js';
import { salaireAttendu } from '../src/carriere/marche.js';
import { ageDe } from '../src/carriere/joueurs.js';
import { PROGRAMMES, choisirProgramme } from '../src/carriere/entrainement.js';
import { changerDeClub } from '../src/carriere/banc.js';
import * as personnel from '../src/carriere/personnel.js';
import { CLUB, GRAINE, passerUnJour, preparer } from './saisonControle.js';

const moy = (l) => l.reduce((s, v) => s + v, 0) / Math.max(1, l.length),
  virgule = (v, n = 1) => v.toFixed(n).replace('.', ',');

/** Tout ce qui ne doit jamais arriver, quelle que soit la saison. */
export function anomalies(m) {
  const r = [],
    vus = new Map(),
    actifs = [...m.joueurs.values()].filter((j) => !j.retraite);
  for (const c of m.clubs.keys())
    for (const j of m.effectif(c)) {
      if (vus.has(j.id)) r.push(`${j.nom} est dans deux clubs`);
      vus.set(j.id, c);
    }
  for (const j of actifs) {
    if (!Number.isInteger(j.moy) || j.moy < 1 || j.moy > 99) r.push(`${j.nom} a une MOY de ${j.moy}`);
    if (!(j.cond >= 0 && j.cond <= 100)) r.push(`${j.nom} a une condition de ${j.cond}`);
    if (j.clubId && !(j.contrat?.salaire > 0)) r.push(`${j.nom} joue sans salaire`);
    if (ageDe(j, m.date) > 45) r.push(`${j.nom} joue encore à ${ageDe(j, m.date)} ans`);
  }
  for (const c of m.clubs.values()) {
    if (!c.ligue) continue;
    const n = m.effectif(c.id).length;
    if (n < 18 || n > 45) r.push(`${c.nom} compte ${n} joueurs`);
    if (!m.effectif(c.id).some((j) => j.poste === 'GK')) r.push(`${c.nom} n’a plus de gardien`);
    if (!Number.isSafeInteger(c.fin.caisse)) r.push(`${c.nom} a une trésorerie illisible`);
    else if (c.fin.caisse < 0) r.push(`${c.nom} est à découvert de ${virgule(-c.fin.caisse / 1e8)} M€`);
  }
  return r;
}
/** En février, nous prolongeons ceux dont le contrat s'achève, comme le ferait un manager attentif. */
function prolonger(m) {
  const r = [];
  for (const j of [...m.effectif(m.moi)]) {
    if (j.pret || !j.contrat || j.contrat.fin > m.finSaison() || ageDe(j, m.date) > 34) continue;
    let salaire = salaireAttendu(m, j, m.moi);
    try {
      for (let k = 0; k < 3; k++) {
        const x = N.contracter(m, { joueurId: j.id, salaire, duree: 3 });
        if (x.accord || !x.contre) break;
        salaire = x.contre.salaire;
      }
    } catch (e) {
      r.push(`${j.nom} : ${e.message}`);
    }
  }
  return r;
}
/** Renvoyé ou relégué hors du jeu, le manager accepte la première proposition reçue : le contrôle continue. */
function rebondir(m) {
  const x = m.messages.find((y) => y.decision?.poste && !y.decision.reponse);
  if (!x) return null;
  changerDeClub(m, x.decision.poste);
  x.decision.reponse = 'accepter';
  return m.clubs.get(m.moi).nom;
}
/** Ce qui empêche une saison de finir : épreuves sans vainqueur, matchs sans score. */
const restes = (m) => {
  const e = Object.entries(m.epreuves)
      .filter(([, x]) => !x.vainqueur)
      .map(([id]) => id),
    l = m.saison.matchs.filter((x) => !x.score);
  return `${e.length ? `sans vainqueur ${e.join(', ')}` : 'chaque épreuve a son vainqueur'} ; ${l.length} matchs sans score${l.length ? `, dont ${l[0].comp} le ${l[0].date}` : ''}`;
};
/** Joue `n` saisons et rend une fiche par saison. */
export function jouerSaisons(donnees, { n = 4, graine = GRAINE, club = CLUB } = {}) {
  let m = new Monde({ ...donnees, graine, date: '2026-07-01', moi: club });
  const saisons = [],
    modeles = Object.values(PROGRAMMES);
  for (let k = 0; k < n; k++) {
    const debut = Date.now(),
      alertes = [],
      bancs = [],
      incidents = m.incidents.length;
    if (m.moi) {
      /* un programme différent chaque année, et un poste renouvelé */
      choisirProgramme(m, modeles[k % modeles.length].jours);
      const l = personnel.equipe(m).membres,
        partant = l[k % l.length];
      if (partant && !personnel.refusDepart(m, partant.id)) {
        personnel.separer(m, partant.id);
        const c = personnel.candidats(m, partant.metier).find((p) => !personnel.refusEmbauche(m, p.id));
        if (c) personnel.embaucher(m, c.id);
        else alertes.push('Aucun candidat abordable pour le staff');
      }
    }
    while (!saisonFinie(m) || m.date < `${m.annee + 1}-07-01`) {
      if (m.moi && m.date.endsWith('-02-15')) alertes.push(...prolonger(m));
      const avant = m.moi;
      passerUnJour(m);
      if (avant && !m.moi) bancs.push(`départ de ${m.clubs.get(avant).nom} le ${m.date}`);
      const nouveau = m.moi ? null : rebondir(m);
      if (nouveau) bancs.push(`arrivée à ${nouveau} le ${m.date}`);
      if (m.date > `${m.annee + 1}-07-25`) throw new Error(`La saison ${m.annee} ne se termine pas : ${restes(m)}.`);
    }
    const matchs = m.saison.matchs,
      actifs = [...m.joueurs.values()].filter((j) => !j.retraite && j.clubId && !j.fictif),
      mien = m.clubs.get(m.moi),
      cl = mien?.ligue ? classementDe(m, mien.ligue) : [];
    saisons.push({
      saison: `${m.annee}-${m.annee + 1}`,
      matchs: matchs.length,
      buts: moy(matchs.map((x) => x.score[0] + x.score[1])),
      champions: Object.keys(m.divisions).map((l) => m.clubs.get(classementDe(m, l)[0].clubId).nom),
      europe: m.clubs.get(m.epreuves.UCL.vainqueur).nom,
      club: mien?.nom ?? 'sans club',
      bancs,
      place: cl.findIndex((x) => x.clubId === m.moi) + 1,
      moyenne: moy(actifs.map((j) => j.moy)),
      plus85: actifs.filter((j) => j.moy >= 85).length,
      plus90: actifs.filter((j) => j.moy >= 90).length,
      age: moy(actifs.map((j) => ageDe(j, m.date))),
      effectif: mien ? m.effectif(m.moi).length : 0,
      blesses: actifs.filter((j) => j.blessure).length,
      mois: mien?.fin.mois.filter((x) => x.mois >= `${m.annee}-07`).length ?? 0,
      caisse: (mien?.fin.caisse ?? 0) / 1e8,
      solde: m.carriere ? m.carriere.compte.solde / 100 : null,
      alertes,
      incidents: m.incidents.slice(incidents),
      duree: 0,
    });
    const fiche = saisons.at(-1);
    changerDeSaison(m);
    /* effectifs contrôlés une fois la relève arrivée, le 1er juillet */
    fiche.alertes.push(...anomalies(m));
    const copie = JSON.stringify(m.enregistrer());
    m = new Monde({ ...donnees, etat: JSON.parse(copie) });
    if (JSON.stringify(m.enregistrer()) !== copie) fiche.alertes.push('La sauvegarde relue diffère');
    fiche.sauvegarde = copie.length / 1e6;
    fiche.duree = (Date.now() - debut) / 1000;
  }
  return { m, saisons };
}
export const raconter = ({ saisons }) =>
  saisons
    .map((s) =>
      [
        `${s.saison} : ${s.matchs} matchs, ${virgule(s.buts, 2)} buts par match, ${virgule(s.duree)} s, sauvegarde de ${virgule(s.sauvegarde)} Mo.`,
        `  Champions : ${s.champions.join(', ')}. Ligue des champions : ${s.europe}.`,
        `  Notre club : ${s.club}, ${s.place}e, ${s.effectif} joueurs, trésorerie de ${virgule(s.caisse)} M€, ${s.mois} mois de comptes.`,
        ...(s.bancs.length ? [`  Banc : ${s.bancs.join(' ; ')}.`] : []),
        ...(s.solde === null ? [] : [`  Manager : ${Math.round(s.solde)} € sur son compte.`]),
        `  Joueurs : MOY moyenne ${virgule(s.moyenne, 2)}, ${s.plus85} à 85 et plus, ${s.plus90} à 90 et plus, âge moyen ${virgule(s.age)}, ${s.blesses} blessés.`,
        `  Anomalies : ${s.alertes.length ? s.alertes.join(' ; ') : 'aucune'}. Incidents : ${s.incidents.length ? s.incidents.map((i) => i.type).join(', ') : 'aucun'}.`,
      ].join('\n'),
    )
    .join('\n\n');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  console.log(
    raconter(
      jouerSaisons(await preparer(), { n: Number(process.argv[2]) || 4, graine: Number(process.argv[3]) || GRAINE }),
    ),
  );
