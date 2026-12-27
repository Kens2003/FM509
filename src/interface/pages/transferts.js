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
import { BONUS, PRIMES_JOUEUR, REVENTE_MAX } from '../../carriere/clauses.js';
import { STATUTS } from '../../carriere/joueurs.js';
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
  suspendue: ['En pause', 'moyen'],
};
const ouverte = (o, s) => ['attente', 'contre', 'acceptee', 'suspendue'].includes(o.statut) && o.echeance >= s.date;
export const statutOffre = (o, s) =>
  puce(...STATUTS_OFFRE[['attente', 'contre'].includes(o.statut) && o.echeance < s.date ? 'expiree' : o.statut]);
/** Ce que l'on sait de l'envie d'un joueur ; « inconnu » n'est pas un refus. */
export const INTERETS = {
  inconnu: ['Inconnu', ''],
  interesse: ['Intéressé', 'bon', 'faCheck'],
  hesite: ['À convaincre', 'moyen', 'faComments'],
  refuse: ['Pas intéressé', 'mauvais', 'faXmark'],
};
const RANG_INTERET = { interesse: 0, hesite: 1, inconnu: 2, refuse: 3 };
/** Bandeau du marché : fermeture ou ouverture prochaine. */
const echeanceMarche = (s) => {
  const m = s.marche;
  if (!m) return '';
  const j = pluriel(m.jours, 'jour');
  return m.ouvert
    ? h`<p class="alerte ${m.jours <= 7 ? 'urgente' : ''}">${icone('faClock')}<span>${m.jours ? h`Le marché ferme dans <b>${j}</b>, le ${date(m.fermeture)}.` : h`<b>Le marché ferme ce soir.</b>`}</span></p>`
    : h`<p class="alerte">${icone('faLock')}<span>Marché fermé. Il ouvre dans <b>${j}</b>, le ${date(m.ouverture)}. Un accord peut déjà se préparer ; un joueur libre peut arriver tout de suite.</span></p>`;
};
/** Masse salariale encore permise, arrivées signées et dépassement toléré compris. */
const margeSalariale = (s) =>
  s.finances.salaires.marge ?? s.finances.salaires.plafond - s.finances.salaires.utilise - s.finances.salaires.engage;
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
          (n('min_v') === null || (j.valeur ?? -1) >= n('min_v') * 1e6) &&
          (n('max_v') === null || (j.valeur ?? Infinity) <= n('max_v') * 1e6) &&
          (!q.interesses || s.interet(j.id)?.etat === 'interesse') &&
          (!q.comp || s.club(j.clubId)?.comp === q.comp) &&
          (!q.statut ||
            (q.statut === 'fin'
              ? j.contrat?.fin?.slice(0, 4) === s.saison.slice(5)
              : q.statut === 'libre'
                ? !j.clubId
                : q.statut === 'suivi'
                  ? s.observation?.(j.id)?.suivi
                  : j.surListe)),
      );
      const avances = ['pays', 'comp', 'statut', 'min_v', 'max_v'].filter((k) => q[k]).length;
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
        s.interet &&
          h`<label class="case"><input type="checkbox" data-filtre="interesses"${q.interesses ? brut(' checked') : ''} /><span>Intéressés uniquement</span></label>`,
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
        borne('min_v', q.min_v, 'Valeur minimale (M€)'),
        borne('max_v', q.max_v, 'Valeur maximale (M€)'),
        choix(
          'statut',
          [
            ['', 'Tous'],
            ['liste', 'Sur la liste des transferts'],
            ['fin', 'En fin de contrat'],
            ['libre', 'Sans club'],
            ...(s.interet ? [['suivi', 'Suivis par nos recruteurs']] : []),
          ],
          q.statut,
          'Situation',
        ),
      )}</details><div class="compte"><b aria-live="polite">${pluriel(l.length, 'joueur')}</b>${Object.keys(q).some((k) => !['onglet', 'tri', 'max'].includes(k) && q[k]) ? bouton('Effacer les filtres', { action: 'effacerFiltres', genre: 'discret', icone: 'faXmark' }) : ''}</div>${tableau(ctx, [C.joueur, C.club, C.poste, C.moy, C.age, C.nat, C.valeur, C.salaire, ...(s.interet ? [colonneInteret(s)] : []), C.note, C.contrat, C.menu], l, { defaut: 'valeur:desc', attrsLigne: attrsJoueur, legende: 'Marché des transferts', limite: 25, videTexte: q.interesses ? 'Aucun joueur observé n’est intéressé avec ces filtres. Suivez des joueurs depuis leur fiche pour connaître leur avis.' : undefined })}`;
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
              return h`<li><a href="${lien('offre/' + x.id)}">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 42 })}<span class="of-j"><b>${j.nom}</b><small>${x.sens === 'recue' ? 'De' : 'À'} ${s.club(x.clubId)?.nom ?? 'un joueur sans club'}</small></span><span class="of-m"><b>${euros(x.contre && x.statut === 'contre' ? x.contre : x.montant)}</b><small>${x.type}</small></span><span class="of-d"><small>${ouverte(x, s) ? `Jusqu’au ${date(x.echeance, 'courte')}` : date(x.date, 'courte')}</small>${statutOffre(x, s)}</span>${icone('faChevronRight')}</a></li>`;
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
            val: (t) => s.joueur(t.joueurId)?.court ?? '',
            rendu: (t) => (s.joueur(t.joueurId) ? ligneJoueur(s, s.joueur(t.joueurId)) : 'Joueur inconnu'),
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
    entete: h`<div class="page-tete"><h1 tabindex="-1">Transferts</h1>${s.finances ? h`<dl class="budget-ligne"><div><dt>Marge disponible</dt><dd>${euros(budget(s))}</dd></div><div><dt>Marge salariale</dt><dd>${salaire(margeSalariale(s))}</dd></div></dl>` : ''}</div>`,
    corps: h`${s.clubId && echeanceMarche(s)}${onglets(L, o)}${panneau(vues[o](), o)}`,
  };
}
const borne = (nom, valeur, etiquette) =>
  h`<label class="champ champ-court"><span>${etiquette}</span><input type="number" min="0" step="any" inputmode="decimal" data-filtre="${nom}" value="${valeur ?? ''}" placeholder="Libre" /></label>`;
const colonneInteret = (s) => ({
  id: 'interet',
  nom: 'Intérêt',
  titre: 'Avis connu par nos recruteurs',
  val: (j) => RANG_INTERET[s.interet(j.id).etat],
  rendu: (j) => {
    const x = s.interet(j.id);
    return h`<span title="${x.motif}">${x.etat === 'inconnu' ? h`<span class="doux">Inconnu</span>` : puce(...INTERETS[x.etat])}</span>`;
  },
});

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

/** Bonus, part à la revente et paiement : les mêmes champs pour nos offres et pour nos contre-propositions. */
const champsClauses = (o = {}) =>
  h`<details class="avances"${o.bonus || o.revente || (o.versements ?? 1) > 1 ? brut(' open') : ''}><summary>${icone('faSliders')}Bonus et clauses</summary><div class="champs">${Object.entries(
    BONUS,
  ).map(([k, b]) =>
    champMontant(`clause-${k}`, b.nom, o.clauses?.[k] ?? 0, {
      aide: `Payé une fois, ${b.condition}`,
    }),
  )}<label class="champ"><span>Part à la revente</span><span class="champ-ic apres"><input type="number" name="revente" min="0" max="${REVENTE_MAX}" step="1" value="${o.revente ?? 0}" inputmode="numeric" /><i>%</i></span><small>Versée au vendeur sur le prochain transfert</small></label><label class="champ"><span>Paiement</span><select name="versements">${[
    [1, 'En une fois'],
    [2, 'En deux ans'],
    [3, 'En trois ans'],
  ].map(
    ([v, n]) => h`<option value="${v}"${v === (o.versements ?? 1) ? brut(' selected') : ''}>${n}</option>`,
  )}</select></label></div></details>`;
const lireClauses = () => {
  const r = document.querySelector('[name="revente"]');
  if (!r) return {};
  const v = Number(r.value);
  if (r.value === '' || !Number.isInteger(v) || v < 0 || v > REVENTE_MAX) {
    r.setAttribute('aria-invalid', 'true');
    r.focus();
    throw new Error(`Part à la revente : indiquez un nombre entier de 0 à ${REVENTE_MAX}.`);
  }
  return {
    clauses: Object.fromEntries(Object.entries(BONUS).map(([k, b]) => [k, lireNombre(`clause-${k}`, b.nom, 0, 2e8)])),
    revente: v,
    versements: Number(document.querySelector('[name="versements"]').value),
  };
};
/** Conditions en clair : « 10 M€ après 25 matchs joués ». */
const lireConditions = (o, clauses = o.clauses) => [
  ...Object.entries(clauses ?? {}).map(([k, v]) => [BONUS[k].nom, `${euros(v)}, ${BONUS[k].condition}`]),
  ...(o.revente ? [['Part à la revente', `${o.revente} %`]] : []),
  ...(o.versements > 1 ? [['Paiement', `En ${o.versements} annuités`]] : []),
];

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
  const b = budget(s),
    libre = !j.clubId,
    gratuit = !libre && s.libreDeSigner?.(j.id),
    vu = s.observation?.(j.id),
    avis = s.interet?.(j.id),
    nous = s.effectif().filter((x) => !x.enPret && !x.jeune),
    types = [
      ['Achat', 'Achat'],
      ...(gratuit ? [['Libre', 'Pré-contrat, sans indemnité']] : []),
      ...(s.interet
        ? [
            ['Prêt', 'Prêt'],
            ['Prêt avec option', 'Prêt avec option d’achat'],
            ['Prêt avec obligation', 'Prêt avec obligation d’achat'],
          ]
        : []),
    ],
    prix = vu?.prix ?? null;
  const formulaire = libre
    ? h`<p>${j.nom} est sans club : aucune indemnité, la discussion porte sur le contrat.</p>${bouton('Ouvrir la discussion', { action: 'envoyer', genre: 'fort', icone: 'faComments' })}`
    : h`<div class="formulaire" data-type="Achat">${types.length > 1 && h`<label class="champ"><span>Type d’offre</span><select name="type" data-a-change="type">${types.map(([k, n]) => h`<option value="${k}">${n}</option>`)}</select></label>`}<div class="champs pour-somme">${champMontant('offreMontant', 'Montant fixe', prix ? prix[0] : j.valeur, { aide: prix ? `Prix probable : ${euros(prix[0])} à ${euros(prix[1])} (${vu.nom.toLowerCase()})` : `Valeur estimée : ${euros(j.valeur)}` })}${s.interet ? '' : champMontant('offreBonus', 'Bonus', 0, { aide: 'Versé selon les résultats' })}</div><div class="champs pour-option">${champMontant('offreOption', 'Prix de l’achat', j.valeur, { aide: 'Payé à la fin du prêt' })}</div><div class="champs pour-obligation"><label class="champ"><span>Condition de l’obligation</span><select name="condition">${[
        [0, 'Aucune : achat certain'],
        [10, '10 matchs joués'],
        [20, '20 matchs joués'],
        [30, '30 matchs joués'],
      ].map(([v, n]) => h`<option value="${v}">${n}</option>`)}</select></label></div>${
        s.interet &&
        h`<div class="pour-achat">${champsClauses()}<label class="champ"><span>Joueur proposé en échange</span><select name="echange"><option value="">Aucun</option>${nous.map((x) => h`<option value="${x.id}">${x.nom} (${x.poste}, ${x.moy})</option>`)}</select></label></div>`
      }${bouton('Proposer', { action: 'envoyer', genre: 'fort', icone: 'faPaperPlane' })}</div>`;
  return {
    titre: 'Faire une offre',
    fil,
    corps: h`${enTeteNego(s, j, s.club(j.clubId), s.monClub)}<div class="grille"><div class="c7">${carte('Votre proposition', formulaire)}</div><div class="c5">${carte(
      'Vos moyens',
      fiche([
        ['Marge pour les transferts', euros(b)],
        ['Marge salariale', salaire(margeSalariale(s))],
        ['Salaire actuel du joueur', salaire(j.contrat?.salaire)],
        ['Fin de contrat', j.contrat ? date(j.contrat.fin) : null],
        ...(avis ? [['Intérêt du joueur', h`${INTERETS[avis.etat][0]}. ${avis.motif}`]] : []),
      ]),
    )}</div></div>`,
    actions: {
      ...actionMontant,
      type: (c) => {
        c.closest('.formulaire').dataset.type = c.value;
        /* un prêt coûte une petite part du prix d'achat */
        const m = document.querySelector('[name=offreMontant]'),
          achat = prix ? prix[0] : j.valeur;
        m.value = c.value.startsWith('Prêt') ? Math.round((achat * 0.07) / 1e4) * 1e4 : achat;
        actionMontant.montant(m);
      },
      envoyer: async () => {
        const val = (n) => document.querySelector(`[name="${n}"]`)?.value || '',
          type = libre ? 'Achat' : val('type') || 'Achat',
          sansSomme = libre || type === 'Libre';
        const montant = sansSomme ? 0 : lireNombre('offreMontant', 'Montant', 0, b),
          plus =
            type !== 'Achat' || sansSomme
              ? {}
              : s.interet
                ? lireClauses()
                : { bonus: lireNombre('offreBonus', 'Bonus', 0, 5e7) },
          bonus = plus.bonus ?? Object.values(plus.clauses ?? {}).reduce((t, v) => t + v, 0),
          option = /option|obligation/.test(type) ? lireNombre('offreOption', 'Prix de l’achat', 0, 1e9) : 0;
        const echangeId = type === 'Achat' ? val('echange') : '';
        if (
          !libre &&
          !(await ctx.confirmer({
            titre: 'Envoyer l’offre',
            texte: sansSomme
              ? `${j.nom} sera contacté pour rejoindre le club à la fin de son contrat.`
              : `${euros(montant)}${bonus ? `, plus ${euros(bonus)} de bonus,` : ''} pour ${type === 'Achat' ? j.nom : `le ${type.toLowerCase()} de ${j.nom}`}${plus.revente ? `, et ${plus.revente} % à la revente` : ''}${option ? `, puis ${euros(option)} pour l’achat` : ''}${echangeId ? `, avec ${s.joueur(echangeId).nom} en échange` : ''}.`,
            oui: 'Envoyer',
          }))
        )
          return;
        const id = await ctx.agir('offre', {
          ...{ joueurId: j.id, montant, type: type === 'Libre' ? 'Achat' : type, option, ...plus },
          ...{ condition: Number(val('condition') || 0), echangeId: echangeId || null },
        });
        ctx.avis(sansSomme ? 'Discussion ouverte' : 'Offre envoyée');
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
    pause = o.statut === 'suspendue',
    aNous = recue ? o.statut === 'attente' : o.statut === 'contre',
    vu = s.observation?.(j.id),
    repondre =
      (choixFait, texte, plus = {}) =>
      async () => {
        if (texte && !(await ctx.confirmer(texte))) return;
        await ctx.agir('repondreOffre', { id: o.id, choix: choixFait, ...plus });
        ctx.avis(
          {
            ...{ accepter: 'Accord donné', refuser: 'Offre refusée', retirer: 'Vous vous êtes retiré' },
            ...{ suspendre: 'Discussion en pause', reprendre: 'Discussion reprise' },
          }[choixFait],
        );
        ctx.redessiner();
      };
  const contre = o.contre && o.statut === 'contre' && !recue,
    valeur = contre ? o.contre : o.montant,
    clauses = (contre && o.contreClauses) || o.clauses,
    bonus = clauses ? Object.values(clauses).reduce((t, v) => t + v, 0) : o.bonus,
    b = budget(s);
  const details = [
    ...(o.type !== 'Achat' ? [['Type', o.type === 'Libre' ? 'Sans indemnité' : o.type]] : []),
    ...((o.optionDemandee ?? o.option) ? [['Prix de l’achat', euros(o.optionDemandee ?? o.option)]] : []),
    ...(o.condition ? [['Condition de l’obligation', `${o.condition} matchs joués`]] : []),
    ...(o.detaille ? lireConditions(o, clauses) : []),
    ...(o.echangeId ? [['En échange', lienJoueur(s.joueur(o.echangeId))]] : []),
    ...(o.arrivee ? [['Arrivée prévue', date(o.arrivee)]] : []),
  ];
  const repere = [
    ['Valeur du joueur', euros(j.valeur)],
    [
      'Prix demandé',
      recue
        ? o.voulu
          ? `${euros(o.voulu.montant)} (notre demande)`
          : 'À fixer'
        : o.contre
          ? euros(o.contre)
          : vu?.prix
            ? `Entre ${euros(vu.prix[0])} et ${euros(vu.prix[1])}`
            : 'Pas encore connu',
    ],
    ...(recue ? [] : [['Budget restant', euros(b)]]),
    ['Marge salariale', salaire(margeSalariale(s))],
    ['Salaire actuel', salaire(j.contrat?.salaire)],
    ['Fin de contrat', j.contrat ? date(j.contrat.fin) : null],
  ];
  const attente = recue ? o.statut === 'contre' : o.statut === 'attente',
    corrige = o.detaille ? !refus && !pause && (recue ? aNous : true) : !refus && (!recue || aNous);
  const formulaire = h`<div class="formulaire"><div class="champs">${champMontant('offreMontant', recue ? 'Votre prix' : 'Montant fixe', recue ? (o.voulu?.montant ?? o.montant) : o.montant)}${o.detaille || recue ? '' : champMontant('offreBonus', 'Bonus', o.bonus)}</div>${o.detaille && o.type === 'Achat' ? champsClauses(recue && o.voulu ? { ...o, clauses: o.voulu.clauses } : o) : ''}${/option|obligation/.test(o.type) ? champMontant('offreOption', 'Prix de l’achat', o.option || j.valeur) : ''}${bouton('Proposer', { action: 'modifier', icone: 'faPaperPlane' })}</div>`;
  const ligne = (x) =>
    [
      x.texte,
      x.montant !== null && x.montant !== undefined ? euros(x.montant) : null,
      x.bonus ? `+ ${euros(x.bonus)} de bonus` : null,
      x.revente ? `${x.revente} % à la revente` : null,
      x.versements > 1 ? `en ${x.versements} annuités` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  return {
    titre: `Négociation : ${j.nom}`,
    fil: [['Transferts', 'transferts?onglet=offres']],
    corps: h`${enTeteNego(s, j, recue ? s.monClub : autre, recue ? autre : s.monClub)}<div class="grille"><div class="c7">${carte(
      contre ? 'Demande du club' : 'Proposition actuelle',
      h`<div class="chiffres deux">${chiffre('Montant fixe', euros(valeur), { ton: 'accent' })}${chiffre('Bonus possibles', bonus ? euros(bonus) : 'Aucun', { sous: bonus ? 'Payés si la condition est remplie' : undefined })}</div>${details.length > 0 && fiche(details)}<p>${statutOffre(o, s)} ${ouverte(o, s) && o.statut !== 'acceptee' && h`<span class="doux">Échéance : ${date(o.echeance)}${ecartJours(s.date, o.echeance) <= 2 ? ', bientôt' : ''}</span>`}</p>${o.motif && !refus && !attente && h`<p class="contre-motif">${icone('faComments')}${o.motif}</p>`}${
        refus
          ? o.statut === 'acceptee' && !recue
            ? h`<p>${o.type === 'Libre' ? 'Aucune indemnité à payer.' : 'Le club est d’accord.'} Il reste à convaincre le joueur.</p>${bouton('Négocier le contrat', { href: lien(`contrat/${j.id}?offre=${o.id}`), genre: 'fort', icone: 'faFileSignature' })}`
            : h`<p class="doux">${refus}</p>`
          : pause
            ? h`<p>La discussion est en pause. Elle reste possible jusqu’au ${date(o.echeance)}, et la somme n’est plus réservée.</p>${bouton('Reprendre la discussion', { action: 'reprendre', genre: 'fort', icone: 'faPlay' })}`
            : h`${aNous ? h`<div class="rang">${bouton('Accepter', { action: 'accepter', genre: 'fort', icone: 'faCheck' })}${bouton('Refuser', { action: 'refuser', icone: 'faXmark' })}</div>` : h`<p class="doux">Réponse attendue de ${autre?.nom ?? j.nom}${o.reponseLe ? ` vers le ${date(o.reponseLe)}` : ''}. Avancez dans le calendrier pour la recevoir.</p>`}${corrige && (!recue || s.interet) ? h`<details class="avances"${aNous && !recue ? brut(' open') : ''}><summary>${icone('faPen')}${recue ? 'Faire une contre-proposition' : 'Modifier votre offre'}</summary>${formulaire}</details>` : ''}<div class="rang">${o.detaille ? bouton('Mettre en pause', { action: 'suspendre', icone: 'faClock' }) : ''}${!recue || (o.detaille && attente) ? bouton('Se retirer', { action: 'retirer', genre: 'danger-doux', icone: 'faArrowRightFromBracket' }) : ''}</div>`
      }`,
    )}</div><div class="c5">${s.finances && s.interet ? carte('Repères', fiche(repere)) : ''}${carte('Historique', h`<ol class="fil-offre">${[...o.historique].reverse().map((x) => h`<li class="${x.par}"><small>${date(x.date)} · ${x.par === 'nous' ? (s.monClub?.nom ?? 'Vous') : x.joueur ? j.nom : (autre?.nom ?? j.nom)}</small><b>${ligne(x)}</b></li>`)}</ol>`, { ic: 'faClockRotateLeft' })}</div></div>`,
    actions: {
      ...actionMontant,
      accepter: repondre('accepter', {
        titre: 'Accepter l’offre',
        texte: recue
          ? `${j.nom} rejoindra ${autre.nom} pour ${euros(valeur)}${bonus ? ` et jusqu’à ${euros(bonus)} de bonus` : ''}. Cette décision est définitive.`
          : `Vous acceptez de payer ${euros(valeur)}${bonus ? ` et jusqu’à ${euros(bonus)} de bonus` : ''}.`,
        oui: 'Accepter',
      }),
      refuser: repondre('refuser', { titre: 'Refuser l’offre', texte: 'La négociation sera close.', oui: 'Refuser' }),
      suspendre: repondre('suspendre'),
      reprendre: repondre('reprendre'),
      retirer: repondre('retirer', {
        titre: 'Se retirer',
        texte: recue ? 'Vous mettez fin à cette discussion.' : `Votre offre pour ${j.nom} sera annulée.`,
        oui: 'Se retirer',
        danger: true,
      }),
      modifier: async () => {
        const montant = lireNombre('offreMontant', 'Montant', 0, recue ? 2e9 : b + o.montant),
          plus = o.detaille ? lireClauses() : { bonus: recue ? 0 : lireNombre('offreBonus', 'Bonus', 0, 5e7) },
          option = document.querySelector('[name="offreOption"]')
            ? { option: lireNombre('offreOption', 'Prix de l’achat', 0, 2e9) }
            : {};
        await ctx.agir('repondreOffre', { id: o.id, choix: 'modifier', montant, ...plus, ...option });
        ctx.avis(recue ? 'Contre-proposition envoyée' : 'Nouvelle offre envoyée');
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
    c = j.contrat,
    dossier = s.offres.find((o) => o.id === offreId),
    pret = Boolean(dossier?.type?.startsWith('Prêt'));
  if (r || (!c && !offreId))
    return {
      titre: 'Contrat',
      fil: [[j.nom, 'joueur/' + j.id]],
      corps: vide(
        'faFileSignature',
        r || 'Aucun contrat connu.',
        bouton('Revenir à la fiche', { href: lien('joueur/' + j.id) }),
      ),
    };
  const prevu = s.statutPrevu?.(j.id),
    salaireDepart =
      c?.salaire ??
      s
        .effectif()
        .map((x) => x.contrat?.salaire ?? 0)
        .sort((a, b) => a - b)[Math.floor(s.effectif().length / 2)] ??
      100000,
    /* la durée compte à partir de l'arrivée, qui peut attendre la fin du contrat ou l'ouverture du marché */
    debut =
      dossier?.type === 'Libre' && j.clubId
        ? `${c.fin.slice(0, 4)}-07-01`
        : offreId && j.clubId && s.marche && !s.marche.ouvert
          ? s.marche.ouverture
          : s.date,
    an = +debut.slice(0, 4) + (debut.slice(5) >= '02-02' ? 1 : 0),
    role =
      prevu &&
      h`<label class="champ"><span>Rôle promis</span><select name="statut">${STATUTS.map((x) => h`<option value="${x.cle}"${x.cle === (offreId ? prevu : (c?.statutId ?? prevu)) ? brut(' selected') : ''}>${x.nom} (${Math.round(x.part * 100)} % des minutes)</option>`)}</select><small>Rôle réaliste aujourd’hui : ${STATUTS.find((x) => x.cle === prevu).nom.toLowerCase()}.</small></label>`;
  const proposition = pret
    ? h`<div class="formulaire">${role}<p class="doux">Le salaire de son contrat actuel est partagé à parts égales entre les deux clubs jusqu’à la fin du prêt.</p><p class="contre" role="status" hidden></p>${bouton('Proposer', { action: 'signer', genre: 'fort', icone: 'faFileSignature' })}</div>`
    : h`<div class="formulaire">${role}${champMontant('salaire', 'Salaire annuel', salaireDepart, { pas: 10000 })}<div class="champs"><label class="champ"><span>Durée</span><select name="duree">${[1, 2, 3, 4, ...(s.interet ? [5] : [])].map((n) => h`<option value="${n}"${n === 3 ? brut(' selected') : ''}>Jusqu’en juin ${an + n - 1}</option>`)}</select></label>${champMontant('prime', 'Prime de match', c?.prime || 0, { pas: 1000 })}${s.interet ? champMontant('clause', 'Clause de départ', (!offreId && c?.liberation) || 0, { aide: '0 : aucune clause' }) : ''}</div>${
        s.interet &&
        h`<details class="avances"><summary>${icone('faSliders')}Primes</summary><div class="champs">${Object.entries(PRIMES_JOUEUR).map(([k, n]) => champMontant(`prime-${k}`, n, (!offreId && k !== 'signature' && c?.primes?.[k]) || 0, { pas: k === 'buts' || k === 'passes' ? 1000 : 50000, aide: { signature: 'Payée à la signature, sur le budget de transfert', fidelite: 'Payée chaque fin de saison', titres: 'Payée à chaque trophée' }[k] }))}</div></details>`
      }<p class="contre" role="status" hidden></p>${bouton('Proposer', { action: 'signer', genre: 'fort', icone: 'faFileSignature' })}</div>`;
  return {
    titre: offreId ? 'Contrat du joueur' : 'Prolongation',
    fil: [[j.nom, 'joueur/' + j.id]],
    corps: h`<div class="grille"><div class="c4">${carte(
      null,
      h`<div class="homme">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 84 })}<div><b>${lienJoueur(j)}</b><p>${j.poste} · ${ans(j)}</p></div></div>${fiche(
        [
          ['Valeur', euros(j.valeur)],
          ['Salaire actuel', salaire(c?.salaire)],
          ['Fin actuelle', c ? date(c.fin) : null],
          ['Prime actuelle', c?.prime ? euros(c.prime) : 'Aucune'],
          ...(s.finances?.salaires.saisons
            ? [
                ['Masse salariale', salaire(s.finances.salaires.utilise)],
                ['Marge salariale', salaire(margeSalariale(s))],
                [
                  `Déjà engagé en ${s.finances.salaires.saisons[1].saison}`,
                  euros(s.finances.salaires.saisons[1].montant),
                ],
              ]
            : []),
        ],
      )}`,
    )}</div><div class="c8">${carte('Votre proposition', proposition)}</div></div>`,
    actions: {
      ...actionMontant,
      signer: async () => {
        const marge = margeSalariale(s) + (offreId ? 0 : (c?.salaire ?? 0)),
          val = (n) => document.querySelector(`[name=${n}]`)?.value,
          sal = pret ? (c?.salaire ?? 0) : lireNombre('salaire', 'Salaire annuel', 10000, Math.max(10000, marge)),
          prime = pret ? 0 : lireNombre('prime', 'Prime de match', 0, 500000),
          clause = val('clause') ? lireNombre('clause', 'Clause de départ', 0, 2e9) : 0,
          duree = pret ? 1 : Number(val('duree')),
          primes = val('prime-signature')
            ? Object.fromEntries(
                Object.entries(PRIMES_JOUEUR).map(([k, n]) => [k, lireNombre(`prime-${k}`, n, 0, 1e8)]),
              )
            : undefined;
        const x = await ctx.agir('contrat', {
          ...{ joueurId: j.id, salaire: sal, duree, prime, offreId },
          ...{ statut: val('statut'), clause: clause || null, primes },
        });
        if (x.refus) {
          ctx.avis(x.motif, 'mauvais');
          return ctx.remplacer(offreId ? 'offre/' + offreId : `joueur/${j.id}?onglet=contrat`);
        }
        if (!x.accord) {
          const p = document.querySelector('.contre');
          p.hidden = false;
          p.innerHTML = h`${icone('faComments')}<span>${x.motif ? `${x.motif} ` : ''}Le joueur demande <b>${salaire(x.contre.salaire)}</b>${x.contre.duree && x.contre.duree !== duree ? ` pour ${x.contre.duree} an${x.contre.duree > 1 ? 's' : ''}` : ''}.${x.reste === 1 ? ' Il n’écoutera plus qu’une proposition.' : ''}</span>`;
          return;
        }
        ctx.avis(
          x.arrivee
            ? `${j.nom} arrivera le ${date(x.arrivee)}`
            : offreId
              ? `${j.nom} rejoint le club`
              : 'Contrat signé',
        );
        ctx.remplacer(`joueur/${j.id}?onglet=contrat`);
      },
    },
  };
}
