/** Le marché : recherche par critères, recherches prêtes ou enregistrées, et aide quand la liste se vide. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { stockage } from '../noyau/stockage.js';
import { nombre, pluriel } from '../noyau/format.js';
import { nomPays } from '../composants/dessins.js';
import { bouton, choix, filtres, puce, recherche, tableau, vide } from '../composants/elements.js';
import { LIGNES_POSTES, NOMS_LIGNES, POSTES } from '../tactique/formations.js';
import { conseil, criteres, degre, filtrer, PRETES } from '../recherche/filtres.js';
import { ATTRIBUTS } from '../../donnees/configuration/attributs.js';
import { FAMILLES, LISTE } from '../../tactique/traits.js';
import { ROLES } from '../../tactique/signature.js';
import { attrsJoueur } from './effectif.js';
import { budget, INTERETS, margeSalariale } from './transferts.js';

const RANG_INTERET = { interesse: 0, hesite: 1, inconnu: 2, refuse: 3 };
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
/* ce qui n'est pas un critère de recherche */
const HORS = ['onglet', 'tri', 'max', 'tri2'];
const lireSauvees = () => {
  try {
    const l = JSON.parse(stockage.lire('recherches') ?? '[]');
    return Array.isArray(l) ? l.filter((x) => x && typeof x.nom === 'string' && x.q && typeof x.q === 'object') : [];
  } catch {
    return [];
  }
};
const borne = (nom, valeur, etiquette) =>
  h`<label class="champ champ-court"><span>${etiquette}</span><input type="number" min="0" step="any" inputmode="decimal" data-filtre="${nom}" value="${valeur ?? ''}" placeholder="Libre" /></label>`;
const case_ = (nom, valeur, etiquette) =>
  h`<label class="case"><input type="checkbox" data-filtre="${nom}"${valeur ? brut(' checked') : ''} /><span>${etiquette}</span></label>`;
const TRIS = [
  ['', 'Aucun'],
  ['age', 'Plus jeunes d’abord'],
  ['valeur', 'Moins chers d’abord'],
  ['salaire', 'Salaires les plus bas'],
  ['contrat', 'Fins de contrat proches'],
];
/** Second tri : il départage les joueurs égaux sur la colonne choisie. */
const SECOND = {
  age: (j) => j.age ?? 99,
  valeur: (j) => j.valeur ?? 1e12,
  salaire: (j) => j.contrat?.salaire ?? 1e12,
  contrat: (j) => +(j.contrat?.fin ?? '2099').replace(/-/g, ''),
};
const ATTRIBUTS_CHOIX = [
  ['', 'Aucun'],
  ...Object.values(ATTRIBUTS)
    .flatMap((x) => Object.values(x))
    .map((n) => [n, n])
    .sort((a, b) => a[1].localeCompare(b[1], 'fr')),
];
const vuDe = (x) =>
  x.vers !== undefined
    ? `Passer de ${nombre(x.de, x.de % 1 ? 1 : 0)} à ${nombre(x.vers, x.vers % 1 ? 1 : 0)}${x.unite} rendrait ${pluriel(x.n, 'profil visible', 'profils visibles')}.`
    : `Sans lui, ${pluriel(x.n, 'profil reviendrait', 'profils reviendraient')}.`;

