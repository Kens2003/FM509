/**
 * Ce qui retient le calendrier. Une même décision s'ouvre toujours au même endroit, avec les mêmes touches ; fermer la
 * fenêtre ne décide rien. Appelé par « Continuer ».
 */
import { h } from './noyau/html.js';
import { icone } from './noyau/icones.js';
import { lien } from './noyau/routeur.js';
import { date, euros } from './noyau/format.js';
import { ecusson } from './composants/dessins.js';
import { ligneMatch } from './composants/elements.js';

const touche = (t) => h`<kbd aria-hidden="true">${t}</kbd>`;

/** Ce que le calendrier attend, en une ligne, sous le bouton « Continuer ». */
export const raisonDe = (a) =>
  !a
    ? null
    : ({ decision: 'Décision à prendre', offre: a.raison, presse: 'La presse attend', match: null, saison: null }[
        a.type
      ] ?? null);

async function presse(ctx, a) {
  const { s } = ctx,
    e = s.entretien(a.id);
  if (!e || e.statut === 'cours') return ctx.aller(`presse/${a.id}`);
  const m = e.matchId && s.match(e.matchId),
    non = s.refus('presse', { id: a.id, choix: 'deleguer' });
  const r = await ctx.fenetre({
    titre: e.titre,
    cls: 'attente-decision',
    corps: h`<p class="evenement-de">${icone('faComments')}<span><b>${e.journaliste.nom}</b>, ${e.journaliste.media}</span></p><p>${e.motif}</p>${m && ligneMatch(s, m)}<p class="pause">Le calendrier est en pause. Choisissez qui répond à la presse.</p>${non && h`<p class="doux">${non}</p>`}`,
    boutons: [
      { id: 'refuser', nom: h`Refuser et continuer ${touche('X')}`, touche: 'x', genre: 'doux' },
      { id: 'deleguer', nom: h`Envoyer l’adjoint ${touche('A')}`, touche: 'a', raison: non },
      { id: 'participer', nom: h`Participer ${touche('Espace')}`, touche: ' ', genre: 'fort' },
    ],
    surAction: (choix) => ctx.agir('presse', { id: a.id, choix }),
  });
  if (r === 'participer') ctx.aller(`presse/${a.id}`);
  else if (r && r !== 'lien') {
    ctx.avis(r === 'deleguer' ? `${e.adjoint} répondra à la presse` : 'Entretien refusé');
    ctx.redessiner();
  }
}
/** Une ou plusieurs offres pour le même joueur, dans un seul dossier. */
async function offre(ctx, a) {
  const { s } = ctx,
    j = s.joueur(a.joueurId),
    l = s.offres.filter((o) => o.sens === 'recue' && o.joueurId === a.joueurId && o.statut === 'attente');
  const o = l.find((x) => x.id === a.id) ?? l[0];
  if (!o) return ctx.aller('transferts?onglet=offres');
  const ids = l.map((x) => x.id),
    chaque = async (x) => {
      for (const id of ids) await ctx.agir('repondreOffre', { id, ...x });
    };
  const r = await ctx.fenetre({
    titre: l.length > 1 ? `${l.length} offres pour ${j.nom}` : `Offre pour ${j.nom}`,
    cls: 'attente-decision',
    corps: h`<ul class="simple">${l.map(
      (x) =>
        h`<li>${ecusson(s.club(x.clubId), 30)}<span><b>${s.club(x.clubId)?.nom}</b><small>${x.type}, réponse avant le ${date(x.echeance)}</small></span><b>${euros(x.montant)}</b></li>`,
    )}</ul><p class="pause">Le calendrier est en pause. Une offre formelle mérite une réponse.</p>`,
    boutons: [
      { id: 'protege', nom: h`Refuser, intransférable ${touche('I')}`, touche: 'i', genre: 'doux' },
      { id: 'refuser', nom: h`Refuser ${touche('X')}`, touche: 'x' },
      { id: 'tard', nom: h`Mettre en pause ${touche('P')}`, touche: 'p' },
      { id: 'voir', nom: h`Ouvrir le dossier ${touche('Espace')}`, touche: ' ', genre: 'fort' },
    ],
    surAction: async (choix) => {
      if (choix === 'refuser') await chaque({ choix: 'refuser' });
      if (choix === 'tard') await chaque({ choix: 'suspendre' });
      if (choix === 'protege') await ctx.agir('intransferable', { joueurId: j.id, oui: true });
    },
  });
  if (r === 'voir') ctx.aller(`offre/${o.id}`);
  else if (r && r !== 'lien') {
    ctx.avis(
      {
        refuser: 'Offre refusée',
        tard: 'Discussion en pause pendant trente jours',
        protege: `${j.nom} est déclaré intransférable`,
      }[r],
    );
    ctx.redessiner();
  }
}
/** Ouvre la première décision en attente. */
export async function ouvrirAttente(ctx, a) {
  if (a.type === 'presse') return presse(ctx, a);
  if (a.type === 'offre') return offre(ctx, a);
  return ctx.aller(`messagerie/${a.id}`);
}
/** La sauvegarde a échoué : on réessaie, ou l'on revient au dernier état enregistré. */
export const echecSauvegarde = (ctx, texte, { enregistrer, revenir }) =>
  ctx.fenetre({
    titre: 'La partie n’a pas pu être enregistrée',
    corps: h`<p>${texte}</p><p class="doux">Rien n’est perdu tant que cette page reste ouverte. Vous pouvez aussi exporter votre carrière depuis les <a href="${lien('parametres')}">paramètres</a>.</p>`,
    boutons: [
      { id: 'revenir', nom: 'Revenir au dernier état enregistré' },
      { id: 'encore', nom: 'Réessayer l’enregistrement', genre: 'fort' },
    ],
    surAction: (id) => (id === 'encore' ? enregistrer() : revenir()),
  });
