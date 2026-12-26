/** Conseils du quartier général, déduits de la situation : adversaire, fatigue, blessés, contrats. */
import { pluriel } from '../noyau/format.js';

export function conseils(s) {
  const ef = s.effectif(),
    fin = `${s.saison.slice(5)}-06-30`;
  const c = [],
    proch = s.prochains(s.clubId, 1)[0],
    fatigues = ef.filter((j) => j.condition < 72 && !j.blessure),
    contrats = ef.filter((j) => j.contrat?.fin === fin);
  if (proch) {
    const adv = s.club(proch.dom === s.clubId ? proch.ext : proch.dom),
      cl = s.classement(s.monClub.comp).find((x) => x.clubId === adv.id);
    if (cl?.mj && cl.place <= 4)
      c.push({
        id: 'c1',
        ic: 'faBullseye',
        priorite: 'haute',
        titre: 'Adversaire du haut de tableau',
        texte: `[[c:${adv.id}]] est ${cl.place}e avec ${pluriel(cl.pts, 'point')}.`,
        lien: `rencontre/${proch.id}`,
        action: 'Préparer',
      });
  }
  if (fatigues.length)
    c.push({
      id: 'c2',
      ic: 'faBatteryQuarter',
      priorite: 'haute',
      titre: `${pluriel(fatigues.length, 'joueur')} à ménager`,
      texte: `[[j:${fatigues[0].id}]] est à ${fatigues[0].condition} % de sa condition physique.`,
      lien: 'preparation?onglet=condition',
      action: 'Voir la condition',
    });
  if (s.medical.length)
    c.push({
      id: 'c3',
      ic: 'faKitMedical',
      priorite: 'moyenne',
      titre: pluriel(s.medical.length, 'joueur blessé', 'joueurs blessés'),
      texte: `Le premier retour possible est celui de [[j:${[...s.medical].sort((a, b) => (a.retourMin < b.retourMin ? -1 : 1))[0].joueurId}]].`,
      lien: 'preparation?onglet=medical',
      action: 'Centre médical',
    });
  if (contrats.length)
    c.push({
      id: 'c4',
      ic: 'faFileSignature',
      priorite: 'moyenne',
      titre: `${pluriel(contrats.length, 'contrat')} à échéance`,
      texte: `Ces contrats se terminent le 30 juin ${fin.slice(0, 4)}.`,
      lien: 'effectif?tri=contrat:asc',
      action: 'Voir les contrats',
    });
  return c;
}
