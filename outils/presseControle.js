/**
 * Contrôle des conférences : joue une saison avec un club, y répond à toutes les conférences que le jeu propose, puis en
 * convoque d'autres sur les mêmes faits réels. Rend les questions rencontrées et les anomalies.
 * Usage : node outils/presseControle.js [club] [graine] [conférences par rencontre] [fichier.json]
 */
import { writeFileSync } from 'node:fs';
import { CLUB, preparer } from './saisonControle.js';
import { Monde } from '../src/carriere/monde.js';
import * as P from '../src/carriere/presse/entretien.js';
import { relever } from '../src/carriere/presse/faits.js';
import { saisonFinie } from '../src/carriere/saisons.js';
import { generateur } from '../src/donnees/services/hasard.js';

const [moi = CLUB, graine = '509', parMatch = '4', fichier] = process.argv.slice(2),
  m = new Monde({ ...(await preparer()), graine: +graine, date: '2026-07-01', moi }),
  bilan = {
    club: moi,
    graine: +graine,
    carriere: 0,
    convoquees: 0,
    etapes: 0,
    rencontrees: {},
    anomalies: {},
    repetees: 0,
  },
  R = generateur(+graine, moi, 'contrôle presse'),
  passees = [],
  anomalie = (quoi) => (bilan.anomalies[quoi] = (bilan.anomalies[quoi] ?? 0) + 1);

function tenir(e, genre) {
  bilan[genre]++;
  P.decider(m, { id: e.id, choix: 'participer' });
  const posees = [];
  for (let v; (v = P.vue(m, e.id)).question;) {
    const { etape, texte, options } = v.question,
      q = m.presse.entretiens.find((x) => x.id === e.id).etapes.at(-1);
    bilan.etapes++;
    posees.push(q.q);
    (bilan.rencontrees[q.q] ??= [0, 0])[genre === 'carriere' ? 0 : 1]++;
    if (/[…{}[\]|]|undefined|null|NaN/.test(texte + options.map((o) => o.texte).join(' '))) anomalie('texte incomplet');
    if (options.length < 3) anomalie('moins de trois réponses');
    if (new Set(options.map((o) => o.texte)).size < options.length) anomalie('réponse en double');
    P.decider(m, { id: e.id, choix: 'repondre', etape, reponse: options[Math.floor(R() * options.length)].id });
  }
  if (new Set(posees).size < posees.length) anomalie('question deux fois dans la conférence');
  if (posees.length < 5) anomalie('conférence trop courte');
  const avant = new Set(passees.slice(-6).flat());
  bilan.repetees += posees.filter((q) => avant.has(q)).length;
  passees.push(posees);
}
const attente = () => {
  for (let e; (e = P.enCours(m));) tenir(e, 'carriere');
};
while (!saisonFinie(m) || m.date < `${m.annee + 1}-06-28`) {
  const x = m.matchDuJour;
  if (x) {
    m.simuler(x);
    attente();
    for (let i = 0; i < +parMatch; i++) {
      const genre = i % 2 ? 'point' : 'apres',
        match = i % 2 ? null : x,
        e = P.inviter(m, { genre, x: match, faits: relever(m, { genre, x: match }) });
      if (e) tenir(e, 'convoquees');
    }
  }
  m.jour();
  attente();
}
if (fichier) writeFileSync(fichier, JSON.stringify(bilan));
const vues = Object.values(bilan.rencontrees);
console.log(
  `${m.clubs.get(moi).nom} (graine ${graine}) : ${bilan.carriere} conférences du jeu, ${bilan.convoquees} convoquées, ` +
    `${bilan.etapes} questions posées, ${vues.length} différentes, dont ${vues.filter((v) => v[0]).length} en carrière normale. ` +
    `${bilan.repetees} déjà entendues dans les six dernières conférences. Anomalies : ${JSON.stringify(bilan.anomalies)}`,
);
