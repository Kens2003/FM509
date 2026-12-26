/** Transferts : marché, offres, négociations, rapports et historique. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { cle, date, euros, salaire, pluriel, ecartJours, ans } from '../noyau/format.js';
import { ecusson, maillot, nomPays, trace } from '../composants/dessins.js';
import {
  bouton,
  carte,
  vide,
  tableau,
  filtres,
  choix,
  recherche,
  onglets,
  ongletActif,
  panneau,
  puce,
  nomClub,
  ligneJoueur,
  lienJoueur,
  fiche,
  chiffre,
} from '../composants/elements.js';
import { COLONNES, attrsJoueur, filtrePoste, auPoste } from './effectif.js';

const ONGLETS = [
  ['marche', 'Marché'],
  ['offres', 'Offres'],
  ['rapports', 'Rapports'],
  ['historique', 'Historique'],
];
export const STATUTS_OFFRE = {
  brouillon: ['Brouillon', ''],
  attente: ['En attente', 'accent'],
  contre: ['Contre-offre', 'accent'],
  acceptee: ['Acceptée', 'bon'],
  refusee: ['Refusée', 'mauvais'],
  retiree: ['Retirée', ''],
  expiree: ['Expirée', ''],
  terminee: ['Terminée', 'bon'],
};
const ouverte = (o, s) => ['attente', 'contre', 'acceptee'].includes(o.statut) && o.echeance >= s.date;
export const statutOffre = (o, s) =>
  puce(...STATUTS_OFFRE[['attente', 'contre'].includes(o.statut) && o.echeance < s.date ? 'expiree' : o.statut]);
const budget = (s) =>
  s.finances ? s.finances.transferts.initial - s.finances.transferts.utilise - s.finances.transferts.engage : null;

export function transferts(ctx) {
  const { s, q } = ctx,
    enCours = s.offres.filter((o) => ouverte(o, s)),
    L = ONGLETS.map(([k, n]) => [k, n, k === 'offres' ? enCours.length : 0]),
    o = ongletActif(ctx, L),
    C = COLONNES(s);
  const vues = {
    marche() {
      const marche = s.joueurs.filter((j) => j.clubId !== s.clubId && !j.jeune);
      if (!marche.length)
        return vide(
          'faRightLeft',
          'Le marché est vide pour l’instant.',
          null,
          'Les joueurs apparaîtront quand les clubs seront installés.',
        );
      const n = (k) => (q[k] === undefined || q[k] === '' ? null : Number(q[k]));
      const l = marche.filter(
        (j) =>
          (!q.q || cle(j.nom + ' ' + (s.club(j.clubId)?.nom ?? '')).includes(cle(q.q))) &&
          auPoste(j, q.poste) &&
          (!q.pays || j.nationalite === q.pays) &&
          (!q.age ||
            (j.age === null
              ? false
              : q.age === '21'
                ? j.age <= 21
                : q.age === '27'
                  ? j.age > 21 && j.age <= 27
                  : j.age > 27)) &&
          (!n('max_v') || (j.valeur ?? Infinity) <= n('max_v') * 1e6) &&
          (!q.comp || s.club(j.clubId)?.comp === q.comp) &&
          (!q.statut || (q.statut === 'fin' ? j.contrat?.fin?.slice(0, 4) === s.saison.slice(5) : j.surListe)),
      );
      const avances = ['pays', 'comp', 'statut', 'max_v'].filter((k) => q[k]).length;
      return h`${filtres(
        recherche('q', q.q, 'Joueur ou club'),
        filtrePoste(q),
        choix(
          'age',
          [
            ['', 'Tous'],
            ['21', '21 ans et moins'],
            ['27', '22 à 27 ans'],
            ['99', '28 ans et plus'],
          ],
          q.age,
          'Âge',
        ),
      )}<details class="avances"${avances ? brut(' open') : ''}><summary>${icone('faSliders')}Filtres avancés${avances ? ` (${avances})` : ''}</summary>${filtres(
        choix(
          'pays',
          [
            ['', 'Toutes'],
            ...[...new Set(marche.map((j) => j.nationalite))]
              .map((p) => [p, nomPays(p)])
              .sort((a, b) => a[1].localeCompare(b[1])),
          ],
          q.pays,
          'Nationalité',
        ),
        choix(
          'comp',
          [['', 'Tous'], ...s.competitions.filter((c) => c.type === 'championnat').map((c) => [c.id, c.nom])],
          q.comp,
          'Championnat',
        ),
        choix(
          'max_v',
          [
            ['', 'Sans limite'],
            ['1', '1 M€'],
            ['3', '3 M€'],
            ['5', '5 M€'],
            ['10', '10 M€'],
            ['20', '20 M€'],
          ],
          q.max_v,
          'Valeur maximale',
        ),
        choix(
          'statut',
          [
            ['', 'Tous'],
            ['liste', 'Sur la liste des transferts'],
            ['fin', 'En fin de contrat'],
          ],
          q.statut,
          'Situation',
        ),
      )}</details><div class="compte"><b aria-live="polite">${pluriel(l.length, 'joueur')}</b>${Object.keys(q).some((k) => !['onglet', 'tri', 'max'].includes(k) && q[k]) ? bouton('Effacer les filtres', { action: 'effacerFiltres', genre: 'discret', icone: 'faXmark' }) : ''}</div>${tableau(ctx, [C.joueur, C.club, C.poste, C.moy, C.age, C.nat, C.valeur, C.note, C.contrat, C.menu], l, { defaut: 'valeur:desc', attrsLigne: attrsJoueur, legende: 'Marché des transferts', limite: 25 })}`;
    },
    offres() {
      const V = [
          ['recue', 'Reçues'],
          ['envoyee', 'Envoyées'],
          ['attente', 'En attente'],
          ['fin', 'Terminées'],
        ],
        v = ongletActif(ctx, V, 'offres'),
        l = s.offres.filter((x) => (v === 'attente' ? ouverte(x, s) : v === 'fin' ? !ouverte(x, s) : x.sens === v));
      return h`${onglets(V, v, 'offres', 'Offres')}${
        l.length
          ? h`<ul class="offres">${l.map((x) => {
              const j = s.joueur(x.joueurId);
              return h`<li><a href="${lien('offre/' + x.id)}">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 42 })}<span class="of-j"><b>${j.nom}</b><small>${x.sens === 'recue' ? 'De' : 'À'} ${s.club(x.clubId).nom}</small></span><span class="of-m"><b>${euros(x.contre && x.statut === 'contre' ? x.contre : x.montant)}</b><small>${x.type}</small></span><span class="of-d"><small>${ouverte(x, s) ? `Jusqu’au ${date(x.echeance, 'courte')}` : date(x.date, 'courte')}</small>${statutOffre(x, s)}</span>${icone('faChevronRight')}</a></li>`;
            })}</ul>`
          : vide('faHandshake', 'Aucune offre dans cette rubrique.')
      }`;
    },
    rapports: () =>
      s.rapportsRecrutement.length
        ? h`<div class="grille-rapports">${s.rapportsRecrutement.map((r) => {
            const j = s.joueur(r.joueurId);
            return h`<article class="carte rapport-r" data-joueur="${j.id}"><header>${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 52 })}<div><h2>${lienJoueur(j)}</h2><p>${s.club(j.clubId)?.nom} · ${j.poste} · ${ans(j)}</p></div></header><dl><div><dt>${icone('faPlus')}Points forts</dt><dd>${r.forces.join(', ')}</dd></div><div><dt>${icone('faMinus')}Points faibles</dt><dd>${r.faiblesses.join(', ')}</dd></div></dl><footer><small>${date(r.date)} · Certitude : ${(r.certitude || 'non précisée').toLowerCase()}</small>${bouton('Voir la fiche', { href: lien('joueur/' + j.id), genre: 'petit' })}</footer></article>`;
          })}</div>`
        : vide('faBinoculars', 'Aucun rapport de recruteur.'),
    historique() {
      const l = s.transferts.filter(
        (t) => (!q.club || t.de === q.club || t.vers === q.club) && (!q.type || t.type === q.type),
      );
      if (!s.transferts.length) return vide('faClockRotateLeft', 'Aucun transfert enregistré.');
      const clubs = [...new Set(s.transferts.flatMap((t) => [t.de, t.vers]))]
        .map((id) => s.club(id))
        .filter(Boolean)
        .sort((a, b) => a.nom.localeCompare(b.nom));
      return h`${filtres(choix('club', [['', 'Tous'], ...clubs.map((c) => [c.id, c.nom])], q.club, 'Club'), choix('type', [['', 'Tous'], ...[...new Set(s.transferts.map((t) => t.type))].map((t) => [t, t])], q.type, 'Type'))}${tableau(
        ctx,
        [
          {
            id: 'j',
            nom: 'Joueur',
            cls: 'fige',
            val: (t) => s.joueur(t.joueurId).court,
            rendu: (t) => ligneJoueur(s, s.joueur(t.joueurId)),
          },
          {
            id: 'de',
            nom: 'Ancien club',
            val: (t) => s.club(t.de)?.court ?? '',
            rendu: (t) => nomClub(s.club(t.de), { court: true }),
          },
          {
            id: 'vers',
            nom: 'Nouveau club',
            val: (t) => s.club(t.vers)?.court ?? '',
            rendu: (t) => nomClub(s.club(t.vers), { court: true }),
          },
          { id: 'type', nom: 'Type', val: (t) => t.type, rendu: (t) => t.type },
          {
            id: 'montant',
            nom: 'Montant',
            num: true,
            val: (t) => t.montant,
            rendu: (t) => (t.montant ? euros(t.montant) : '–'),
          },
          {
            id: 'date',
            nom: 'Date',
            num: true,
            val: (t) => t.date,
            rendu: (t) => h`<span class="nowrap">${date(t.date, 'courte')}</span>`,
          },
        ],
        l,
        { defaut: 'date:desc', limite: 25, legende: 'Historique des transferts' },
      )}`;
    },
  };
  return {
    titre: 'Transferts',
    entete: h`<div class="page-tete"><h1 tabindex="-1">Transferts</h1>${s.finances ? h`<dl class="budget-ligne"><div><dt>Marge disponible</dt><dd>${euros(budget(s))}</dd></div><div><dt>Marge salariale</dt><dd>${salaire(s.finances.salaires.plafond - s.finances.salaires.utilise)}</dd></div></dl>` : ''}</div>`,
    corps: h`${onglets(L, o)}${panneau(vues[o](), o)}`,
  };
}

/* ---------- Dossier d'une offre ---------- */
const enTeteNego = (s, j, de, vers) =>
  h`<section class="nego-tete">${trace()}<div>${ecusson(de, 72)}<b>${de?.nom ?? 'Sans club'}</b><small>Vendeur</small></div><div class="nego-joueur">${maillot(de?.tenue, j.numero, { taille: 104 })}<h2>${lienJoueur(j)}</h2><p>${j.poste} · ${ans(j)} · ${euros(j.valeur)}</p></div><div>${ecusson(vers, 72)}<b>${vers?.nom ?? 'Sans club'}</b><small>Acheteur</small></div></section>`;
