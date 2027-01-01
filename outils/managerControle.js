/**
 * Carrière du manager, sans écran.
 *
 * `node outils/managerControle.js` : réponses de la direction à une même demande de 30 M€ selon la réputation, aux mêmes
 * graines (200 par niveau, ou le nombre donné en premier argument).
 * `node outils/managerControle.js parties dossier` : écrit des parties prêtes à importer dans le jeu, chacune à la veille
 * d'un événement rare. Aucune vraie sauvegarde n'est lue ni modifiée.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import * as banc from '../src/carriere/banc.js';
import * as direction from '../src/carriere/direction.js';
import * as manager from '../src/carriere/manager/index.js';
import { Monde } from '../src/carriere/monde.js';
import { GRAINE, passerUnJour, preparer } from './saisonControle.js';

const M = 1e8,
  MARSEILLE = 'C000096',
  IDENTITE = {
    ...{ nom: 'Jerry Compère', prenom: 'Jerry', nomFamille: 'Compère', naissance: '1990-03-12', ville: 'Jacmel' },
    ...{ pays: 'HTI', nationalite: 'HTI', langues: { fr: 4, en: 3, ht: 4 }, profil: 'debutant' },
    ...{ personnalite: 'calme', philosophie: 'offensive', formation: '4-3-3', diplome: 'aucun' },
  };
export const REPUTATIONS = [15, 35, 55, 75, 90, 100];
export const nouveauMonde = (commun, plus = {}, moi = MARSEILLE) =>
  new Monde({ ...commun, graine: GRAINE, date: '2026-07-01', moi, personne: { ...IDENTITE, ...plus } });

/**
 * 30 M€ demandés par le même club, aux mêmes graines ; seule la réputation change. `capacite` : ce que le club peut
 * vraiment dégager, en centimes. Le monde reçu est modifié : passer une copie.
 */
export function mesurerDemandes(w, capacite, graines = 200, montant = 30 * M) {
  const c = w.clubs.get(w.moi),
    fin = structuredClone(c.fin),
    r = {};
  for (const rep of REPUTATIONS) {
    r[rep] = { accorde: 0, partiel: 0, condition: 0, report: 0, refuse: 0, max: 0, anomalies: 0 };
    for (let g = 1; g <= graines; g++) {
      Object.assign(w, { graine: g, demandes: [], date: '2026-07-20' });
      c.fin = structuredClone(fin);
      for (const k of ['dirigeants', 'sportive', 'mondiale']) w.carriere.reputation[k].v = rep;
      c.fin.caisse += Math.round((capacite - direction.plafondDe(w, 'transferts')) / 0.8);
      const { budget, caisse } = c.fin;
      direction.demander(w, { usage: 'transferts', raison: 'renfort', montant });
      const [d] = w.demandes;
      w.date = d.reponseLe;
      direction.jour(w);
      r[rep][d.etat]++;
      r[rep].max = Math.max(r[rep].max, d.accorde);
      /* le budget bouge du montant accordé, la trésorerie pas du tout, et la raison est toujours dite */
      if (c.fin.budget - budget !== d.accorde || c.fin.caisse !== caisse || !d.motif) r[rep].anomalies++;
    }
  }
  return r;
}
const tableau = (r, graines) =>
  Object.entries(r)
    .map(([rep, x]) => {
      const p = (k) => `${((x[k] / graines) * 100).toFixed(1).replace('.', ',')} %`.padStart(8);
      return `  ${rep.padStart(3)} : total ${p('accorde')}, partiel ${p('partiel')}, sous condition ${p('condition')}, report ${p('report')}, refus ${p('refuse')} ; au plus ${(x.max / M).toFixed(1).replace('.', ',')} M€ ; anomalies ${x.anomalies}`;
    })
    .join('\n');

/* ---------- Parties à la veille d'un événement rare ---------- */
const avancer = (w, n) => {
    for (let k = 0; k < n; k++) passerUnJour(w);
  },
  /** Un poste libéré au niveau voulu, dans l'attente d'un entraîneur. */
  vacant = (w, niveau, sauf = []) => {
    const [c] = [...w.clubs.values()]
      .filter((x) => x.ligue && x.id !== w.moi && !x.interim && !sauf.includes(x.id))
      .sort((a, b) => Math.abs(a.niveau - niveau) - Math.abs(b.niveau - niveau) || (a.id < b.id ? -1 : 1));
    banc.separer(w, c, 'une série de défaites');
    c.interim.jusque = '2027-03-01';
    return c;
  };
