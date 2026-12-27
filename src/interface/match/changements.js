/**
 * Panneau « Tactique » pendant un match : remplacements, système et style. Rien ne change sans la validation du
 * manager ; l'ordre part au moteur, qui l'applique au prochain arrêt de jeu.
 */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { bouton } from '../composants/elements.js';
import { maillot } from '../composants/dessins.js';
import { FORMATIONS } from '../tactique/formations.js';
import { CONSIGNES, STYLES, appliquerStyle } from '../tactique/composition.js';
import { PHASES, axeDe, choixDe } from '../../tactique/consignes.js';
import { apercu } from '../tactique/apercu.js';
import { styleAttaque, styleDefense } from '../../tactique/styles.js';
import { aptitudeAu } from '../../tactique/onze.js';

const energie = (n) =>
  h`<span class="energie ${n < 50 ? 'basse' : n < 70 ? 'moyenne' : ''}" title="Énergie">${icone('faBolt')}${n} %</span>`;

export function changements(zone, { match: m, camp, tenue, avis, fermer }) {
  const T = m.T[camp],
    e = m.direction.etat[camp],
    choix = new Map();
  let formation = e.formation,
    style = '',
    ouvert = false,
    erreur = null;
  /** Consignes changées une à une depuis ce panneau ; elles passent après le style choisi. */
  const fines = {};
  const consignes = () => ({ ...CONSIGNES, ...e.consignes, ...(style && appliquerStyle(style)), ...fines });
  const vue = (p) => e.vues.get(p.tr.cle),
    poste = (p) => e.postes.get(p.tr.cle) ?? 'MC';
  function rendre() {
    const { max, fenetres } = m.droits,
      reste = max - T.subs - choix.size,
      c = consignes(),
      libres = T.bench.filter((b) => ![...choix.values()].includes(b.tr.cle));
    const y = zone.scrollTop;
    zone.innerHTML = h`<header><h2>Tactique</h2><button type="button" class="btn-ic" data-a="fermer" aria-label="Fermer">${icone('faXmark')}</button></header>
      <div class="droits"><span><b>${Math.max(0, reste)}</b> ${reste > 1 ? 'remplacements restants' : 'remplacement restant'}</span><span><b>${Math.max(0, fenetres - T.fen)}</b> ${fenetres - T.fen > 1 ? 'arrêts restants' : 'arrêt restant'}</span></div>
      <p class="doux">${m.pause ? 'À la pause, les changements ne coûtent aucun arrêt.' : 'Appliqué au prochain arrêt de jeu. Plusieurs changements ensemble ne coûtent qu’un arrêt.'}</p>
      <form><ul class="feuille changements">${T.ps.map((p) => {
        const po = poste(p),
          pris = choix.get(p.tr.cle),
          l = [...libres, ...T.bench.filter((b) => b.tr.cle === pris)]
            .filter((b) => b.gk === p.gk)
            .sort((a, b) => aptitudeAu(vue(b), po) - aptitudeAu(vue(a), po));
        return h`<li>${maillot(tenue, p.num, { taille: 26 })}<span class="ch-qui"><b>${p.name}</b><small>${po}${p.yellow ? ' · averti' : ''}${p.hurt ? ' · blessé' : ''}</small></span>${energie(m.energie(p))}<label><span class="invisible">Remplacer ${p.name} par</span><select name="${p.tr.cle}"><option value="">Garder</option>${l.map((b) => h`<option value="${b.tr.cle}"${b.tr.cle === pris ? brut(' selected') : ''}>${b.name}</option>`)}</select></label></li>`;
      })}</ul>
      <div class="champs"><label class="champ"><span>Système</span><select name="formation">${Object.keys(FORMATIONS).map((f) => h`<option${f === formation ? brut(' selected') : ''}>${f}</option>`)}</select></label><label class="champ"><span>Style</span><select name="style"><option value="">Garder les consignes</option>${Object.entries(STYLES).map(([k, x]) => h`<option value="${k}"${k === style ? brut(' selected') : ''}>${x.nom}</option>`)}</select></label></div>
      <p class="doux">Avec le ballon : ${styleAttaque(c).nom}. Sans le ballon : ${styleDefense(c).nom}.</p>
      <details class="consignes-direct"${ouvert ? brut(' open') : ''}><summary>Consignes détaillées</summary><div class="rang">${apercu(formation, c, { vue: 'avec' })}${apercu(formation, c, { vue: 'sans' })}</div>${PHASES.map(
        (f) =>
          h`<fieldset><legend>${f.nom}</legend>${f.axes.map(([axe, nom, l]) => h`<label class="champ"><span>${nom}</span><select name="axe:${axe}">${l.map((x, i) => h`<option value="${i}"${i === choixDe(axe, c[axe]) ? brut(' selected') : ''}>${x[1]}</option>`)}</select></label>`)}</fieldset>`,
      )}</details>
      ${erreur && h`<p class="erreur-bloc" role="alert">${erreur}</p>`}</form>
      <div class="rang">${bouton('Valider', { action: 'validerChangements', genre: 'fort', icone: 'faCheck' })}${bouton('Annuler', { action: 'fermer', genre: 'discret' })}</div>`;
    zone.querySelector('.consignes-direct').ontoggle = (ev) => (ouvert = ev.target.open);
    zone.scrollTop = y;
  }
  zone.onchange = (ev) => {
    const { name, value } = ev.target;
    erreur = null;
    if (name === 'formation') formation = value;
    else if (name === 'style') style = value;
    else if (name.startsWith('axe:')) {
      const axe = name.slice(4);
      fines[axe] = axeDe(axe)[2][+value][0];
    } else if (value) choix.set(name, value);
    else choix.delete(name);
    rendre();
    zone.querySelector(`[name="${name}"]`)?.focus();
  };
  rendre();
  return {
    valider() {
      const l = [...choix].map(([sort, entre]) => ({ sort, entre })),
        ordre = { t: camp };
      if (l.length) {
        erreur = m.refusChangements(camp, l);
        if (erreur) return rendre();
        ordre.changements = l;
      }
      if (formation !== e.formation) ordre.formation = formation;
      if (style || Object.keys(fines).length) ordre.consignes = consignes();
      if (Object.keys(ordre).length > 1) {
        m.ordonner(ordre);
        avis(m.pause ? 'Changements faits' : 'Ordre transmis : appliqué au prochain arrêt');
      }
      fermer();
    },
  };
}
