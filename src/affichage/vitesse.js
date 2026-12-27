/** Choix de la vitesse pendant le match. */
const VITESSES = [1, 1.5, 2, 3, 4, 5];

export function creerVitesse(el) {
  let valeur = 1,
    forts = false;
  const bascule = document.createElement('button');
  const marquer = () => {
    for (const b of el.children) b.setAttribute('aria-pressed', String(!forts && Number(b.dataset.v) === valeur));
    bascule.setAttribute('aria-pressed', String(forts));
  };
  for (const v of VITESSES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.v = v;
    b.textContent = `${String(v).replace('.', ',')}×`;
    b.onclick = () => {
      valeur = v;
      if (forts) api.basculer(false);
      marquer();
    };
    el.append(b);
  }
  bascule.type = 'button';
  bascule.className = 'forts';
  bascule.textContent = 'Temps forts';
  bascule.title = 'Le résumé du match en trois à cinq minutes';
  bascule.onclick = () => api.basculer(!forts);
  el.append(bascule);
  const api = {
    /** Appelée quand le mode change. */
    surTempsForts: null,
    get tempsForts() {
      return forts;
    },
    cocher(oui) {
      forts = oui;
      marquer();
    },
    basculer(oui) {
      api.cocher(oui);
      api.surTempsForts?.(oui);
    },
    get valeur() {
      return valeur;
    },
    montrer(oui) {
      el.hidden = !oui;
    },
  };
  marquer();
  return api;
}