export const SITUATIONS = {
  'deux-offres': {
    texte:
      'En poste à Marseille, deux clubs vous proposent leur banc le même jour. L’un paie mieux, l’autre est plus sûr.',
    monter(commun) {
      const w = nouveauMonde(commun, { profil: 'confirme', diplome: 'PRO' });
      avancer(w, 40);
      const c1 = vacant(w, 76),
        c2 = vacant(w, 79, [c1.id]),
        offrir = (c, x) => {
          const o = manager.contrat.proposition(w, c, manager.emplois.baseDe(w, c));
          manager.emplois.offrir(w, c, 'Le club cherche un manager et pense à vous.', 'approche', {
            offre: { ...o, ...x(o) },
          });
        };
      /* la situation annonce deux offres : une approche spontanée antérieure n'en fait pas partie */
      manager.emplois.toutFermer(w, 'Dossier clos.');
      let stable;
      offrir(c2, (o) => ({ ans: 4, indemniteMois: 18, salaire: (stable = o.salaire) }));
      offrir(c1, () => ({ ans: 1, indemniteMois: 3, salaire: Math.round((stable * 1.5) / 1e5) * 1e5 }));
      return w;
    },
  },
  ultimatum: {
    texte:
      'Un match pour sauver votre place à Marseille. Sans quatre points, le club vous renvoie et paie l’indemnité.',
    monter(commun) {
      const w = nouveauMonde(commun, { profil: 'confirme', diplome: 'PRO' });
      avancer(w, 90);
      Object.assign(w.clubs.get(w.moi).siege, {
        ...{ confiance: 10, alerte: '2026-08-20', depuis: '2026-01-01' },
        sursis: { points: 4, matchs: 1, depuis: w.date },
      });
      return w;
    },
  },
  'sans-argent': {
    texte:
      'Sans club et presque sans argent : le train de vie s’arrête à ce qui reste, sans dette, et un club finit par vous inviter.',
    monter(commun) {
      const w = nouveauMonde(commun, { diplome: 'C' }, null);
      avancer(w, 30);
      manager.compte.operer(w, {
        ...{ cle: 'essai-depense', type: 'vie', montant: -(w.carriere.compte.solde - 50000) },
        ...{ motif: 'Dépense de l’essai', avec: 'Essai' },
      });
      return w;
    },
  },
  'formation-partielle': {
    texte: 'En poste à Marseille avec le diplôme C. Le club propose de payer la moitié du diplôme B : 2 500 € chacun.',
    monter(commun) {
      const w = nouveauMonde(commun, { diplome: 'C' }),
        c = w.clubs.get(w.moi);
      avancer(w, 10);
      manager.etudes.inscrire(w, { id: 'B', payeur: 'club' });
      const { siege } = c;
      siege.confiance = 50;
      siege.confiance = 100 - manager.etudes.avisDuClub(w, 'B').note;
      w.date = w.carriere.etudes.demande.reponseLe;
      manager.etudes.jour(w);
      return w;
    },
  },
  'budget-30-millions': {
    texte: 'Un club qui peut vraiment dégager 30 M€. Demandez-les dans Finances, onglet Direction.',
    monter(commun) {
      const w = nouveauMonde(commun, { profil: 'confirme', diplome: 'PRO' }),
        c = w.clubs.get(w.moi);
      avancer(w, 20);
      c.fin.caisse += Math.max(0, Math.round((30 * M - direction.plafondDe(w, 'transferts')) / 0.8));
      return w;
    },
  },
};
/** Une partie au format d'export du jeu. */
export async function partie(commun, nom) {
  const { creer } = await import('../src/interface/noyau/sauvegardes.js'),
    w = SITUATIONS[nom].monter(commun),
    p = w.carriere.personne,
    s = creer({
      manager: {
        ...{ ...IDENTITE, pays: 'HAI', nationalite: 'HAI', avatar: undefined },
        ...{ profil: p.origine ?? 'debutant', diplome: p.diplome },
      },
      clubId: w.moi,
      clubNom: w.clubs.get(w.moi)?.nom ?? null,
    });
  return {
    ...s,
    nom: `Essai : ${nom.replaceAll('-', ' ')}`,
    date: w.date,
    donnees: { ...s.donnees, guide: { etat: 'fini' }, monde: w.enregistrer() },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [, , quoi, ou] = process.argv,
    commun = await preparer();
  if (quoi === 'parties') {
    const dossier = ou ?? 'parties-essai';
    await mkdir(dossier, { recursive: true });
    for (const [nom, { texte }] of Object.entries(SITUATIONS)) {
      const fichier = join(dossier, `${nom}.json`);
      await writeFile(fichier, JSON.stringify(await partie(commun, nom)));
      console.log(`${fichier} : ${texte}`);
    }
  } else {
    const graines = Number(quoi) || 200;
    for (const capacite of [60, 30, 8]) {
      console.log(`\n30 M€ demandés, ${capacite} M€ disponibles, ${graines} graines par niveau de réputation`);
      console.log(
        tableau(
          mesurerDemandes(nouveauMonde(commun, { profil: 'confirme', diplome: 'PRO' }), capacite * M, graines),
          graines,
        ),
      );
    }
  }
}
