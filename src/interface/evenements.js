/**
 * Fenêtres des grands événements. Trois niveaux : `info` (carte dans un coin, rien n'est bloqué), `choix` (fenêtre, on
 * peut répondre plus tard) et `bloquant` (le calendrier attend). Tout reste dans la messagerie, et rien ne se montre deux
 * fois.
 */
import { h } from './noyau/html.js';
import { icone } from './noyau/icones.js';
import { lien } from './noyau/routeur.js';
import { date, ecartJours } from './noyau/format.js';
import { preferences, regler } from './noyau/preferences.js';
import { bouton, ligneMatch, nomClub, riche } from './composants/elements.js';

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
  CARTES = 3,
  ATTENTE = 8,
  GROUPE = 4;
const ouvert = (m) => m.decision && !m.decision.reponse;

/** Événements à montrer : { fenetres, cartes, vus }, les plus anciens d'abord. Aucun accès à la page. */
export function aMontrer(messages, aujourdhui, { decision = false } = {}) {
  const l = messages
      .filter((m) => m.evenement && !m.evenement.vu)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    frais = l.filter((m) => ecartJours(m.date, aujourdhui) <= FRAIS),
    fenetres = l.filter((m) =>
      m.evenement.niveau === 'bloquant' ? ouvert(m) : m.evenement.niveau === 'choix' && ouvert(m) && frais.includes(m),
    );
  /* les nouvelles des compétitions attendent d'être plusieurs, ou qu'une grande arrive, et cèdent la place aux décisions */
  const lectures = l.filter((m) => m.evenement.niveau === 'lecture'),
    ouvre = !decision && lectures.some((m) => m.nouvelle?.fort || ecartJours(m.date, aujourdhui) >= ATTENTE);
  return {
    fenetres,
    lectures: ouvre ? lectures.slice(-GROUPE).reverse() : [],
    cartes: frais.filter((m) => m.evenement.niveau === 'info').slice(-CARTES),
    vus: l.filter((m) => ouvre || m.evenement.niveau !== 'lecture').map((m) => m.id),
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
  if (m.lien) c.dataset.lien = lien(m.lien);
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
/** Une nouvelle de compétition : le texte, les résultats, puis le haut du classement et notre place. */
export function nouvelle(s, m) {
  const { comp, matchs = [] } = m.nouvelle ?? {},
    l = matchs.map((id) => s.match(id)).filter((x) => x?.score),
    c = s.competition(comp),
    /* un sacre et une finale se passent de classement */
    cl = c && (l.length !== 1 || c.type === 'championnat') ? s.classement(comp) : null,
    lignes = cl?.[0]?.mj ? cl.filter((x, i) => i < 5 || x.clubId === s.clubId) : [];
  return h`${m.corps.map((p) => h`<p>${riche(s, p)}</p>`)}<div class="nouvelle-corps">${
    l.length > 0 && h`<div class="liste-matchs">${l.map((x) => ligneMatch(s, x, { avecDate: false }))}</div>`
  }${
    lignes.length > 0 &&
    h`<table class="tableau mini"><caption class="invisible">Classement, ${c.nom}</caption><thead><tr><th scope="col">Place</th><th scope="col">Club</th><th scope="col" class="num">Points</th></tr></thead><tbody>${lignes.map((x) => h`<tr class="${x.clubId === s.clubId ? 'nous' : ''}"><td>${x.place}</td><td>${nomClub(s.club(x.clubId), { court: true, taille: 20 })}</td><td class="num"><b>${x.pts}</b></td></tr>`)}</tbody></table>`
  }</div>`;
}
async function ouvrirNouvelles(ctx, l) {
  const r = await ctx.fenetre({
    titre: l.length > 1 ? 'Nouvelles des compétitions' : l[0].objet,
    cls: 'nouvelles',
    large: true,
    corps: h`${l.map((m) => h`<section class="nouvelle"><header>${icone('faTrophy')}${l.length > 1 && h`<h3>${m.objet}</h3>`}<small>${date(m.date)}</small></header>${nouvelle(ctx.s, m)}</section>`)}<label class="case"><input type="checkbox" name="plus-de-nouvelles" /><span>Ne plus ouvrir cette fenêtre. Les nouvelles resteront dans la messagerie.</span></label>`,
    boutons: [
      { id: 'archives', nom: 'Toutes les nouvelles' },
      { id: 'fermer', nom: 'Fermer', genre: 'fort' },
    ],
    monter: (d) =>
      d
        .querySelector('[name=plus-de-nouvelles]')
        .addEventListener('change', (e) => regler('nouvelles', !e.target.checked)),
  });
  if (r === 'archives') ctx.aller('messagerie?type=match');
  return r;
}
let enCours = false;
/** Montre ce qui attend. `ici` dit si l'écran est toujours le même : sinon la suite attendra le prochain. */
export async function annoncer(ctx, ici) {
  const { s } = ctx;
  /* la carte d'un écran que l'on vient d'ouvrir n'a plus rien à dire */
  for (const c of pile?.children ?? []) if (c.dataset.lien === location.hash) c.remove();
  if (enCours || !s?.monde || document.querySelector('dialog[open]')) return;
  const { fenetres, lectures, cartes, vus } = aMontrer(s.messages, s.date, {
    decision: ['decision', 'offre', 'presse'].includes(s.arret?.type),
  });
  if (!vus.length) return;
  enCours = true;
  try {
    const attente = new Set(fenetres.map((m) => m.id));
    await ctx.agir('evenementVu', { ids: vus.filter((id) => !attente.has(id)) });
    for (const m of cartes) if (!m.lien || lien(m.lien) !== location.hash) montrerCarte(s, m);
    for (const m of fenetres) {
      if (!ici()) return;
      await ctx.agir('evenementVu', { ids: [m.id] });
      /* l'écran montre déjà la proposition */
      if (m.lien && lien(m.lien) === location.hash) continue;
      if ([':voir', 'lien'].includes(await ouvrir(ctx, m))) return;
    }
    /* jamais avant une décision : les nouvelles passent en dernier */
    if (lectures.length && preferences.nouvelles && ici()) await ouvrirNouvelles(ctx, lectures);
  } finally {
    enCours = false;
  }
}
