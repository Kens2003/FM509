/**
 * Conseils de rotation sur les prochains matchs : qui ménager et pourquoi. Le manager reste seul maître de son onze.
 * Aucun accès à la page.
 */
import { joursEntre } from '../donnees/services/calculAge.js';
import { charge, disponible } from './joueurs.js';

export function conseils(m, n = 6) {
  if (!m.moi) return [];
  const prochains = m.saison.matchs
      .filter((x) => !x.score && (x.dom === m.moi || x.ext === m.moi) && x.date >= m.date)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, n),
    effectif = m.effectif(m.moi).filter((j) => !j.pret),
    onze = [...effectif].sort((a, b) => b.moy - a.moy || (a.id < b.id ? -1 : 1)).slice(0, 14);
  return prochains.map((x, i) => {
    const suivant = prochains[i + 1],
      serre = suivant && joursEntre(x.date, suivant.date) <= 3,
      enjeu = m.epreuves[x.comp]?.type === 'europe' || x.tour === 'Finale' ? 'fort' : serre ? 'enchaînement' : 'normal',
      menager = [];
    for (const j of onze) {
      const raison = !disponible(j, x.comp)
        ? null
        : j.reprise?.limite && i === 0
          ? `reprise limitée à ${j.reprise.limite} minutes`
          : j.cond < 75 && i === 0
            ? 'condition basse'
            : i === 0 && charge(j, m.date, 7) > 180 && serre
              ? 'trois matchs rapprochés'
              : null;
      if (raison) menager.push({ id: j.id, raison });
    }
    return {
      ...{ matchId: x.id, date: x.date, dom: x.dom, ext: x.ext, enjeu, menager: menager.slice(0, 5) },
      absents: onze.filter((j) => i === 0 && !disponible(j, x.comp)).map((j) => j.id),
    };
  });
}