const champMontant = (nom, etiquette, valeur, { aide, pas = 50000, min = 0 } = {}) =>
  h`<label class="champ"><span>${etiquette}</span><span class="champ-ic apres"><input type="number" name="${nom}" min="${min}" step="${pas}" value="${valeur}" inputmode="numeric" data-a-change="montant" /><i>€</i></span><small class="lu" data-pour="${nom}">${euros(valeur)}</small>${aide && h`<small>${aide}</small>`}</label>`;
const actionMontant = {
  montant: (c) =>
    c.name && (document.querySelector(`[data-pour="${c.name}"]`).textContent = euros(Number(c.value) || 0)),
};
const lireNombre = (nom, etiquette, min, max) => {
  const c = document.querySelector(`[name="${nom}"]`),
    v = Number(c.value);
  if (c.value === '' || !Number.isFinite(v) || v < min || v > max) {
    c.setAttribute('aria-invalid', 'true');
    c.focus();
    throw new Error(`${etiquette} : indiquez une valeur entre ${euros(min)} et ${euros(max)}.`);
  }
  c.removeAttribute('aria-invalid');
  return Math.round(v);
};

export function proposer(ctx) {
  const { s } = ctx,
    j = s.joueur(ctx.id);
  if (!j) return null;
  const r = s.refus('offre', { joueurId: j.id }),
    fil = [
      ['Transferts', 'transferts'],
      [j.nom, 'joueur/' + j.id],
    ];
  if (r) {
    const o = s.offres.find((x) => x.joueurId === j.id && x.sens === 'envoyee' && ouverte(x, s));
    return {
      titre: 'Faire une offre',
      fil,
      corps: vide(
        'faHandshake',
        r,
        bouton(o ? 'Voir la négociation' : 'Revenir à la fiche', {
          href: lien(o ? 'offre/' + o.id : 'joueur/' + j.id),
          genre: 'fort',
        }),
      ),
    };
  }
  const b = budget(s);
  return {
    titre: 'Faire une offre',
    fil,
    corps: h`${enTeteNego(s, j, s.club(j.clubId), s.monClub)}<div class="grille"><div class="c7">${carte('Votre proposition', h`<div class="formulaire"><div class="champs">${champMontant('offreMontant', 'Montant', j.valeur, { aide: `Valeur estimée : ${euros(j.valeur)}` })}${champMontant('offreBonus', 'Bonus', 0, { aide: 'Versé selon les résultats' })}</div>${bouton('Proposer', { action: 'envoyer', genre: 'fort', icone: 'faPaperPlane' })}</div>`)}</div><div class="c5">${carte(
      'Vos moyens',
      fiche([
        ['Marge pour les transferts', euros(b)],
        ['Marge salariale', salaire(s.finances.salaires.plafond - s.finances.salaires.utilise)],
        ['Salaire actuel du joueur', salaire(j.contrat?.salaire)],
        ['Fin de contrat', j.contrat ? date(j.contrat.fin) : null],
      ]),
    )}</div></div>`,
    actions: {
      ...actionMontant,
      envoyer: async () => {
        const montant = lireNombre('offreMontant', 'Montant', 0, b),
          bonus = lireNombre('offreBonus', 'Bonus', 0, 5e7);
        if (
          !(await ctx.confirmer({
            titre: 'Envoyer l’offre',
            texte: `${euros(montant)}${bonus ? `, plus ${euros(bonus)} de bonus,` : ''} pour ${j.nom}.`,
            oui: 'Envoyer',
          }))
        )
          return;
        const id = await ctx.agir('offre', { joueurId: j.id, montant, bonus });
        ctx.avis('Offre envoyée');
        ctx.remplacer('offre/' + id);
      },
    },
  };
}

