/** Match test : deux clubs de la base, chacun avec sa formation, ses consignes, son onze et ses tireurs. */
import { preparerMatch } from '../../donnees/adaptateurs/adaptateurMoteur.js';
import { moyenne } from '../../donnees/services/calculMoyenne.js';
import { creerCoach, preparer } from '../../tactique/coach.js';
import { choisirBanc } from '../../tactique/onze.js';
import { equipeDuPlan, vueDe } from './adaptateur.js';

/** Joueurs d'un club utilisables, vus par un entraîneur. */
export async function effectifLibre(base, clubId) {
  return (await base.effectif(clubId))
    .filter((f) => f.profilSportif?.postePrincipal && f.caracteristiques)
    .map((f) => {
      const v = vueDe(f);
      return { ...v, fiche: f, moy: moyenne(v.notes, v.poste), cond: 100, complet: v.notes.every(Number.isFinite) };
    })
    .filter((v) => v.complet);
}
export const coachLibre = (club, formation = null) => {
  const c = creerCoach(club.id, null, { formation: club.sportif?.formation, style: club.sportif?.style });
  return formation ? { ...c, formation, variante: formation } : c;
};
/** Proposition automatique : { formation, onze: [{ poste, id }], banc: [id], consignes }. */
export function composerLibre(club, vues, formation = null) {
  const p = preparer(coachLibre(club, formation), vues, { cle: ['match test'] });
  return {
    ...{ formation: p.formation, consignes: p.consignes },
    ...{ onze: p.onze.map((x) => ({ poste: x.poste, id: x.j.id })), banc: p.banc.map((j) => j.id) },
  };
}
/** `choix` : [{ clubId, formation?, consignes?, onze?, banc?, tireur?, humain? }, …]. Rien n'est lu ni écrit dans une carrière. */
export async function equipesLibres(base, choix) {
  const clubs = choix.map((c) => base.club(c.clubId)),
    effectifs = await Promise.all(choix.map((c) => effectifLibre(base, c.clubId))),
    tenues = preparerMatch(...clubs.map((club, i) => ({ club, joueurs: effectifs[i].map((v) => v.fiche) })));
  return choix.map((c, i) => {
    const vues = effectifs[i],
      fiches = new Map(vues.map((v) => [v.id, v.fiche])),
      auto = composerLibre(clubs[i], vues, c.formation),
      onze = c.onze ?? auto.onze,
      banc = c.banc
        ? c.banc
        : c.onze
          ? choisirBanc(
              vues,
              onze.map((x) => ({ j: vues.find((v) => v.id === x.id) })),
            ).map((v) => v.id)
          : auto.banc;
    return equipeDuPlan(
      tenues[i],
      {
        ...{ formation: c.formation ?? auto.formation, consignes: c.consignes ?? auto.consignes, onze, banc },
        ...{ tireur: c.tireur ?? null, coach: c.humain ? null : coachLibre(clubs[i], c.formation) },
      },
      (id) => fiches.get(id),
      (id) => {
        const f = fiches.get(id);
        return { nom: f.identite.nomUsuel, court: f.identite.nom, numero: f.profilSportif.numero, cond: 100 };
      },
    );
  });
}
