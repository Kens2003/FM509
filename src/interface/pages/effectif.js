/** Effectif et comparateur. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { cle, euros, nombre, ans, moyenneAge } from '../noyau/format.js';
import { maillot, drapeau } from '../composants/dessins.js';
import {
  carte,
  vide,
  tableau,
  filtres,
  choix,
  recherche,
  condition,
  etatJoueur,
  indisponible,
  ligneJoueur,
  lienJoueur,
  menuJoueur,
  onglets,
  ongletActif,
  panneau,
  pays,
  bouton,
} from '../composants/elements.js';
import { NOMS_LIGNES, POSTES } from '../tactique/formations.js';
import { auPoste } from '../recherche/filtres.js';
import { contrats, deleguerProlongation } from './contrats.js';

export const ORDRE = Object.keys(POSTES);
const poste = (j) =>
  h`<abbr class="poste" title="${POSTES[j.poste]}">${j.poste}</abbr>${j.autresPostes?.length ? h` <small class="doux" title="Postes maîtrisés : ${j.autresPostes.map((p) => POSTES[p]).join(', ')}">${j.autresPostes.join(', ')}</small>` : ''}`;
/** Un jeune de la maison compte ses matchs de jeunes ; un joueur du groupe garde ceux des professionnels. */
const compteDe = (s, j, cleStat, cleJeune) =>
  j.jeune && !j.ecarte ? (j.statsJeunes?.[cleJeune] ?? 0) : (s.statsJoueur(j.id)?.[cleStat] ?? 0);
const minutesDe = (s, j) => compteDe(s, j, 'minutes', 'min');
export const COLONNES = (s) => ({
  joueur: { id: 'joueur', nom: 'Joueur', cls: 'fige', val: (j) => j.court || j.nom, rendu: (j) => ligneJoueur(s, j) },
  poste: { id: 'poste', nom: 'Poste', val: (j) => ORDRE.indexOf(j.poste), rendu: poste },
  moy: {
    id: 'moy',
    nom: 'MOY',
    titre: 'Note générale sur 100, au poste naturel',
    num: true,
    val: (j) => j.moy ?? null,
    rendu: (j) => h`<b class="moy">${j.moy ?? '–'}</b>`,
  },
  age: { id: 'age', nom: 'Âge', num: true, val: (j) => j.age, rendu: (j) => j.age ?? '–' },
  nat: { id: 'nat', nom: 'Nat.', titre: 'Nationalité', val: (j) => j.nationalite, rendu: (j) => pays(j.nationalite) },
  club: {
    id: 'club',
    nom: 'Club',
    val: (j) => s.club(j.clubId)?.court ?? '',
    rendu: (j) =>
      s.club(j.clubId) ? h`<a href="${lien('club/' + j.clubId)}">${s.club(j.clubId).court}</a>` : 'Sans club',
  },
  valeur: { id: 'valeur', nom: 'Valeur', num: true, val: (j) => j.valeur, rendu: (j) => euros(j.valeur) },
  condition: { id: 'condition', nom: 'Condition', val: (j) => j.condition, rendu: condition },
  temps: {
    id: 'temps',
    nom: 'Temps de jeu',
    titre: 'Minutes jouées cette saison',
    num: true,
    val: (j) => minutesDe(s, j),
    rendu: (j) =>
      minutesDe(s, j) ? `${nombre(minutesDe(s, j))} min` : h`<span class="doux" title="Pas encore joué">–</span>`,
  },
  contrat: {
    id: 'contrat',
    nom: 'Contrat',
    val: (j) => j.contrat?.fin ?? null,
    rendu: (j) => (j.contrat?.fin ? h`<span class="nowrap">Juin ${j.contrat.fin.slice(0, 4)}</span>` : '–'),
  },
  salaire: {
    id: 'salaire',
    nom: 'Salaire annuel',
    num: true,
    val: (j) => j.contrat?.salaire ?? null,
    rendu: (j) => euros(j.contrat?.salaire),
  },
  matchs: {
    id: 'matchs',
    nom: 'Matchs',
    num: true,
    val: (j) => compteDe(s, j, 'matchs', 'm'),
    rendu: (j) => compteDe(s, j, 'matchs', 'm'),
  },
  buts: {
    id: 'buts',
    nom: 'Buts',
    num: true,
    val: (j) => compteDe(s, j, 'buts', 'b'),
    rendu: (j) => compteDe(s, j, 'buts', 'b'),
  },
  etat: { id: 'etat', nom: 'État', val: (j) => (indisponible(j) ? 0 : 1), rendu: (j) => etatJoueur(s, j) },
  menu: { id: 'menu', nom: '', rendu: menuJoueur },
});
export const attrsJoueur = (j) => ({ 'data-joueur': j.id, 'data-lien': lien('joueur/' + j.id) });
export const filtrePoste = (q) =>
  choix(
    'poste',
    [
      ['', 'Tous'],
      ...NOMS_LIGNES.map((n, i) => [`l${i}`, n]),
      ...ORDRE.slice(1).map((p) => [p, `${p} – ${POSTES[p]}`]),
    ],
    q.poste,
    'Poste',
  );