export function offre(ctx) {
  const { s } = ctx,
    o = s.offres.find((x) => x.id === ctx.id);
  if (!o) return null;
  const j = s.joueur(o.joueurId),
    autre = s.club(o.clubId),
    recue = o.sens === 'recue',
    refus = s.refus('repondreOffre', { id: o.id }),
    aNous = recue ? o.statut === 'attente' : o.statut === 'contre',
    repondre =
      (choixFait, texte, plus = {}) =>
      async () => {
        if (texte && !(await ctx.confirmer(texte))) return;
        await ctx.agir('repondreOffre', { id: o.id, choix: choixFait, ...plus });
        ctx.avis({ accepter: 'Accord donné', refuser: 'Offre refusée', retirer: 'Vous vous êtes retiré' }[choixFait]);
        ctx.redessiner();
      };
  const valeur = o.contre && o.statut === 'contre' ? o.contre : o.montant;
  return {
    titre: `Négociation : ${j.nom}`,
    fil: [['Transferts', 'transferts?onglet=offres']],
    corps: h`${enTeteNego(s, j, recue ? s.monClub : autre, recue ? autre : s.monClub)}<div class="grille"><div class="c7">${carte(
      'Proposition actuelle',
      h`<div class="chiffres deux">${chiffre('Montant', euros(valeur), { ton: 'accent' })}${chiffre('Bonus', o.bonus ? euros(o.bonus) : 'Aucun')}</div><p>${statutOffre(o, s)} ${ouverte(o, s) && o.statut !== 'acceptee' && h`<span class="doux">Échéance : ${date(o.echeance)}${ecartJours(s.date, o.echeance) <= 2 ? ', bientôt' : ''}</span>`}</p>${
        refus
          ? o.statut === 'acceptee' && !recue
            ? h`<p>Le club est d’accord. Il reste à convaincre le joueur.</p>${bouton('Négocier le contrat', { href: lien(`contrat/${j.id}?offre=${o.id}`), genre: 'fort', icone: 'faFileSignature' })}`
            : h`<p class="doux">${refus}</p>`
          : h`${aNous ? h`<div class="rang">${bouton('Accepter', { action: 'accepter', genre: 'fort', icone: 'faCheck' })}${bouton('Refuser', { action: 'refuser', icone: 'faXmark' })}</div>` : h`<p class="doux">Réponse attendue de ${autre.nom}. Avancez d’un jour pour la recevoir.</p>`}${!recue ? h`<details class="avances"${aNous ? brut(' open') : ''}><summary>${icone('faPen')}Modifier votre offre</summary><div class="formulaire"><div class="champs">${champMontant('offreMontant', 'Montant', o.montant)}${champMontant('offreBonus', 'Bonus', o.bonus)}</div>${bouton('Proposer', { action: 'modifier', icone: 'faPaperPlane' })}</div></details>${bouton('Se retirer', { action: 'retirer', genre: 'danger-doux', icone: 'faArrowRightFromBracket' })}` : ''}`
      }`,
    )}</div><div class="c5">${carte('Historique', h`<ol class="fil-offre">${[...o.historique].reverse().map((x) => h`<li class="${x.par}"><small>${date(x.date)} · ${x.par === 'nous' ? (s.monClub?.nom ?? 'Vous') : autre.nom}</small><b>${x.texte || `${euros(x.montant)}${x.bonus ? ` + ${euros(x.bonus)} de bonus` : ''}`}</b></li>`)}</ol>`, { ic: 'faClockRotateLeft' })}</div></div>`,
    actions: {
      ...actionMontant,
      accepter: repondre('accepter', {
        titre: 'Accepter l’offre',
        texte: recue
          ? `${j.nom} rejoindra ${autre.nom} pour ${euros(valeur)}. Cette décision est définitive.`
          : `Vous acceptez de payer ${euros(valeur)}.`,
        oui: 'Accepter',
      }),
      refuser: repondre('refuser', { titre: 'Refuser l’offre', texte: 'La négociation sera close.', oui: 'Refuser' }),
      retirer: repondre('retirer', {
        titre: 'Se retirer',
        texte: `Votre offre pour ${j.nom} sera annulée.`,
        oui: 'Se retirer',
        danger: true,
      }),
      modifier: async () => {
        const montant = lireNombre('offreMontant', 'Montant', 0, budget(s)),
          bonus = lireNombre('offreBonus', 'Bonus', 0, 5e7);
        await ctx.agir('repondreOffre', { id: o.id, choix: 'modifier', montant, bonus });
        ctx.avis('Nouvelle offre envoyée');
        ctx.redessiner();
      },
    },
  };
}

