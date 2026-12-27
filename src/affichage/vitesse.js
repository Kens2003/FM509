/** Choix de la vitesse pendant le match. */
export const VITESSES = [1, 1.25, 1.5, 2, 3, 4, 5];

/** `depart` : vitesse retenue lors du dernier match ; `retenir` : appelé quand elle change. */
export function creerVitesse(el, { depart = 1, retenir } = {}) {
  let valeur = VITESSES.includes(depart) ? depart : 1,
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
      retenir?.(v);
      if (forts) api.basculer(false);
      marquer();
    };
    el.append(b);
  }
  bascule.type = 'button';
  bascule.className = 'forts';
  bascule.textContent = 'Temps forts';
  bascule.title = 'Le résumé du match en deux à cinq minutes';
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
