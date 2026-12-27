/** Presse : l'entretien en cours, question après question, et la liste des entretiens passés. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, pluriel } from '../noyau/format.js';
import { bouton, carte, fiche, ligneMatch, puce, vide } from '../composants/elements.js';

const STATUTS = {
  invite: ['Vous êtes attendu', 'accent'],
  cours: ['En cours', 'accent'],
  fini: ['Terminé', 'bon'],
  quitte: ['Quitté avant la fin', 'moyen'],
  refuse: ['Refusé', ''],
  delegue: ['Confié à l’adjoint', ''],
  expire: ['Sans réponse', ''],
};
const GENRES = { avant: 'Avant-match', apres: 'Après-match', point: 'Point presse' };
const RELATIONS = {
  medias: ['Relations avec les médias', 'faComments'],
  supporters: ['Supporters', 'faPeopleGroup'],
  image: ['Votre image', 'faStar'],
};
const BILAN = {
  'medias+': 'Les journalistes ont apprécié l’échange.',
  'medias-': 'Les journalistes sont restés sur leur faim.',
  'supporters+': 'Les supporters ont aimé vos réponses.',
  'supporters-': 'Les supporters ont mal pris certains propos.',
  'direction+': 'Vos dirigeants ont trouvé le ton juste.',
  'direction-': 'Vos dirigeants auraient préféré plus de retenue.',
  'groupe+': 'Vos joueurs se sentent défendus.',
  'groupe-': 'Certains joueurs ont relevé vos critiques.',
};

export function presse(ctx) {
  const { s } = ctx;
  if (!s.presse)
    return {
      titre: 'Presse',
      corps: vide(
        'faComments',
        'Aucun entretien ici.',
        null,
        'Les journalistes interrogent les managers dans une carrière.',
      ),
    };
  return ctx.id ? entretien(ctx) : liste(ctx);
}

function liste(ctx) {
  const { s } = ctx,
    { relations, historique, attente } = s.presse,
    non = s.refus('presse', { choix: 'convoquer' });
  return {
    titre: 'Presse',
    fil: [['Messagerie', 'messagerie']],
    corps: h`<div class="grille"><div class="c4">${carte(
      'Autour de vous',
      h`<ul class="relations">${relations.map(([k, mot]) => h`<li>${icone(RELATIONS[k][1])}<span>${RELATIONS[k][0]}</span><b>${mot}</b></li>`)}</ul><p class="doux">Vos paroles comptent, vos résultats davantage.</p>`,
    )}</div><div class="c8">${carte(
      'Prendre la parole',
      attente
        ? h`<p>Un journaliste attend votre réponse.</p>${bouton('Ouvrir l’entretien', { href: lien(`presse/${attente}`), genre: 'fort', icone: 'faComments' })}`
        : h`<p>Vous pouvez réunir la presse vous-même, une fois par semaine.</p>${bouton('Réunir la presse', { action: 'convoquer', icone: 'faBullhorn', raison: non })}`,
    )}${carte(
      'Entretiens récents',
      historique.length
        ? h`<ul class="simple entretiens">${historique.map((e) => h`<li><time>${date(e.date, 'courte')}</time><a href="${lien(`presse/${e.id}`)}"><b>${GENRES[e.genre]}</b><small>${e.journaliste}${e.reponses ? ` · ${pluriel(e.reponses, 'réponse')}` : ''}</small></a>${puce(...STATUTS[e.statut])}</li>`)}</ul>`
        : vide('faComments', 'Aucun entretien pour l’instant.', null, 'Les invitations arrivent dans la messagerie.'),
    )}</div></div>`,
    actions: {
      convoquer: async () => {
        const id = await ctx.agir('presse', { choix: 'convoquer' });
        if (id) ctx.aller(`presse/${id}`);
        else ctx.avis('Aucun journaliste ne s’est déplacé.');
      },
    },
  };
}

const echange = (x) =>
  h`<li><p class="dit-question">${x.question}</p><p class="dit-reponse">${x.reponse}</p><p class="dit-reaction">${x.reaction}</p></li>`;

function entretien(ctx) {
  const { s, id } = ctx,
    e = s.entretien(id);
  if (!e)
    return {
      titre: 'Entretien introuvable',
      fil: [['Presse', 'presse']],
      corps: vide(
        'faComments',
        'Cet entretien n’est plus dans les archives.',
        bouton('Voir la presse', { href: lien('presse') }),
      ),
    };
  const m = e.matchId && s.match(e.matchId),
    n = e.question ? e.question.etape + 1 : e.passe.length,
    der = e.passe.at(-1),
    j = e.journaliste;
  const actif = () => {
    const q = e.question;
    return h`<section class="carte entretien" aria-labelledby="question"><div class="entretien-suivi"><span>Question ${n} sur ${e.prevu}</span><i role="progressbar" aria-label="Avancement de l’entretien" aria-valuemin="0" aria-valuemax="${e.prevu}" aria-valuenow="${n}"><b style="--v:${(100 * n) / e.prevu}%"></b></i></div>${
      der ? h`<div class="entretien-avant" role="status"><p>${der.reponse}</p><small>${der.reaction}</small></div>` : ''
    }<p class="entretien-qui">${icone('faComments')}<b>${j.nom}</b> ${j.media}</p><h2 id="question" tabindex="-1">${q.texte}</h2><div class="reponses" role="group" aria-label="Vos réponses">${q.options.map(
      (o, i) =>
        h`<button type="button" class="reponse" data-a="repondre" data-id="${o.id}"><span aria-hidden="true">${'ABCDE'[i]}</span>${o.texte}</button>`,
    )}</div><footer class="rang">${bouton('Éluder la question', { action: 'eluder', genre: 'doux' })}${bouton('Mettre fin à l’entretien', { action: 'quitter', genre: 'doux', icone: 'faArrowRightFromBracket' })}</footer></section>`;
  };
  const invitation = () => {
    const delegue = s.refus('presse', { id, choix: 'deleguer' });
    return h`<section class="carte entretien"><p class="entretien-qui">${icone('faComments')}<b>${j.nom}</b> ${j.media}</p><h2 tabindex="-1" id="question">${j.nom} souhaite vous interroger</h2><p>${j.profil}. Comptez ${e.prevu} questions environ. Vous pourrez éluder une question ou partir avant la fin.</p><footer class="rang">${bouton('Répondre à la presse', { action: 'participer', genre: 'fort', icone: 'faComments' })}${bouton(e.adjoint ? `Envoyer ${e.adjoint}` : 'Envoyer l’adjoint', { action: 'deleguer', raison: delegue })}${bouton('Refuser', { action: 'refuser', genre: 'doux' })}</footer><p class="doux">Rien ne presse : le calendrier continue sans attendre votre réponse.</p></section>`;
  };
  const termine = () =>
    h`<section class="carte entretien"><h2 tabindex="-1" id="question">${
      {
        fini: 'Entretien terminé',
        quitte: 'Vous avez quitté la salle',
        refuse: 'Vous avez refusé l’entretien',
        delegue: 'Votre adjoint a répondu à la presse',
        expire: 'L’invitation a expiré',
      }[e.statut]
    }</h2>${e.bilan?.length ? h`<ul class="simple">${e.bilan.map((k) => h`<li>${BILAN[k]}</li>`)}</ul>` : h`<p>${e.passe.length ? 'Vos propos sont passés sans faire de vagues.' : e.statut === 'expire' ? 'Personne ne vous en tient rigueur.' : 'Les journalistes ont pris note.'}</p>`}<footer class="rang">${bouton('Retour à la presse', { href: lien('presse'), genre: 'fort' })}${e.passe.length ? bouton('Voir les articles', { href: lien('monde') }) : ''}</footer></section>`;
  const agir = async (x) => {
    await ctx.agir('presse', { id, ...x });
    ctx.redessiner();
    const q = document.getElementById('question');
    q?.focus({ preventScroll: true });
    q?.closest('.entretien')?.scrollIntoView({ block: 'nearest' });
  };
  return {
    titre: e.titre,
    fil: [
      ['Messagerie', 'messagerie'],
      ['Presse', 'presse'],
    ],
    corps: h`<div class="grille"><div class="c8">${e.statut === 'invite' ? invitation() : e.question ? actif() : termine()}${e.passe.length > (e.question ? 1 : 0) ? carte('Vos échanges', h`<ol class="echanges">${(e.question ? e.passe.slice(0, -1) : e.passe).map(echange)}</ol>`, { cls: 'fil-echanges' }) : ''}</div><div class="c4">${carte(
      'Le journaliste',
      fiche([
        ['Nom', j.nom],
        ['Média', j.media],
        ['Profil', j.profil],
        ['Date', date(e.date)],
      ]),
    )}${m ? carte('La rencontre', ligneMatch(s, m)) : ''}</div></div>`,
    actions: {
      participer: () => agir({ choix: 'participer' }),
      deleguer: () => agir({ choix: 'deleguer' }),
      refuser: () => agir({ choix: 'refuser' }),
      repondre: (b) => agir({ choix: 'repondre', etape: e.question.etape, reponse: b.dataset.id }),
      eluder: () => agir({ choix: 'eluder', etape: e.question.etape }),
      quitter: async () => {
        if (
          await ctx.confirmer({
            titre: 'Mettre fin à l’entretien',
            texte: 'Partir avant la fin déplaît un peu aux journalistes. Vos réponses déjà données restent valables.',
            oui: 'Quitter la salle',
          })
        )
          await agir({ choix: 'quitter' });
      },
    },
  };
}
