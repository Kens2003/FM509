/** Emplois : postes ouverts, entretiens, propositions à négocier et à comparer, vie sans club. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { argent, date, euros, ordinal, pluriel, salaire } from '../noyau/format.js';
import {
  bouton,
  carte,
  chiffre,
  fiche,
  jauge,
  lienCarte,
  lienJoueur,
  nomClub,
  puce,
  vide,
} from '../composants/elements.js';
import { POUVOIRS } from '../../carriere/manager/contrat.js';
import { TOURS_MAX } from '../../carriere/manager/reglages.js';
import { ISSUES, tableauTour } from '../composants/negociation.js';
import { annoncer } from '../evenements.js';
import { encartDiplome, lienDossier, postesDetailles, postuler, rang } from '../composants/postes.js';

const TONS = { entretien: 'moyen', reflexion: 'accent', offre: 'bon', clos: '' };
const absent = () => ({
  titre: 'Emplois',
  corps: vide(
    'faBriefcase',
    'Les offres d’emploi se vivent dans une vraie carrière.',
    bouton('Nouvelle carrière', { href: '#/nouvelle', genre: 'fort' }),
    'L’aperçu ne simule pas le marché des entraîneurs.',
  ),
});

/* ---------- Liste ---------- */
const ligneDossier = (s, d) =>
  h`<li><a href="${lienDossier(d)}">${nomClubSimple(s, d)}<span class="dossier-etat">${puce(d.nomEtape, TONS[d.etape])}<small>${d.origine}${d.confidentiel ? ', en toute discrétion' : ''}</small></span><span class="dossier-date">${d.offre ? h`<b>${salaire(d.offre.salaire)}</b>` : ''}<small>${d.etape === 'reflexion' ? 'Réponse' : 'Avant'} le ${date(d.echeance)}</small></span>${icone('faChevronRight')}</a></li>`;
