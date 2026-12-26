/** Choix de la vitesse pendant le match. */
const VITESSES = [1, 1.5, 2, 3, 4, 5];

export function creerVitesse(el) {
  let valeur = 1;
  const marquer = () => {
    for (const b of el.children) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === valeur));
  };
  for (const v of VITESSES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.v = v;
    b.textContent = `${String(v).replace('.', ',')}×`;
    b.onclick = () => {
      valeur = v;
      marquer();
    };
    el.append(b);
  }
  marquer();
  return {
    get valeur() {
      return valeur;
    },
    montrer(oui) {
      el.hidden = !oui;
    },
  };
}