export { auPoste } from '../recherche/filtres.js';

export function effectif(ctx) {
  const { s } = ctx,
    ef = s.effectif();
  if (!ef.length)
    return {
      titre: 'Effectif',
      corps: vide(
        'faShirt',
        s.monClub ? 'Aucun joueur dans l’effectif.' : 'Vous n’avez pas encore de club.',
        null,
        'Votre effectif apparaîtra ici.',
      ),
    };
  const V = [
      ['groupe', 'Groupe'],
      ['contrats', 'Contrats et salaires'],
    ],
    o = ongletActif(ctx, V);
  return {
    titre: 'Effectif',
    corps: h`${onglets(V, o)}${panneau(o === 'contrats' ? contrats(ctx) : tableauEffectif(ctx, ef), o)}`,
    actions: {
      vendre: async (b) => {
        await ctx.agir('liste', { joueurId: b.dataset.id });
        ctx.avis(s.joueur(b.dataset.id).surListe ? 'Les clubs intéressés sont prévenus' : 'Il n’est plus à vendre');
        ctx.redessiner();
      },
      laisserContrat: async (b) => {
        await ctx.agir('laisserContrat', { joueurId: b.dataset.id });
        ctx.avis(s.joueur(b.dataset.id).sansSuite ? 'Son contrat ira à son terme' : 'La discussion reste ouverte');
        ctx.redessiner();
      },
      deleguerContrat: (b) => deleguerProlongation(ctx, s.joueur(b.dataset.id)),
    },
  };
}
/** Synthèse, filtres et tableau d'un groupe. Le même sert à l'équipe professionnelle et au centre de formation. */
export function tableauEffectif(ctx, ef, { legende = 'Effectif', marche = true } = {}) {
  const { s, q } = ctx,
    C = COLONNES(s),
    absents = ef.filter(indisponible).length,
    plus = q.col === '1',
    l = ef.filter(
      (j) =>
        auPoste(j, q.poste, q.strict === '1') &&
        (!q.q || cle(j.nom).includes(cle(q.q))) &&
        (!q.etat || (q.etat === 'dispo' ? !indisponible(j) : q.etat === 'liste' ? j.surListe : indisponible(j))),
    );
  return h`<ul class="synthese"><li><b>${ef.length}</b> joueurs</li><li><b>${nombre(moyenneAge(ef), 1)}</b> ans en moyenne</li><li><b>${euros(ef.reduce((t, j) => t + (j.valeur || 0), 0))}</b> de valeur</li>${s.suitLaSante && h`<li><b>${absents}</b> ${absents > 1 ? 'indisponibles' : 'indisponible'}</li>`}</ul>
    ${filtres(
      recherche('q', q.q, 'Rechercher un joueur'),
      filtrePoste(q),
      choix(
        'etat',
        [
          ['', 'Tous'],
          ['dispo', 'Disponibles'],
          ['indispo', 'Indisponibles'],
          ...(marche ? [['liste', 'Sur la liste des transferts']] : []),
        ],
        q.etat,
        'État',
      ),
      q.poste &&
        h`<label class="case"><input type="checkbox" data-filtre="strict"${q.strict === '1' ? brut(' checked') : ''} /><span>Poste principal uniquement</span></label>`,
      h`<label class="case"><input type="checkbox" data-filtre="col"${plus ? brut(' checked') : ''} /><span>Salaire, matchs et buts</span></label>`,
    )}
    ${tableau(ctx, [C.joueur, C.poste, C.moy, C.age, C.nat, C.valeur, C.condition, C.temps, ...(plus ? [C.matchs, C.buts, C.salaire] : []), C.contrat, C.etat, C.menu], l, { defaut: 'poste:asc', attrsLigne: attrsJoueur, legende, videTexte: 'Aucun joueur avec ces filtres.' })}`;
}