const nomClubSimple = (s, d) => h`<b>${s.club(d.clubId)?.nom ?? 'Club'}</b>`;
function comparateur(s) {
  const l = s.comparaison;
  if (!l.length) return '';
  const cellule = (v, texte) => jauge(texte, v, { cls: 'courte' });
  return carte(
    l.length > 1 ? 'Comparer vos propositions' : 'Votre proposition en chiffres',
    h`<div class="tableau-cadre" tabindex="0" role="region" aria-label="Comparaison des propositions"><table class="tableau comparateur"><thead><tr><th scope="col">Club</th><th scope="col" class="num">Garanti</th><th scope="col" class="num">Au mieux</th><th scope="col">Sécurité</th><th scope="col">Projet</th><th scope="col">Autonomie</th><th scope="col" class="num">Repère</th></tr></thead><tbody>${l.map(
      (x) =>
        h`<tr class="${x.id === 'actuel' ? 'nous' : ''}"><td>${x.id === 'actuel' ? h`${nomClub(s.club(x.clubId))}<small>Votre poste actuel</small>` : h`<a href="${lien('emplois/' + x.id)}"><b>${s.club(x.clubId).nom}</b></a>`}</td><td class="num">${euros(x.plancher)}</td><td class="num">${euros(x.maximum)}</td><td>${cellule(x.securite, 'Sécurité')}</td><td>${cellule(x.projet, 'Projet')}</td><td>${cellule(x.autonomie, 'Autonomie')}</td><td class="num"><b>${x.repere}</b></td></tr>`,
    )}</tbody></table></div><p class="doux">« Garanti » : la première année et l’indemnité d’un renvoi. « Au mieux » : contrat mené au bout avec toutes les primes. Le repère, sur 100, compte 30 % d’argent garanti, 25 % de sécurité, 25 % de projet et 20 % d’autonomie. Il ne choisit pas à votre place.</p>`,
    { ic: 'faCodeCompare' },
  );
}
function situation(s) {
  const p = s.pro,
    { autonomie, solde } = p.compte,
    pause = p.libre.pause,
    bloque = s.refus('avancer');
  return h`<div class="chiffres quatre">${chiffre('Situation', s.monClub ? s.monClub.nom : 'Sans club', { sous: p.contrat ? `Contrat jusqu’au ${date(p.contrat.fin)}` : pause ? `En pause jusqu’au ${date(pause.jusque)}` : p.diplomes.ouvert ? 'Ouvert aux propositions' : 'Un diplôme est nécessaire' })}${chiffre('Solde personnel', argent(solde))}${chiffre('Autonomie', autonomie === null ? 'Solde stable' : pluriel(autonomie, 'mois', 'mois'), { sous: autonomie === null ? 'Vos revenus couvrent vos dépenses' : 'Au rythme actuel de vos dépenses' })}${chiffre('Discussions ouvertes', s.dossiers.filter((d) => d.etape !== 'clos').length)}</div>${
    s.monClub
      ? ''
      : h`<div class="rang actions-libre">${bouton('Avancer jusqu’à la prochaine nouvelle', { action: 'avancerLoin', icone: 'faForwardFast', genre: 'fort', raison: bloque })}${pause ? bouton('Mettre fin à la pause', { action: 'finirPause', icone: 'faPlay' }) : bouton('Faire une pause', { action: 'pause', icone: 'faPause' })}${bouton('Mon espace professionnel', { href: lien('professionnel'), icone: 'faIdCard', genre: 'discret' })}</div>`
  }`;
}
/** Occuper son temps sans club : aucune de ces activités ne rapporte d'argent. */
function activites(s) {
  const x = s.pro.libre,
    carnet = x.carnet.map((y) => s.joueur(y.id)).filter(Boolean);
  return h`<div class="grille"><div class="c4">${carte(
    'Aller voir un match',
    x.matchs.length
      ? h`<ul class="simple">${x.matchs.map((m) => h`<li><time>${date(m.date, 'courte')}</time><span>${s.club(m.dom).court} – ${s.club(m.ext).court}</span>${bouton(m.prix ? `Y aller, ${argent(m.prix)}` : 'Y aller', { action: 'assister', id: m.id, genre: 'petit' })}</li>`)}</ul>`
      : h`<p class="doux">Aucune rencontre accessible cette semaine. Une visite tous les cinq jours au plus.</p>`,
    { ic: 'faEye', sous: 'Rencontrer des dirigeants, apprendre' },
  )}</div><div class="c4">${carte(
    'Carnet de joueurs',
    carnet.length
      ? h`<ul class="simple">${carnet.map((j) => h`<li>${lienJoueur(j)}<small>${s.club(j.clubId)?.nom ?? 'Libre'}</small>${bouton('Retirer', { action: 'carnet', id: j.id, genre: 'petit discret' })}</li>`)}</ul>`
      : h`<p class="doux">Notez des joueurs depuis leur fiche. Vos recruteurs reprendront le carnet dans votre prochain club.</p>`,
    { ic: 'faClipboardList', sous: `${x.carnet.length} sur 10` },
  )}</div><div class="c4">${carte(
    'Parler à la presse',
    h`<ul class="simple tribunes">${x.tribunes.map((t) => h`<li><span><b>${t.nom}</b><small>${t.texte}</small></span>${bouton('Choisir', { action: 'tribune', id: t.id, genre: 'petit', raison: x.refusTribune })}</li>`)}</ul>`,
    { ic: 'faComments', sous: 'Une fois toutes les trois semaines' },
  )}</div></div>`;
}
/* ---------- Bancs des sélections ---------- */
const nomNation = (s, code) => nomClub(s.club(code), { taille: 22 });
function postesNationaux(s) {
  const x = s.international?.emplois();
  if (!x) return '';
  const vivants = x.dossiers.filter((d) => ['etude', 'entretien', 'offre'].includes(d.etape)),
    l = x.libres.slice(0, 12);
  return h`${
    vivants.length
      ? carte(
          'Vos dossiers de sélection',
          h`<ul class="simple">${vivants.map((d) => h`<li>${nomNation(s, d.nation)}${puce(d.nomEtape, 'accent')}<small>${d.etape === 'etude' ? 'réponse' : 'avant'} le ${date(d.echeance)}</small>${d.etape === 'entretien' ? bouton('Répondre', { action: 'entretienNation', id: d.id, genre: 'petit fort' }) : ''}${d.etape === 'offre' ? h`<b>${euros(d.offre.salaire)} par an</b>${d.offre.negocie ? '' : bouton('Négocier', { action: 'negocierNation', id: d.id, genre: 'petit' })}${bouton('Signer', { action: 'signerNation', id: d.id, genre: 'petit fort', raison: s.refus('signerSelection', { id: d.id }) })}` : ''}${bouton('Retirer', { action: 'retirerNation', id: d.id, genre: 'petit discret' })}</li>`)}</ul>`,
          { ic: 'faFlag' },
        )
      : ''
  }${carte(
    'Sélections à la recherche d’un sélectionneur',
    l.length
      ? h`<ul class="simple">${l.map((d) => h`<li>${nomNation(s, d.code)}<small>${ordinal(d.rang, 'er')} mondial · ${d.diplome === 'PRO' ? 'diplôme Pro' : `diplôme ${d.diplome}`} · ${euros(d.salaire)} par an</small>${d.chances ? puce(`Chances : ${d.chances.toLowerCase()}`) : ''}${bouton('Postuler', { action: 'postulerNation', id: d.code, genre: 'petit', icone: 'faPaperPlane', raison: d.refus })}</li>`)}</ul>`
      : vide('faFlag', 'Aucune sélection ne cherche de sélectionneur.'),
    { ic: 'faFlag', sous: x.libres.length ? pluriel(x.libres.length, 'poste ouvert', 'postes ouverts') : null },
  )}`;
}
const actionsNationales = (ctx) => {
  const { s } = ctx,
    dossierDe = (id) => s.international.emplois().dossiers.find((d) => d.id === id),
    faire = async (f) => {
      try {
        await f();
      } catch (e) {
        ctx.avis(e.message, 'mauvais');
      }
      ctx.redessiner();
    };
  return {
    postulerNation: (b) =>
      faire(async () => {
        await ctx.agir('postulerSelection', { nation: b.dataset.id });
        ctx.avis('Candidature envoyée');
      }),
    retirerNation: (b) => faire(() => ctx.agir('declinerSelection', { id: b.dataset.id })),
    entretienNation: async (b) => {
      const { questions } = s.international.emplois();
      let choix;
      const r = await ctx.fenetre({
        titre: `Entretien : ${s.club(dossierDe(b.dataset.id).nation).nom}`,
        corps: h`${Object.entries(questions).map(([q, x]) => h`<fieldset class="champ"><legend>${x.texte}</legend>${x.options.map((o, i) => h`<label class="case"><input type="radio" name="${q}" value="${o.id}"${i ? '' : h` checked`} /><span>${o.nom}</span></label>`)}</fieldset>`)}`,
        boutons: [
          { id: '', nom: 'Plus tard' },
          { id: 'oui', nom: 'Répondre', genre: 'fort' },
        ],
        surAction: (id, d) => {
          choix = Object.fromEntries(
            Object.keys(questions).map((q) => [q, d.querySelector(`[name=${q}]:checked`).value]),
          );
          return Boolean(id);
        },
      });
      if (r !== 'oui') return;
      await faire(async () => {
        await ctx.agir('entretienSelection', { id: b.dataset.id, ...choix });
        ctx.avis(
          dossierDe(b.dataset.id).etape === 'offre'
            ? 'La fédération vous fait une offre'
            : 'La fédération a choisi un autre profil',
        );
      });
    },
    negocierNation: async (b) => {
      const d = dossierDe(b.dataset.id),
        v = await ctx.demanderTexte({
          titre: s.club(d.nation).nom,
          etiquette: 'Salaire annuel demandé',
          valeur: String(d.offre.salaire),
          oui: 'Proposer',
        });
      const montant = Number(String(v ?? '').replace(/\D/g, ''));
      if (!montant) return;
      await faire(async () => {
        const r = await ctx.agir('negocierSelection', { id: d.id, salaire: montant });
        ctx.avis(r.complet ? 'La fédération accepte' : `Dernière offre : ${euros(r.accorde)}`);
      });
    },
    signerNation: async (b) => {
      const d = dossierDe(b.dataset.id);
      if (
        !(await ctx.confirmer({
          titre: s.club(d.nation).nom,
          texte: 'Vous devenez sélectionneur aujourd’hui.',
          oui: 'Signer',
        }))
      )
        return;
      await faire(async () => {
        await ctx.agir('signerSelection', { id: d.id });
        ctx.aller('selection');
      });
    },
  };
};
export function emplois(ctx) {
  const { s } = ctx;
  if (!s.pro) return absent();
  if (ctx.id) return dossier(ctx);
  const ouverts = s.dossiers.filter((d) => d.etape !== 'clos'),
    clos = s.dossiers.filter((d) => d.etape === 'clos');
  return {
    titre: 'Emplois',
    corps: h`${encartDiplome(s.pro)}${s.selection ? '' : situation(s)}${postesNationaux(s)}${
      ouverts.length
        ? carte('Vos discussions', h`<ul class="dossiers">${ouverts.map((d) => ligneDossier(s, d))}</ul>`, {
            ic: 'faHandshake',
          })
        : ''
    }${comparateur(s)}${carte('Clubs à la recherche d’un entraîneur', postesDetailles(s, 24), {
      ic: 'faBriefcase',
      sous: s.opportunites.length ? pluriel(s.opportunites.length, 'poste ouvert', 'postes ouverts') : null,
    })}${s.equipeId ? '' : activites(s)}${
      clos.length
        ? h`<details class="carte replie"><summary>Discussions terminées (${clos.length})</summary><ul class="simple">${clos.map((d) => h`<li><time>${date(d.fin)}</time>${nomClub(s.club(d.clubId))}<small>${d.motif}</small><span>${d.issue}</span>${d.tours.length ? lienCarte('Négociation', lienDossier(d)) : ''}</li>`)}</ul></details>`
        : ''
    }`,
    actions: {
      ...actionsNationales(ctx),
      postuler: postuler(ctx),
      avancerLoin: async () => {
        await ctx.agir('avancer', { longtemps: true });
        ctx.avis(`Nous sommes le ${date(s.date)}`);
        ctx.redessiner();
        await annoncer(ctx, () => Boolean(document.querySelector('.actions-libre')));
      },
      pause: async () => {
        const mois = await ctx.fenetre({
          titre: 'Faire une pause',
          corps: h`<p>Aucun club ne vous contactera pendant la pause, et vos discussions en cours s’arrêtent. Vos dépenses continuent. Vous pourrez reprendre quand vous voulez.</p>`,
          boutons: [
            { id: '', nom: 'Annuler' },
            { id: '3', nom: 'Trois mois' },
            { id: '6', nom: 'Six mois' },
            { id: '12', nom: 'Un an' },
          ],
        });
        if (!['3', '6', '12'].includes(mois)) return;
        await ctx.agir('pause', { mois: Number(mois) });
        ctx.avis('Pause commencée');
        ctx.redessiner();
      },
      finirPause: async () => {
        await ctx.agir('finirPause');
        ctx.avis('Les clubs peuvent de nouveau vous contacter');
        ctx.redessiner();
      },
      assister: async (b) => {
        const texte = await ctx.agir('assister', { id: b.dataset.id });
        ctx.avis(texte);
        ctx.redessiner();
      },
      carnet: async (b) => {
        await ctx.agir('carnet', { joueurId: b.dataset.id });
        ctx.redessiner();
      },
      tribune: async (b) => {
        await ctx.agir('tribune', { choix: b.dataset.id });
        ctx.avis('Votre interview est publiée');
        ctx.redessiner();
      },
    },
  };
}