export function marche(ctx, C) {
  const { s, q } = ctx,
    tous = s.joueurs.filter((j) => j.clubId !== s.clubId && !j.jeune);
  if (!tous.length)
    return vide(
      'faRightLeft',
      'Le marché est vide pour l’instant.',
      null,
      'Les joueurs apparaîtront quand les clubs seront installés.',
    );
  const moyens = s.finances ? { transfert: budget(s), salaires: margeSalariale(s) } : null,
    actifs = criteres(s, q, moyens),
    l = filtrer(tous, actifs),
    aide = l.length < 3 && conseil(tous, actifs),
    choisis = new Set((q.poste ?? '').split(',').filter(Boolean)),
    second = SECOND[q.tri2];
  if (second) l.sort((a, b) => second(a) - second(b));
  const posteCherche = [...choisis].filter((p) => p[0] !== 'l'),
    colPoste = {
      ...C.poste,
      rendu(j) {
        const d =
          posteCherche.length &&
          posteCherche.map((p) => degre(j, p)).sort((a, b) => ORDRE_DEGRE.indexOf(a.id) - ORDRE_DEGRE.indexOf(b.id))[0];
        return h`${C.poste.rendu(j)}${d && d.id !== 'naturel' ? h`<small class="degre">${d.nom}</small>` : ''}`;
      },
    },
    sauvees = lireSauvees(),
    n = (...k) => k.filter((x) => q[x]).length,
    pret = PRETES.find(([, , x]) => Object.entries(x).every(([k, v]) => q[k] === v));
  const groupe = (nom, k, corps) =>
    h`<details class="avances"${n(...k) ? brut(' open') : ''}><summary>${icone('faSliders')}${nom}${n(...k) ? ` (${n(...k)})` : ''}</summary>${corps}</details>`;
  return h`<div class="recherches" role="group" aria-label="Recherches prêtes">${PRETES.filter(([, , x]) => s.interet || !(x.statut === 'suivi' || x.baisse)).map(([id, nom]) => h`<button type="button" class="puce-choix" aria-pressed="${pret?.[0] === id}" data-a="recherchePrete" data-id="${id}">${nom}</button>`)}${sauvees.map((x, i) => h`<span class="puce-sauvee"><button type="button" class="puce-choix" data-a="rechercheSauvee" data-id="${i}">${icone('faStar')}${x.nom}</button><button type="button" class="btn-ic" data-a="oublierRecherche" data-id="${i}" aria-label="Oublier la recherche ${x.nom}">${icone('faXmark')}</button></span>`)}</div>
    ${filtres(recherche('q', q.q, 'Joueur ou club'), borne('age_min', q.age_min, 'Âge minimal'), borne('age_max', q.age_max, 'Âge maximal'), borne('moy_min', q.moy_min, 'MOY minimale'), s.finances && case_('moyens', q.moyens, 'Dans mes moyens'), s.interet && case_('interesses', q.interesses, 'Intéressés uniquement'))}
    <div class="postes-choix" role="group" aria-label="Postes recherchés">${Object.keys(POSTES).map((p) => h`<button type="button" class="puce-choix ligne-${LIGNES_POSTES[p]}" aria-pressed="${choisis.has(p) || choisis.has(`l${LIGNES_POSTES[p]}`)}" data-a="choisirPoste" data-id="${p}" title="${POSTES[p]}, ${NOMS_LIGNES[LIGNES_POSTES[p]].toLowerCase()}">${p}</button>`)}${case_('strict', q.strict, 'Poste principal uniquement')}</div>
    ${groupe(
      'Profil et jeu',
      ['cote', 'pied', 'role', 'trait', 'a1', 'a2', 'a3', 'taille_min', 'poly', 'moy_max'],
      filtres(
        choix(
          'cote',
          [
            ['', 'Tous'],
            ['gauche', 'Gauche'],
            ['axe', 'Axe'],
            ['droite', 'Droite'],
          ],
          q.cote,
          'Côté',
        ),
        choix(
          'pied',
          [
            ['', 'Tous'],
            ['Droit', 'Droit'],
            ['Gauche', 'Gauche'],
            ['Les deux', 'Les deux'],
          ],
          q.pied,
          'Pied',
        ),
        s.signature &&
          choix(
            'role',
            [
              ['', 'Tous'],
              ...[...new Set(Object.values(ROLES).flatMap((r) => r.map((x) => x[0])))]
                .sort((a, b) => a.localeCompare(b, 'fr'))
                .map((x) => [x, x]),
            ],
            q.role,
            'Rôle',
          ),
        s.habitudes &&
          h`<label class="champ champ-court"><span>Trait</span><select data-filtre="trait"><option value="">Tous</option>${Object.entries(FAMILLES).map(([k, nom]) => h`<optgroup label="${nom}">${LISTE.filter((t) => t.famille === k).map((t) => h`<option value="${t.id}"${t.id === q.trait ? brut(' selected') : ''}>${t.nom}</option>`)}</optgroup>`)}</select></label>`,
        ...['a1', 'a2', 'a3'].map(
          (k, i) =>
            h`${choix(k, ATTRIBUTS_CHOIX, q[k], `Qualité ${i + 1}`)}${q[k] ? borne(`${k}_min`, q[`${k}_min`] ?? 75, 'Au moins') : ''}`,
        ),
        borne('moy_max', q.moy_max, 'MOY maximale'),
        borne('taille_min', q.taille_min, 'Taille minimale (cm)'),
        case_('poly', q.poly, 'Trois postes ou plus'),
      ),
    )}
    ${groupe(
      'Situation et saison',
      [
        'pays',
        'comp',
        'statut',
        'part_min',
        'part_max',
        'minutes_min',
        'minutes_max',
        'buts_min',
        'passes_min',
        'mois_max',
        'fiable',
        'retour',
      ],
      filtres(
        choix(
          'pays',
          [
            ['', 'Toutes'],
            ...[...new Set(tous.map((j) => j.nationalite))]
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
          'statut',
          [
            ...[
              ['', 'Tous'],
              ['liste', 'Sur la liste des transferts'],
              ['fin', 'En fin de contrat'],
              ['libre', 'Sans club'],
              ['pret', 'Prêt envisageable'],
            ],
            ...(s.interet ? [['suivi', 'Suivis par nos recruteurs']] : []),
          ],
          q.statut,
          'Situation',
        ),
        borne('minutes_min', q.minutes_min, 'Minutes jouées, au moins'),
        borne('part_max', q.part_max, 'Temps de jeu, au plus (%)'),
        borne('part_min', q.part_min, 'Temps de jeu, au moins (%)'),
        borne('buts_min', q.buts_min, 'Buts, au moins'),
        borne('passes_min', q.passes_min, 'Passes décisives, au moins'),
        borne('mois_max', q.mois_max, 'Fin de contrat dans (mois)'),
        case_('fiable', q.fiable, 'Disponible et en forme'),
        case_('retour', q.retour, 'Compatriotes à l’étranger'),
      ),
    )}
    ${groupe(
      'Prix et salaire',
      ['min_v', 'max_v', 'sal_max', 'inconnus'],
      filtres(
        borne('min_v', q.min_v, 'Valeur minimale (M€)'),
        borne('max_v', q.max_v, 'Valeur maximale (M€)'),
        borne('sal_max', q.sal_max, 'Salaire annuel maximal (M€)'),
        case_('inconnus', q.inconnus, 'Garder les joueurs dont le prix est inconnu'),
      ),
    )}
    <div class="compte"><b aria-live="polite">${pluriel(l.length, 'joueur')}</b>${choix('tri2', TRIS, q.tri2, 'Puis trier par')}${actifs.length ? h`${bouton('Enregistrer cette recherche', { action: 'garderRecherche', genre: 'discret', icone: 'faStar' })}${bouton('Tout effacer', { action: 'effacerFiltres', genre: 'discret', icone: 'faXmark' })}` : ''}</div>
    ${aide ? h`<p class="alerte info">${icone('faSliders')}<span>Le critère qui écarte le plus : ${aide.nom}. ${vuDe(aide)}</span>${bouton('Desserrer', { action: 'desserrer', id: aide.cles[0], genre: 'petit', attrs: { 'data-vers': aide.vers ?? '' } })}</p>` : ''}
    ${tableau(ctx, [C.joueur, C.club, colPoste, C.moy, C.age, C.nat, C.valeur, C.salaire, ...(s.interet ? [colonneInteret(s)] : []), C.temps, C.contrat, C.menu], l, { defaut: 'valeur:desc', attrsLigne: attrsJoueur, legende: 'Marché des transferts', limite: 25, videTexte: q.interesses ? 'Aucun joueur observé n’est intéressé avec ces filtres. Suivez des joueurs depuis leur fiche pour connaître leur avis.' : undefined })}`;
}
const ORDRE_DEGRE = ['naturel', 'maitrise', 'depannage', 'inhabituel'];