/* ---------- Comparateur ---------- */
export function comparer(ctx) {
  const { s, q } = ctx,
    a = s.joueur(ctx.id),
    b = s.joueur(ctx.sous),
    comps = a ? s.competitionsDe(a.clubId) : [];
  if (ctx.id && !a) return null;
  const tete = (j, cote) =>
    j
      ? h`<div class="cmp-joueur">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 84 })}<div><h2>${lienJoueur(j)}</h2><p>${s.club(j.clubId)?.nom ?? 'Sans club'}</p><p>${drapeau(j.nationalite)} ${ans(j)} · ${POSTES[j.poste]}</p></div>${bouton('Changer', { action: 'changer', id: cote, icone: 'faRightLeft', genre: 'discret' })}</div>`
      : h`<div class="cmp-joueur a-choisir">${maillot(null, null, { taille: 84 })}${bouton('Choisir un joueur', { action: 'changer', id: cote, genre: 'fort', icone: 'faPlus' })}</div>`;
  const ligne = (nom, x, y, { dec = 0, max, fmt = (v) => nombre(v, dec), sens = 1 } = {}) => {
    const ok = x !== null && x !== undefined && y !== null && y !== undefined,
      m = max || Math.max(x || 0, y || 0, 1),
      e = ok ? x - y : 0;
    return h`<div class="cmp-ligne"><b class="${ok && e * sens > 0 ? 'mieux' : ''}">${x === null || x === undefined ? '–' : fmt(x)}</b><i class="g"><u style="--v:${(100 * (x || 0)) / m}%"></u></i><span>${nom}${ok && Math.abs(e) > 1e-9 && h`<small>écart ${fmt(Math.abs(e))}</small>`}</span><i><u style="--v:${(100 * (y || 0)) / m}%"></u></i><b class="${ok && e * sens < 0 ? 'mieux' : ''}">${y === null || y === undefined ? '–' : fmt(y)}</b></div>`;
  };
  const sa = a && s.statsJoueur(a.id, { comp: q.comp }),
    sb = b && s.statsJoueur(b.id, { comp: q.comp });
  return {
    titre: 'Comparer',
    fil: [['Effectif', 'effectif']],
    corps: h`<div class="cmp-tete">${tete(a, 'a')}<span class="vs">${icone('faCodeCompare')}</span>${tete(b, 'b')}</div>${
      a && b
        ? h`${filtres(choix('comp', [['', 'Toutes'], ...comps.map((c) => [c.id, c.nom])], q.comp, `Compétition, saison ${s.saison}`))}<div class="grille"><div class="c6">${carte('Repères', h`${ligne('MOY', a.moy, b.moy, { max: 100 })}${ligne('Âge', a.age, b.age, { sens: 0 })}${ligne('Valeur', a.valeur, b.valeur, { fmt: euros })}${ligne('Condition (%)', a.condition, b.condition, { max: 100 })}`)}${carte(
            'Saison',
            sa || sb
              ? h`${[
                  ['Matchs', 'matchs'],
                  ['Minutes', 'minutes'],
                  ['Buts', 'buts'],
                  ['Passes décisives', 'passes'],
                ].map(([n, k]) =>
                  ligne(n, sa?.[k], sb?.[k]),
                )}${ligne('Cartons jaunes', sa?.jaunes, sb?.jaunes, { sens: -1 })}`
              : vide('faChartSimple', 'Aucun match dans ce périmètre.'),
          )}</div><div class="c6">${['gardien', 'technique', 'physique', 'mental'].filter((g) => a.attributs[g] || b.attributs[g]).map((g) => carte({ gardien: 'Gardien', technique: 'Technique', physique: 'Physique', mental: 'Mental' }[g], h`${[...new Set([...Object.keys(a.attributs[g] ?? {}), ...Object.keys(b.attributs[g] ?? {})])].map((k) => ligne(k, a.attributs[g]?.[k], b.attributs[g]?.[k], { max: 100 }))}`))}</div></div>`
        : vide('faCodeCompare', 'Choisissez deux joueurs à comparer.')
    }`,
    actions: {
      changer: async (x) => {
        const id = await choisirJoueur(ctx, [a?.id, b?.id]);
        if (!id) return;
        const [g, d] = x.dataset.id === 'a' ? [id, b?.id] : [a?.id, id];
        ctx.remplacer(`comparer/${g ?? id}${d ? '/' + d : ''}${q.comp ? '?comp=' + q.comp : ''}`);
      },
    },
  };
}
export function choisirJoueur(ctx, exclus = []) {
  const { s } = ctx;
  let choisi = null;
  let tour = 0;
  const rendre = async (t) => {
    const k = cle(t),
      l = (k ? ((await s.rechercherJoueurs?.(t, 30)) ?? s.joueurs.filter((j) => cle(j.nom).includes(k))) : s.effectif())
        .filter((j) => !exclus.includes(j.id))
        .slice(0, 30);
    return l.length
      ? h`${l.map((j) => h`<button type="button" class="choix-joueur" data-j="${j.id}">${maillot(s.club(j.clubId)?.tenue, j.numero, { taille: 30 })}<span>${j.nom}<small>${s.club(j.clubId)?.nom ?? 'Sans club'}</small></span><em>${j.poste}</em></button>`)}`
      : vide('faMagnifyingGlass', 'Aucun joueur trouvé.');
  };
  return ctx
    .fenetre({
      titre: 'Choisir un joueur',
      cls: 'recherche',
      boutons: [],
      corps: h`<label class="champ-ic">${icone('faMagnifyingGlass')}<input type="search" autofocus placeholder="Nom du joueur" aria-label="Nom du joueur" autocomplete="off" /></label><div class="trouves"></div>`,
      monter(d, fermer) {
        const z = d.querySelector('.trouves');
        const maj = async (t) => {
          const n = ++tour,
            r = await rendre(t);
          if (n === tour) z.innerHTML = r;
        };
        maj('');
        d.querySelector('input').addEventListener('input', (e) => maj(e.target.value));
        z.addEventListener('click', (e) => {
          const b = e.target.closest('[data-j]');
          if (b) {
            choisi = b.dataset.j;
            fermer('ok');
          }
        });
      },
    })
    .then(() => choisi);
}