/* ---------- Un dossier ---------- */
const clubEnBref = (s, d) =>
  d.club &&
  carte(
    'Le club',
    h`${fiche([
      ['Championnat', s.competition(s.club(d.clubId).comp)?.nom],
      ['Catégorie', d.club.acces.categorie],
      ['Classement', rang(d.club)],
      ['Direction', d.club.direction],
      ['Banc', d.club.stabilite],
      ['Budget de transfert', euros(d.club.budget)],
    ])}${bouton('Voir la page du club', { href: lien('club/' + d.clubId), genre: 'petit' })}`,
    { ic: 'faLandmark' },
  );
const engagements = (d) =>
  d.promesses.length
    ? carte(
        'Ce que vous promettez en signant',
        h`<ul class="simple">${d.promesses.map((p) => h`<li>${icone('faBullseye')}<span>${p.texte}</span><small>Saison ${p.saison}</small></li>`)}</ul><p class="doux">Chaque promesse est vérifiée une fois. Tenue, elle renforce votre réputation. Rompue, elle la fait baisser, ainsi que la confiance de la direction.</p>`,
        { ic: 'faBullseye' },
      )
    : '';
function entretien(s, d) {
  const reste = d.questions.filter((q) => !q.choisi).length;
  return h`<p class="doux">Répondez dans l’ordre que vous voulez. Vous pouvez changer d’avis jusqu’à la fin de l’entretien. L’accueil prévu est une impression, pas une certitude.</p>${d.questions.map(
    (q) =>
      h`<fieldset class="carte question"><legend>${q.texte}</legend><div class="dires">${q.options.map(
        (o) =>
          h`<label class="dire ${o.refus ? 'bloquee' : ''}"><input type="radio" name="${q.q}" value="${o.id}" data-a-change="repondre"${o.id === q.choisi ? brut(' checked') : ''}${o.refus ? brut(' disabled') : ''} /><span><b>${o.nom}</b><small>${o.detail}</small><small class="accueil">${o.refus ?? o.accueil}</small></span></label>`,
      )}</div></fieldset>`,
  )}<div class="rang fin-entretien">${bouton('Terminer l’entretien', { action: 'conclure', genre: 'fort', icone: 'faCheck', raison: s.refus('conclureEntretien', { id: d.id }) })}${bouton('Ne pas donner suite', { action: 'decliner', genre: 'danger-doux' })}<span class="doux" role="status">${reste ? `${pluriel(reste, 'question')} sans réponse` : 'Le club répondra sous deux jours.'}</span></div>`;
}
const nombreEuros = (nom, texte, v, aide) =>
  h`<label class="champ"><span>${texte}</span><span class="champ-ic apres"><input type="number" name="${nom}" min="0" step="1000" value="${Math.round(v)}" inputmode="numeric" /><i>€</i></span>${aide && h`<small>${aide}</small>`}</label>`;
