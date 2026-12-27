/** Bandeau bref : but, carton, remplacement, blessure, mi-temps, fin. */
const COULEURS = { yellow: '#ffd21f', red: '#e0342b' };

const texte = (m, e) => {
  if (e.type === 'goal') return `But pour ${m.data[e.team].article} : ${e.text}`;
  if (e.type === 'eclair') return `Inspiration de ${e.text}`;
  if (e.type === 'poteau') return e.text.includes('barre') ? 'Barre !' : 'Poteau !';
  if (e.type === 'yellow') return `Carton jaune : ${e.text}`;
  if (e.type === 'half' || e.type === 'end') return `${e.text}, ${m.score.join(' – ')}`;
  return e.text;
};

export function creerBandeau(el) {
  let lu = 0,
    file = [],
    actuel = null;
  return {
    reset() {
      lu = 0;
      file = [];
      actuel = null;
      el.className = '';
    },
    maj(m, dt) {
      while (lu < m.events.length) {
        const e = m.events[lu++];
        if (e.type === 'goal') file = file.filter((q) => q.type !== 'sub');
        file.push(e);
      }
      if (actuel) {
        actuel.reste -= dt;
        if (actuel.reste < 0.3 || (file.length && actuel.reste < 1)) el.classList.remove('vu');
        if (actuel.reste <= 0) actuel = null;
      }
      if (actuel || !file.length) return;
      const e = file.shift(),
        but = e.type === 'goal';
      actuel = { reste: but ? 4 : 2.6 };
      el.className = but ? 'vu but' : 'vu';
      el.firstElementChild.style.background =
        COULEURS[e.type] || (e.team < 0 ? '#9db0a4' : m.data[e.team].couleurs.maillot);
      el.lastElementChild.textContent = texte(m, e);
    },
  };
}