/** Actions de l'onglet : chaque recherche remplace la précédente, sans toucher à l'onglet ouvert. */
export const actionsMarche = (ctx) => {
  const { q } = ctx,
    poser = (x) =>
      ctx.maj({
        ...Object.fromEntries(
          Object.keys(q)
            .filter((k) => k !== 'onglet')
            .map((k) => [k, '']),
        ),
        ...x,
      });
  return {
    recherchePrete: (b) => {
      const [, , x] = PRETES.find(([id]) => id === b.dataset.id);
      poser(b.getAttribute('aria-pressed') === 'true' ? {} : x);
    },
    rechercheSauvee: (b) => poser(lireSauvees()[+b.dataset.id]?.q ?? {}),
    oublierRecherche: (b) => {
      stockage.ecrire('recherches', JSON.stringify(lireSauvees().filter((_, i) => i !== +b.dataset.id)));
      ctx.redessiner();
    },
    choisirPoste: (b) => {
      const l = new Set(
        (q.poste ?? '')
          .split(',')
          .filter(Boolean)
          .flatMap((p) => (p[0] === 'l' ? Object.keys(POSTES).filter((x) => LIGNES_POSTES[x] === +p[1]) : [p])),
      );
      l.has(b.dataset.id) ? l.delete(b.dataset.id) : l.add(b.dataset.id);
      ctx.maj({ poste: [...l].join(','), max: '' });
    },
    desserrer: (b) => ctx.maj({ [b.dataset.id]: b.dataset.vers, max: '' }),
    garderRecherche: async () => {
      let nom = '';
      const r = await ctx.fenetre({
        titre: 'Enregistrer cette recherche',
        corps: h`<label class="champ"><span>Nom</span><input type="text" name="nom" maxlength="30" autofocus autocomplete="off" /></label>`,
        boutons: [
          { id: 'non', nom: 'Annuler' },
          { id: 'oui', nom: 'Enregistrer', genre: 'fort' },
        ],
        surAction(id, d) {
          nom = d.querySelector('[name=nom]').value.trim();
          if (id === 'oui' && !nom) throw new Error('Donnez un nom à cette recherche.');
        },
      });
      if (r !== 'oui') return;
      const x = Object.fromEntries(Object.entries(q).filter(([k, v]) => v && (!HORS.includes(k) || k === 'tri')));
      stockage.ecrire(
        'recherches',
        JSON.stringify([...lireSauvees().filter((y) => y.nom !== nom), { nom, q: x }].slice(-8)),
      );
      ctx.avis('Recherche enregistrée');
      ctx.redessiner();
    },
  };
};
