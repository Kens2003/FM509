/**
 * Temps forts : le match entier en deux minutes et demie. Une seconde copie du match, avec la même graine et les mêmes
 * ordres, est jouée d'avance sans écran : elle dit où sont les occasions. Le vrai match garde ensuite exactement les
 * mêmes pas de temps ; seul le nombre de pas joués par seconde change.
 */
export const DUREE = 150;
/** Pas joués par seconde pendant une action : un peu plus vite que la vitesse normale. */
const LECTURE = 50;
const AVANT = 180,
  APRES = 70;
/** Part du temps gardée pour traverser le reste du match. */
const TRAVERSEE = 0.2;

/** `creer()` rend le match à lire d'avance. `avancer(ms)` rend vrai quand tout est lu. */
export function eclairer(creer) {
  const m = creer(),
    moments = [];
  let faits = 0,
    xg = [0, 0],
    tab = null;
  const noter = (poids, avant = AVANT, apres = APRES) =>
    moments.push({ de: Math.max(0, m.pas - avant), a: m.pas + apres, poids });
  return {
    resultat: { fin: 0, moments },
    avancer(ms) {
      const limite = performance.now() + ms;
      while (m.phase !== 'end') {
        for (let k = 0; k < 50 && m.phase !== 'end'; k++) {
          m.step();
          m.T.forEach((T, i) => {
            if (T.s.xg > xg[i] + 0.04) noter(T.s.xg - xg[i]);
            xg[i] = T.s.xg;
          });
          for (; faits < m.events.length; faits++) {
            const e = m.events[faits];
            if (e.type === 'goal') noter(10, 200, 90);
            else if (e.type === 'red') noter(6, 80, 50);
            else if (e.type === 'injury') noter(3, 60, 40);
            else if (e.type === 'forme') noter(4, 10, 60);
            else if (e.type === 'tab') tab = m.pas;
          }
        }
        if (performance.now() > limite) return false;
      }
      this.resultat.fin = m.pas;
      if (tab !== null) moments.push({ de: tab, a: m.pas, poids: 20 });
      return true;
    },
  };
}
const reunir = (l) => {
  const r = [];
  for (const x of [...l].sort((a, b) => a.de - b.de)) {
    const d = r.at(-1);
    if (d && x.de <= d.a + 40) d.a = Math.max(d.a, x.a);
    else r.push({ de: x.de, a: x.a });
  }
  return r;
};
const longueur = (l, depuis) => l.reduce((s, x) => s + Math.max(0, x.a - Math.max(x.de, depuis)), 0);
/** Moments à montrer dans le temps donné, du plus important au moins important. */
export function choisirMoments(moments, fin, depuis, secondes) {
  const place = secondes * (1 - TRAVERSEE) * LECTURE;
  let gardes = [];
  for (const x of moments.filter((y) => y.a > depuis).sort((a, b) => b.poids - a.poids || a.de - b.de)) {
    const essai = reunir([...gardes, { ...x, a: Math.min(x.a, fin) }]);
    /* un but, une expulsion ou une séance de tirs au but se voit toujours */
    if (x.poids >= 6 || longueur(essai, depuis) <= place) gardes = essai;
  }
  return gardes;
}
/** Vitesse du moment : { pas: pas par seconde, montre: action à l'écran, vers: prochain moment }. */
export function rythme(pas, moments, fin, reste) {
  const ici = moments.find((x) => pas >= x.de && pas < x.a),
    aVoir = longueur(moments, pas),
    /* trop d'actions pour le temps prévu : la lecture accélère un peu plutôt que d'en sauter une */
    lecture = Math.max(LECTURE, aVoir / Math.max(0.5, reste * 0.93));
  if (ici) return { pas: lecture, montre: true, vers: null };
  const vide = Math.max(1, fin - pas - aVoir),
    temps = Math.max(0.25, reste - aVoir / lecture);
  return { pas: Math.max(LECTURE, vide / temps), montre: false, vers: moments.find((x) => x.de > pas) ?? null };
}
