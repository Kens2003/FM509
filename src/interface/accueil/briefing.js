/** Premier jour : le directeur sportif présente le club, l'effectif et une formation. S'ouvre aussi depuis l'aide. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { euros, pluriel, salaire } from '../noyau/format.js';
import { ecusson, maillot, miniTerrain } from '../composants/dessins.js';
import { bouton, etatJoueur, indisponible, vide } from '../composants/elements.js';
import { FORMATIONS, POSTES } from '../tactique/formations.js';
import * as C from '../tactique/composition.js';
import { candidats, manques, qualites, recommander, ROLES } from '../tactique/recommandation.js';

const ONGLETS = [
  ['club', 'Le club'],
  ['effectif', 'L’effectif'],
  ['formation', 'Formation'],
];
const ligne = (s, j, texte) =>
  h`<li>${maillot(s.monClub.tenue, j.numero, { taille: 34 })}<div><b>${j.nom}</b><small>${texte}</small></div>${etatJoueur(s, j)}</li>`;

const club = (s) => {
  const f = s.finances,
    n = s.effectif().length;
  return h`<p class="mot-ds">Bienvenue à ${s.monClub.nom}. Voici ce que la direction attend de vous, et ce dont vous disposez.</p>
    <h3>Objectifs</h3><ul class="objectifs-briefing">${s.objectifs.map((o) => h`<li>${icone('faBullseye')}<b>${o.nom}</b><small>${o.importance}</small></li>`)}</ul>
    ${
      f &&
      h`<h3>Moyens</h3><dl class="moyens"><div><dt>Pour les transferts</dt><dd>${euros(f.transferts.initial - f.transferts.utilise - f.transferts.engage)}</dd></div><div><dt>Masse salariale</dt><dd>${salaire(f.salaires.utilise)}</dd><small>Plafond : ${salaire(f.salaires.plafond)}</small></div><div><dt>En caisse</dt><dd>${euros(f.tresorerie)}</dd></div><div><dt>Effectif</dt><dd>${pluriel(n, 'joueur')}</dd></div></dl>`
    }`;
};
const effectif = (s, conseil) => {
  const l = s.effectif(),
    peu = manques(l, conseil?.formation ?? s.monClub.jeu?.formation ?? '4-3-3');
  return h`<div class="deux-listes"><section><h3>Vos meilleurs joueurs</h3><ul class="joueurs-briefing">${[...l]
    .sort((a, b) => b.moy - a.moy)
    .slice(0, 5)
    .map((j) => ligne(s, j, `${POSTES[j.poste]} · MOY ${j.moy}`))}</ul></section><section><h3>Postes à renforcer</h3>${
    peu.length
      ? h`<ul class="joueurs-briefing">${peu
          .slice(0, 5)
          .map(
            (x) =>
              h`<li><abbr>${x.poste}</abbr><div><b>${POSTES[x.poste]}</b><small>${x.nb ? pluriel(x.nb, 'joueur') : 'Aucun joueur'} pour ${pluriel(x.besoin, 'place')} et ${x.besoin > 1 ? 'leurs doublures' : 'sa doublure'}</small></div></li>`,
          )}</ul>`
      : h`<p>Chaque poste a un titulaire et un remplaçant.</p>`
  }</section></div>`;
};
const formation = (s, conseil, role) => {
  const l = s.effectif(),
    trois = candidats(l, role);
  return h`${
    conseil
      ? h`<section class="conseil-formation">${miniTerrain(
          FORMATIONS[conseil.formation].postes.map((p, i) => ({
            ...{ x: p.x, y: p.y, r: 4.6, fort: true },
            texte: s.joueur(conseil.xi[i]).numero,
          })),
          { titre: `Formation ${conseil.formation}`, cls: 'moyen' },
        )}<div><h3>Je vous conseille le ${conseil.formation}</h3><ul class="pour-contre">${conseil.raisons.map((r) => h`<li class="pour">${icone('faCheck')}${r}</li>`)}${conseil.reserve && h`<li class="contre-un">${icone('faTriangleExclamation')}${conseil.reserve}</li>`}</ul>${bouton('Adopter cette formation', { action: 'aucune', icone: 'faChessBoard', attrs: { 'data-adopter': '' } })}</div></section>`
      : vide('faChessBoard', 'Il faut onze joueurs disponibles pour vous conseiller une formation.')
  }<h3>Qui peut jouer à ce poste ?</h3><div class="roles" role="group" aria-label="Poste">${ROLES.map((p) => h`<button type="button" data-role="${p}" aria-pressed="${String(p === role)}" title="${POSTES[p]}">${p}</button>`)}</div><p class="doux">${POSTES[role]}${trois.length && trois.length < 3 ? ` : ${pluriel(trois.length, 'seul joueur connaît', 'joueurs seulement connaissent')} ce poste` : ''}</p>${
    trois.length
      ? h`<ol class="joueurs-briefing">${trois.map((j) => {
          const autre = j.poste !== role ? `${POSTES[j.poste]} de métier · ` : '';
          return ligne(
            s,
            j,
            `${autre}MOY ${j.moy} · ${qualites(j)
              .map(([k, v]) => `${k} ${v}`)
              .join(', ')}`,
          );
        })}</ol>`
      : h`<p>Personne dans l’effectif ne connaît ce poste.</p>`
  }`;
};

/** Ouvre le briefing. Rend 'tuto', 'sauter' ou null (fermé). */
export function ouvrirBriefing(ctx, { premier = true } = {}) {
  const { s } = ctx,
    conseil = recommander(
      s.effectif().filter((j) => !indisponible(j)),
      s.monClub.jeu?.formation,
    );
  let onglet = 'club',
    role = 'BU';
  const vue = {
      club: () => club(s),
      effectif: () => effectif(s, conseil),
      formation: () => formation(s, conseil, role),
    },
    dessin = () =>
      h`<div class="tete-briefing">${ecusson(s.monClub, 56)}<div><b>${s.staff.find((x) => x.nom && /directeur sportif/i.test(x.metier ?? x.role ?? ''))?.nom ?? 'Votre directeur sportif'}</b><small>${s.monClub.nom} · Saison ${s.saison}</small></div></div><div class="segments compact onglets-briefing" role="tablist">${ONGLETS.map(([k, n]) => h`<button type="button" role="tab" data-onglet="${k}" aria-selected="${String(k === onglet)}" aria-pressed="${String(k === onglet)}">${n}</button>`)}</div><div class="vue-briefing" role="tabpanel">${brut(vue[onglet]())}</div>`;
  return ctx.fenetre({
    titre: premier ? 'Votre premier jour' : 'Le point avec le directeur sportif',
    cls: 'briefing',
    large: true,
    corps: dessin(),
    boutons: premier
      ? [
          { id: 'sauter', nom: 'Sauter le tutoriel' },
          { id: 'tuto', nom: 'Commencer le tutoriel', genre: 'fort' },
        ]
      : [{ id: 'fermer', nom: 'Fermer' }],
    monter(d) {
      const z = d.querySelector('.fenetre-corps');
      z.addEventListener('click', async (e) => {
        const o = e.target.closest('[data-onglet]')?.dataset.onglet,
          p = e.target.closest('[data-role]')?.dataset.role,
          b = e.target.closest('[data-adopter]');
        if (b) {
          const base = C.normaliser(s.compo ?? C.vierge(conseil.formation), s.effectif()),
            tous = [...base.xi.filter(Boolean), ...base.banc];
          await ctx.agir('compo', {
            ...{ ...base, formation: conseil.formation, xi: conseil.xi, prevus: [] },
            banc: tous.filter((id) => !conseil.xi.includes(id)),
          });
          b.disabled = true;
          b.querySelector('span').textContent = 'Formation adoptée';
          return;
        }
        if (!o && !p) return;
        if (o) onglet = o;
        if (p) role = p;
        z.innerHTML = dessin();
        z.querySelector(o ? `[data-onglet="${o}"]` : `[data-role="${p}"]`).focus({ preventScroll: true });
      });
    },
  });
}