const liste = (nom, texte, options, v, aide) =>
  h`<label class="champ"><span>${texte}</span><select name="${nom}">${options.map(([k, t]) => h`<option value="${k}"${k === v ? brut(' selected') : ''}>${t}</option>`)}</select>${aide && h`<small>${aide}</small>`}</label>`;
const suiteDe = (l, v) => [...new Set([...l, v])].sort((a, b) => a - b);
function formulaire(s, d) {
  const o = d.offre,
    non = s.refus('negocierPoste', { id: d.id }),
    agent = s.pro.agent.actuel;
  return carte(
    'Négocier',
    non
      ? h`<p>${non}</p>`
      : h`<p class="doux">Le formulaire part des conditions sur la table. Ce que vous ne changez pas reste tel quel.</p><form class="negociation" id="negociation"><div class="champs">${nombreEuros('salaire', 'Salaire brut par an', o.salaire)}${liste(
          'ans',
          'Durée',
          [1, 2, 3, 4].map((n) => [n, pluriel(n, 'saison')]),
          o.ans,
        )}${nombreEuros('budget', 'Budget de transfert promis', o.budget, 'Pris sur la trésorerie du club à votre arrivée')}${nombreEuros('europe', 'Prime d’Europe ou de montée', o.primes.europe)}${nombreEuros('titre', 'Prime de titre', o.primes.titre)}${liste(
          'indemniteMois',
          'Indemnité si le club vous renvoie',
          suiteDe([0, 3, 6, 9, 12, 15, 18], o.indemniteMois).map((n) => [n, n ? `${n} mois au plus` : 'Aucune']),
          o.indemniteMois,
        )}${liste(
          'preavis',
          'Préavis si vous partez',
          suiteDe([0, 30, 60, 90], o.preavis).map((n) => [n, n ? `${n} jours` : 'Aucun']),
          o.preavis,
          'Vous le payez si vous partez avant la fin',
        )}</div><fieldset class="pouvoirs"><legend>Pouvoirs</legend>${Object.entries(POUVOIRS).map(([k, [n, avec, sans]]) => h`<label class="case"><input type="checkbox" name="${k}"${o.pouvoirs[k] ? brut(' checked') : ''} /><span><b>${n}</b><small>Avec : ${avec}</small><small>Sans : ${sans}</small></span></label>`)}</fieldset><div class="rang">${bouton('Proposer ces conditions', { action: 'negocier', genre: 'fort', icone: 'faHandshake' })}${agent ? h`${bouton('Conseil de l’agent : salaire', { action: 'conseil', id: 'salaire' })}${bouton('Conseil de l’agent : sécurité', { action: 'conseil', id: 'securite' })}` : ''}</div><p class="doux">${pluriel(d.toursRestants, 'discussion possible', 'discussions possibles')}. Une demande trop haute peut faire partir le club.${agent ? '' : ' Un agent vous dirait jusqu’où aller.'}</p><p class="doux">${icone('faLock')} Fixé par le club : ${o.prolongation ? 'renouvellement étudié avant la fin du contrat' : 'aucun renouvellement prévu'}, et l’objectif de la saison. La durée va de 1 à 4 saisons, l’indemnité de 0 à 18 mois, le préavis de 0 à 90 jours.</p></form>`,
    { ic: 'faHandshake' },
  );
}
/** Le dernier échange reste sous les yeux : la demande envoyée face à la réponse. */
function derniereReponse(d) {
  const n = d.tours.length,
    t = d.tours.at(-1);
  return t
    ? carte(
        'Réponse du club à votre demande',
        h`<div class="tour-tete">${puce(...ISSUES[t.issue])}<span class="doux">Tour ${n} sur ${n + d.toursRestants}, le ${date(t.date)}</span></div>${tableauTour(t, { premier: n === 1 })}${etatDiscussion(d, t)}`,
        { ic: 'faHandshake' },
      )
    : '';
}
const etatDiscussion = (d, t) =>
  h`<p class="doux">${[
    t.patience === null ? null : `Patience du club : ${t.patience} sur ${TOURS_MAX}`,
    d.etape === 'offre' ? `${pluriel(d.toursRestants, 'discussion possible', 'discussions possibles')}` : null,
    t.echeance ? `Offre valable jusqu’au ${date(t.echeance)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')}.${d.etape === 'offre' && t.issue === 'refus' ? ' L’offre précédente reste sur la table.' : ''}</p>`;
const toursPasses = (d, tous = false) => {
  const l = tous ? d.tours : d.tours.slice(0, -1);
  return l.length
    ? carte(
        tous ? 'Tour par tour' : 'Tours précédents',
        l.map(
          (t, i) =>
            h`<details class="tour-passe"><summary>Tour ${i + 1}, le ${date(t.date)} ${puce(...ISSUES[t.issue])}</summary>${tableauTour(t, { premier: i === 0 })}${etatDiscussion({ ...d, etape: 'clos' }, t)}</details>`,
        ),
        { ic: 'faListUl' },
      )
    : '';
};
function proposition(s, d) {
  const o = d.offre;
  return h`${derniereReponse(d)}${carte(
    d.tours.length ? 'Les conditions sur la table' : 'La proposition sur la table',
    h`${fiche([
      ['Salaire', `${argent(o.salaire)} brut par an`],
      ['Durée', pluriel(o.ans, 'saison')],
      ['Prime d’Europe ou de montée', argent(o.primes.europe)],
      ['Prime de titre', argent(o.primes.titre)],
      ['Indemnité de renvoi', o.indemniteMois ? `${o.indemniteMois} mois de salaire au plus` : 'Aucune'],
      ['Préavis', o.preavis ? `${o.preavis} jours` : 'Aucun'],
      ['Budget promis', o.budget ? euros(o.budget) : 'Aucun supplément'],
    ])}<ul class="pour-contre pouvoirs-lus">${Object.entries(POUVOIRS).map(([k, [n]]) => h`<li class="${o.pouvoirs[k] ? 'pour' : 'contre-un'}">${icone(o.pouvoirs[k] ? 'faCheck' : 'faXmark')}<span>${n} : ${o.pouvoirs[k] ? 'oui' : 'non'}</span></li>`)}</ul><div class="rang">${bouton('Accepter', { action: 'signer', genre: 'fort', icone: 'faFileSignature', raison: s.refus('signerPoste', { id: d.id }) })}${bouton('Faire une contre-proposition', { action: 'contre', icone: 'faPen', raison: s.refus('negocierPoste', { id: d.id }) })}${s.monClub ? bouton('Montrer l’offre à ma direction', { action: 'renegocier', icone: 'faBuildingColumns', raison: s.refus('renegocier', { id: d.id }) }) : ''}${bouton('Quitter', { action: 'decliner', genre: 'danger-doux' })}</div>${s.refus('signerPoste', { id: d.id }) ? h`<p>${s.refus('signerPoste', { id: d.id })}</p>` : ''}<p class="doux">Réponse attendue avant le ${date(d.echeance)}. Accepter reprend exactement ces conditions.</p>`,
    { ic: 'faFileSignature' },
  )}${formulaire(s, d)}${toursPasses(d)}`;
}
function dossier(ctx) {
  const { s } = ctx,
    d = s.dossiers.find((x) => x.id === ctx.id),
    fil = [['Emplois', 'emplois']];
  if (!d)
    return {
      ...{ titre: 'Dossier fermé', fil },
      corps: vide(
        'faFolderOpen',
        'Ce dossier n’existe plus.',
        bouton('Tous les emplois', { href: lien('emplois'), genre: 'fort' }),
      ),
    };
  const c = s.club(d.clubId),
    corps = {
      entretien: () => entretien(s, d),
      reflexion: () =>
        carte(
          'Le club réfléchit',
          h`<p>Les dirigeants comparent les candidats. Réponse attendue le ${date(d.echeance)}.</p>`,
          { ic: 'faHourglassHalf' },
        ),
      offre: () => proposition(s, d),
      clos: () =>
        h`${carte(
          d.issue,
          h`<p>${d.motif}</p>${bouton('Tous les emplois', { href: lien('emplois'), icone: 'faArrowLeft' })}`,
        )}${toursPasses(d, true)}`,
    }[d.etape]();
  return {
    titre: c?.nom ?? 'Dossier',
    fil,
    entete: h`<header class="page-tete dossier-tete"><h1 tabindex="-1">${c?.nom}</h1><p>${puce(d.nomEtape, TONS[d.etape])} ${d.origine}${d.confidentiel ? '. Votre club n’en sait rien.' : ''}</p></header>`,
    corps: h`<div class="grille"><div class="c8">${corps}</div><div class="c4">${clubEnBref(s, d)}${engagements(d)}${
      d.questions.length && d.etape !== 'entretien' && d.questions.some((q) => q.choisi)
        ? carte(
            'Vos réponses',
            h`<ul class="simple dites">${d.questions
              .filter((q) => q.choisi)
              .map(
                (q) =>
                  h`<li><span><b>${q.options.find((o) => o.id === q.choisi).nom}</b><small>${q.texte}</small></span></li>`,
              )}</ul>`,
          )
        : ''
    }${s.dossiers.length > 1 ? lienCarte('Tous les dossiers', lien('emplois')) : ''}</div></div>`,
    actions: actionsDossier(ctx, d, c),
  };
}
const actionsDossier = (ctx, d, c) => ({
  repondre: async (x) => {
    await ctx.agir('repondreEntretien', { id: d.id, q: x.name, option: x.value });
    ctx.redessiner();
    document.querySelector(`input[name="${x.name}"][value="${x.value}"]`)?.focus({ preventScroll: true });
  },
  conclure: async () => {
    await ctx.agir('conclureEntretien', { id: d.id });
    ctx.avis('Le club répondra sous deux jours');
    ctx.redessiner();
  },
  decliner: async () => {
    if (
      !(await ctx.confirmer({
        titre: `Quitter les discussions avec ${c.nom}`,
        texte: 'Le club cherchera quelqu’un d’autre. Vous ne pourrez pas revenir sur ce refus.',
        oui: 'Quitter',
        danger: true,
      }))
    )
      return;
    await ctx.agir('declinerPoste', { id: d.id });
    ctx.avis('Discussions terminées');
    ctx.aller('emplois');
  },
  contre: () => {
    const x = document.querySelector('#negociation [name=salaire]');
    x?.closest('.carte').scrollIntoView({ block: 'start' });
    x?.focus({ preventScroll: true });
  },
  negocier: async () => {
    const f = document.getElementById('negociation'),
      v = (n) => Number(f.elements[n].value),
      r = await ctx.agir('negocierPoste', {
        id: d.id,
        termes: {
          ...{ salaire: v('salaire'), ans: v('ans'), budget: v('budget') },
          primes: { europe: v('europe'), titre: v('titre') },
          ...{ indemniteMois: v('indemniteMois'), preavis: v('preavis') },
          pouvoirs: Object.fromEntries(Object.keys(POUVOIRS).map((k) => [k, f.elements[k].checked])),
        },
      });
    ctx.avis(r.motif, r.issue === 'accord' || r.issue === 'contre' ? '' : 'mauvais');
    ctx.redessiner();
  },
  conseil: async (b) => {
    const o = await ctx.agir('conseilAgent', { id: d.id, priorite: b.dataset.id }),
      f = document.getElementById('negociation');
    for (const [k, v] of Object.entries({ salaire: o.salaire, indemniteMois: o.indemniteMois })) {
      const x = f.elements[k];
      if (x.tagName === 'SELECT' && ![...x.options].some((y) => Number(y.value) === v))
        x.add(new Option(`${v} mois au plus`, v));
      x.value = Math.round(v);
    }
    ctx.avis('Conditions préparées par votre agent. À vous de les proposer.');
  },
  renegocier: async () => {
    if (
      !(await ctx.confirmer({
        titre: 'Montrer cette offre à votre direction',
        texte:
          'Une seule fois par saison. Si la direction tient à vous, votre contrat est amélioré et vous restez. Sinon, sa confiance baisse.',
        oui: 'Montrer l’offre',
      }))
    )
      return;
    const r = await ctx.agir('renegocier', { id: d.id });
    ctx.avis(r.motif, r.accord ? '' : 'mauvais');
    ctx.redessiner();
  },
  signer: async () => {
    const { s } = ctx,
      p = s.pro.depart,
      o = d.offre;
    if (
      (await ctx.fenetre({
        titre: `Signer à ${c.nom}`,
        corps: h`<p>${pluriel(o.ans, 'saison')}, ${argent(o.salaire)} brut par an. Vous prenez vos fonctions aujourd’hui.</p>${
          s.monClub
            ? h`<div class="alerte">${icone('faTriangleExclamation')}<p><b>Vous quittez ${s.monClub.nom}</b> Vos actions en cours dans ce club s’arrêtent.${p.preavis ? ` Préavis à payer : ${argent(p.preavis)}, dans la limite de votre solde.` : ''}${p.formation ? ` Formation à rembourser : ${argent(p.formation)}.` : ''}</p></div>`
            : ''
        }${d.promesses.length ? h`<h3>Vous promettez</h3><ul class="simple">${d.promesses.map((x) => h`<li><span>${x.texte}</span><small>${x.saison}</small></li>`)}</ul>` : ''}`,
        boutons: [
          { id: 'non', nom: 'Annuler' },
          { id: 'oui', nom: 'Signer', genre: 'fort' },
        ],
        surAction: async (id) => {
          if (id === 'oui') await ctx.agir('signerPoste', { id: d.id });
        },
      })) !== 'oui'
    )
      return;
    ctx.avis(`Bienvenue à ${c.nom}`);
    ctx.aller('quartier');
  },
});
