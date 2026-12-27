/**
 * Fenêtres des grands événements. Trois niveaux : `info` (carte dans un coin, rien n'est bloqué), `choix` (fenêtre, on
 * peut répondre plus tard) et `bloquant` (le calendrier attend). Tout reste dans la messagerie, et rien ne se montre deux
 * fois.
 */
import { h } from './noyau/html.js';
import { icone } from './noyau/icones.js';
import { lien } from './noyau/routeur.js';
import { date, ecartJours } from './noyau/format.js';
import { bouton, riche } from './composants/elements.js';

const ICONES = {
  ...{
    contrat: 'faFileSignature',
    licenciement: 'faTriangleExclamation',
    offreClub: 'faBriefcase',
    offre: 'faHandshake',
  },
  ...{ transfert: 'faRightLeft', blessure: 'faKitMedical', finances: 'faCoins', trophee: 'faTrophy' },
  ...{ qualification: 'faMedal', recompense: 'faStar', exceptionnel: 'faBolt' },
};
/** Au-delà, l'événement appartient au passé : il reste au courrier sans fenêtre. */
const FRAIS = 10,
  CARTES = 3;
const ouvert = (m) => m.decision && !m.decision.reponse;

/** Événements à montrer : { fenetres, cartes, vus }, les plus anciens d'abord. Aucun accès à la page. */
export function aMontrer(messages, aujourdhui) {
  const l = messages
      .filter((m) => m.evenement && !m.evenement.vu)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    frais = l.filter((m) => ecartJours(m.date, aujourdhui) <= FRAIS),
    fenetres = l.filter((m) =>
      m.evenement.niveau === 'bloquant' ? ouvert(m) : m.evenement.niveau === 'choix' && ouvert(m) && frais.includes(m),
    );
  return {
    fenetres,
    cartes: frais.filter((m) => m.evenement.niveau === 'info').slice(-CARTES),
    vus: l.map((m) => m.id),
  };
}

let pile = null;
export function retirerCartes() {
  pile?.remove();
  pile = null;
}
function montrerCarte(s, m) {
  if (!pile?.isConnected) {
    pile = document.createElement('div');
    pile.className = 'evenements';
    pile.setAttribute('role', 'status');
    document.body.append(pile);
  }
  const c = document.createElement('article');
  c.className = `evenement ${m.evenement.genre}`;
  c.innerHTML = h`${icone(ICONES[m.evenement.genre] ?? 'faCircleInfo')}<div><b>${m.objet}</b><p>${riche(s, m.corps[0])}</p><a class="lien-carte" href="${lien(`messagerie/${m.id}`)}">Lire la suite</a></div><button type="button" class="btn-ic" aria-label="Fermer">${icone('faXmark')}</button>`;
  c.querySelector('button').onclick = () => {
    c.remove();
    if (!pile?.childElementCount) retirerCartes();
  };
  pile.append(c);
  while (pile.childElementCount > CARTES) pile.firstElementChild.remove();
}
async function ouvrir(ctx, m) {
  const bloque = m.evenement.niveau === 'bloquant';
  const r = await ctx.fenetre({
    titre: m.objet,
    cls: `evenement-fenetre ${m.evenement.genre}`,
    corps: h`<p class="evenement-de">${icone(ICONES[m.evenement.genre] ?? 'faCircleInfo')}<span>${m.de} · ${date(m.date)}</span></p>${m.corps.map((p) => h`<p>${riche(ctx.s, p)}</p>`)}${m.decision.echeance && h`<p class="doux">Réponse attendue avant le ${date(m.decision.echeance)}.</p>`}${bloque ? h`<p class="doux">Le calendrier attend votre réponse.</p><div class="choix-evenement">${m.decision.options.map((o) => bouton(o.nom, { action: 'aucune', attrs: { 'data-f': o.id } }))}</div>` : ''}`,
    boutons: bloque
      ? []
      : [
          { id: ':tard', nom: 'Plus tard' },
          { id: ':voir', nom: 'Voir la proposition', genre: 'fort' },
        ],
    surAction: (id) =>
      bloque && m.decision.options.some((o) => o.id === id)
        ? ctx.agir('message', { id: m.id, reponse: id })
        : undefined,
  });
  if (r === ':voir') ctx.aller(m.lien ?? `messagerie/${m.id}`);
  else if (bloque && r && r !== 'lien') {
    ctx.avis('Décision enregistrée');
    ctx.redessiner();
  }
  return r;
}
let enCours = false;
/** Montre ce qui attend. `ici` dit si l'écran est toujours le même : sinon la suite attendra le prochain. */
export async function annoncer(ctx, ici) {
  const { s } = ctx;
  if (enCours || !s?.monde || document.querySelector('dialog[open]')) return;
  const { fenetres, cartes, vus } = aMontrer(s.messages, s.date);
  if (!vus.length) return;
  enCours = true;
  try {
    const attente = new Set(fenetres.map((m) => m.id));
    await ctx.agir('evenementVu', { ids: vus.filter((id) => !attente.has(id)) });
    for (const m of cartes) montrerCarte(s, m);
    for (const m of fenetres) {
      if (!ici()) return;
      await ctx.agir('evenementVu', { ids: [m.id] });
      if ([':voir', 'lien'].includes(await ouvrir(ctx, m))) return;
    }
  } finally {
    enCours = false;
  }
}