export function contrat(ctx) {
  const { s } = ctx,
    j = s.joueur(ctx.id),
    offreId = ctx.q.offre || null;
  if (!j) return null;
  const r = s.refus('contrat', { joueurId: j.id, offreId }),
    c = j.contrat;
  if (r || !c)
    return {
      titre: 'Contrat',
      fil: [[j.nom, 'joueur/' + j.id]],
      corps: vide(
        'faFileSignature',
        r || 'Aucun contrat connu.',
        bouton('Revenir à la fiche', { href: lien('joueur/' + j.id) }),
      ),
    };
  return {
    titre: offreId ? 'Contrat du joueur' : 'Prolongation',
    fil: [[j.nom, 'joueur/' + j.id]],
    corps: h`<div class="grille"><div class="c4">${carte(
      null,
      h`<div class="homme">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 84 })}<div><b>${lienJoueur(j)}</b><p>${j.poste} · ${ans(j)}</p></div></div>${fiche(
        [
          ['Valeur', euros(j.valeur)],
          ['Salaire actuel', salaire(c.salaire)],
          ['Fin actuelle', date(c.fin)],
          ['Prime actuelle', c.prime ? euros(c.prime) : 'Aucune'],
        ],
      )}`,
    )}</div><div class="c8">${carte('Votre proposition', h`<div class="formulaire">${champMontant('salaire', 'Salaire annuel', c.salaire, { pas: 10000 })}<div class="champs"><label class="champ"><span>Durée</span><select name="duree">${[1, 2, 3, 4].map((n) => h`<option value="${n}"${n === 3 ? brut(' selected') : ''}>Jusqu’en juin ${2026 + n}</option>`)}</select></label>${champMontant('prime', 'Prime de match', c.prime || 0, { pas: 1000 })}</div><p class="contre" role="status" hidden></p>${bouton('Proposer', { action: 'signer', genre: 'fort', icone: 'faFileSignature' })}</div>`)}</div></div>`,
    actions: {
      ...actionMontant,
      signer: async () => {
        const marge = s.finances.salaires.plafond - s.finances.salaires.utilise + (offreId ? 0 : c.salaire),
          sal = lireNombre('salaire', 'Salaire annuel', 10000, Math.max(10000, marge)),
          prime = lireNombre('prime', 'Prime de match', 0, 500000),
          duree = Number(document.querySelector('[name=duree]').value);
        const x = await ctx.agir('contrat', { joueurId: j.id, salaire: sal, duree, prime, offreId });
        if (!x.accord) {
          const p = document.querySelector('.contre');
          p.hidden = false;
          p.innerHTML = h`${icone('faComments')}<span>Le joueur demande <b>${salaire(x.contre.salaire)}</b>.</span>`;
          return;
        }
        ctx.avis(offreId ? `${j.nom} rejoint le club` : 'Contrat signé');
        ctx.remplacer(`joueur/${j.id}?onglet=contrat`);
      },
    },
  };
}
