/**
 * Avancer plus loin qu'un clic : le menu des destinations, le choix d'une date, la progression avec « Pause » et
 * « Arrêter », puis ce qui a interrompu l'avance. Les règles sont dans src/carriere/avance.js.
 */
import { h } from './noyau/html.js';
import { lien } from './noyau/routeur.js';
import { argent, date, ecartJours, nombre, pluriel } from './noyau/format.js';
import { bouton, fiche, lienCarte, puce } from './composants/elements.js';
import { ALERTES } from '../carriere/alertes.js';
import { DIPLOMES } from '../carriere/manager/reglages.js';

const ICONES = {
  ...{ jour: 'faCalendarDay', semaine: 'faCalendarWeek', mois: 'faCalendarDays', date: 'faCalendarCheck' },
  ...{ match: 'faFutbol', diplome: 'faMedal', mercato: 'faRightLeft' },
};
/** « jusqu'au 1er octobre 2026 », « jusqu'au prochain match (12 août 2026) ». */
const jusque = (v) =>
  v.genre === 'date' || !v.date
    ? `jusqu’au ${date(v.date ?? v.depart)}`
    : {
        match: `jusqu’au prochain match (${date(v.date)})`,
        diplome: `jusqu’au ${DIPLOMES[v.diplome]?.nom ?? 'diplôme'} (${date(v.date)})`,
        mercato: `jusqu’au mercato (${date(v.date)})`,
      }[v.genre];
const majuscule = (t) => t[0].toUpperCase() + t.slice(1);
const jours = (n) => pluriel(n, 'jour', 'jours');

/* ---------- Partir ---------- */
export function menuAvance(ctx, b) {
  const { s } = ctx,
    l = s.destinations,
    entree = (d) => ({
      nom: d.id === 'jour' ? 'Un jour (avance classique)' : d.nom,
      ...{ ic: ICONES[d.id], raison: d.raison, aide: d.date ? date(d.date) : 'Choisir dans le calendrier' },
      faire: () => (d.id === 'date' ? choisirDate(ctx) : partir(ctx, { destination: d.id })),
    }),
    /* une destination fermée garde sa raison, et son raccourci est proposé une seule fois */
    raccourcis = new Map(l.filter((d) => d.raccourci).map((d) => [d.raccourci.lien, d.raccourci.texte])),
    r = b.getBoundingClientRect();
  ctx.ouvrirMenu(
    ...[r.right - 560, r.bottom + 6, 'Avancer'],
    [
      { nom: 'Une durée', entrees: l.slice(0, 4).map(entree) },
      { nom: 'Un événement', entrees: l.slice(4).map(entree) },
      ...(raccourcis.size
        ? [
            {
              nom: 'Raccourcis',
              entrees: [...raccourcis].map(([chemin, nom]) => ({ nom, ic: 'faChevronRight', href: lien(chemin) })),
            },
          ]
        : []),
    ],
    b,
  );
}
async function choisirDate(ctx) {
  const { s } = ctx;
  let choisie = null;
  const lire = (d) => d.querySelector('input').value,
    r = await ctx.fenetre({
      titre: 'Avancer jusqu’à une date',
      cls: 'avance-date',
      corps: h`<label class="champ"><span>Date visée</span><input type="date" name="cible" min="${s.date}" value="${s.date}" required autofocus /></label>${fiche(
        [
          ['Aujourd’hui', date(s.date)],
          ['Destination', h`<b data-cible></b>`],
          ['Durée', h`<b data-duree></b>`],
        ],
      )}<p class="doux">Le calendrier s’arrête en route pour les matchs, les décisions et les alertes choisies dans les <a href="${lien('parametres?onglet=notifications')}">paramètres</a>.</p>`,
      boutons: [
        { id: 'non', nom: 'Annuler' },
        { id: 'oui', nom: 'Avancer', genre: 'fort' },
      ],
      surAction(id, d) {
        if (id !== 'oui') return true;
        const non = s.refusDate(lire(d));
        if (non) return ctx.erreurDans(d, non);
        choisie = lire(d);
        return true;
      },
      monter(d) {
        const maj = () => {
          const v = lire(d),
            non = s.refusDate(v);
          d.querySelector('[data-cible]').textContent = v ? date(v) : 'Date incomplète';
          d.querySelector('[data-duree]').textContent =
            non ?? (v === s.date ? 'Aujourd’hui : aucun jour ne passera' : jours(ecartJours(s.date, v)));
          d.querySelector('.erreur-bloc')?.remove();
        };
        d.querySelector('input').addEventListener('input', maj);
        maj();
      },
    });
  if (r === 'oui') await partir(ctx, { destination: 'date', date: choisie });
}
export const reprendre = (ctx) => partir(ctx, null);

/* ---------- En route ---------- */
const compteurs = (v) =>
  h`${fiche([
    ['Départ', date(v.depart)],
    ['Aujourd’hui', h`<b data-jour>${date(v.jour ?? v.depart)}</b>`],
    ['Destination', h`<span data-cible>${v.date ? date(v.date) : 'Plus disponible'}</span>`],
    ['Jours simulés', h`<span data-jours>${nombre(v.jours)}</span>`],
    ['Matchs joués dans le monde', h`<span data-matchs>${nombre(v.matchs)}</span>`],
    [
      'Transferts dans le monde',
      h`<span data-transferts>${nombre(v.transferts)}</span>${v.nosTransferts > 0 && h` <small>dont ${nombre(v.nosTransferts)} dans votre club</small>`}`,
    ],
    ['Vos dépenses personnelles', h`<span data-depenses>${argent(v.depenses / 100)}</span>`],
  ])}`;
const part = (s, v) => {
  const total = v.date ? ecartJours(v.depart, v.date) : 0;
  return total > 0 ? Math.min(100, Math.round((ecartJours(v.depart, s.monde.date) / total) * 100)) : null;
};
async function partir(ctx, donnees) {
  const { s } = ctx;
  ctx.retirerCartes();
  let fermer = null,
    course;
  try {
    course = ctx.agir(donnees ? 'voyager' : 'reprendre', donnees ?? {});
  } catch (e) {
    return echec(ctx, e);
  }
  /* la fenêtre s'ouvre tout de suite, pour qu'aucun autre bouton ne réponde ; elle ne se voit que si l'avance dure */
  const v = s.voyage;
  if (s.avance && v)
    ctx
      .fenetre({
        titre: `Avance ${jusque(v)}`,
        cls: 'avance-cours',
        corps: h`<div class="avance-barre" role="progressbar" aria-label="Progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>${compteurs({ ...v, jour: s.monde.date })}<p class="doux">Pause garde la destination. Arrêter l’oublie, et les jours déjà passés restent acquis.</p>`,
        boutons: [
          { id: 'arreter', nom: 'Arrêter' },
          { id: 'pause', nom: 'Pause', genre: 'fort' },
        ],
        surAction: async (id) => {
          s.interrompre(id);
          await course.catch(() => {});
        },
        monter(d, f) {
          fermer = f;
          const ecrire = (k, t) => {
            const n = d.querySelector(`[data-${k}]`);
            if (n.textContent !== t) n.textContent = t;
          };
          s.suivi = (x) => {
            const p = part(s, x),
              barre = d.querySelector('.avance-barre');
            barre.hidden = p === null;
            barre.setAttribute('aria-valuenow', p ?? 0);
            barre.firstElementChild.style.width = `${p ?? 0}%`;
            ecrire('jour', date(s.monde.date));
            ecrire('cible', x.date ? date(x.date) : 'Plus disponible');
            ecrire('jours', nombre(x.jours));
            ecrire('matchs', nombre(x.matchs));
            ecrire('transferts', nombre(x.transferts));
            ecrire('depenses', argent(x.depenses / 100));
          };
        },
      })
      /* Échap ou retour arrière : la destination est gardée */
      .then((r) => r || s.interrompre('pause'));
  let r;
  try {
    r = await course;
  } catch (e) {
    return echec(ctx, e);
  } finally {
    s.suivi = null;
    fermer?.('fin');
  }
  ctx.redessiner();
  ctx.signalerSauvegarde();
  if (r?.voyage) await presenter(ctx, r);
}
/** Une erreur en route : on dit le dernier jour sûr, et l'on revient à ce qui est enregistré. */
async function echec(ctx, e) {
  if (!e.valide) return ctx.avis(e.message || 'L’avance n’a pas abouti.', 'mauvais');
  const r = await ctx.fenetre({
    titre: 'L’avance s’est arrêtée',
    corps: h`<p>${e.message}</p><p>La journée suivante n’a pas pu se terminer. Elle n’est pas enregistrée.</p><p class="doux">Dernière partie enregistrée : ${date(ctx.s.sauvegarde.date)}.</p>`,
    boutons: [{ id: 'revenir', nom: 'Revenir au dernier état enregistré', genre: 'fort' }],
  });
  if (r === 'revenir') await ctx.revenir();
}

/* ---------- À l'arrêt ---------- */
const NOMS = {
  ...{ decision: 'Décision à prendre', offre: 'Offre pour un joueur', presse: 'Presse', match: 'Match' },
  ...{ saison: 'Fin de saison', echeance: 'Dernier jour', club: 'Votre situation' },
};
const nomDe = (x) => NOMS[x.type] ?? ALERTES[x.type]?.[0] ?? '';
const OBLIGE = Object.keys(NOMS).filter((k) => k !== 'echeance' && k !== 'club');
async function presenter(ctx, { type, evenements, raison, voyage: v }) {
  const { s } = ctx,
    exige = evenements.find((x) => OBLIGE.includes(x.type)),
    /* le dernier jour, répondre passe avant repartir */
    dernier = !exige && evenements.find((x) => x.type === 'echeance'),
    fini = ['arrivee', 'impossible', 'arreter'].includes(type),
    jour = date(s.date);
  if (type === 'pause') return ctx.avis(`Avance en pause le ${jour}`);
  if (type === 'arreter')
    return ctx.avis(`Avance arrêtée le ${jour}, ${pluriel(v.jours, 'jour passé', 'jours passés')}`);
  if (type === 'arrivee' && !v.jours && !evenements.length)
    return ctx.avis('Vous y êtes déjà : aucun jour n’est passé');
  /* ce qui est présenté ici ne se rouvre pas en carte ou en fenêtre juste après */
  const ids = evenements.map((x) => x.id).filter((id) => String(id).startsWith('msg'));
  if (ids.length) await ctx.agir('evenementVu', { ids });
  const r = await ctx.fenetre({
    titre: {
      arrivee: `Vous êtes arrivé au ${jour}`,
      impossible: 'Cette destination n’est plus possible',
      obligatoire: `Le calendrier vous attend le ${jour}`,
      alerte: `Arrêt le ${jour}`,
    }[type],
    cls: 'avance-arret',
    corps: h`${raison && h`<p>${raison}</p>`}${
      evenements.length > 0 &&
      h`<ul class="simple">${evenements.map(
        (x) =>
          h`<li><span><b>${x.texte}</b></span>${puce(nomDe(x), OBLIGE.includes(x.type) || x.type === 'echeance' ? 'moyen' : '')}${lienCarte('Ouvrir', lien(x.lien))}</li>`,
      )}</ul>`
    }${compteurs({ ...v, jour: s.date })}${!fini && h`<p class="doux">Destination gardée : ${jusque(v)}. Vous pourrez reprendre depuis le bandeau en haut de la page.</p>`}`,
    boutons: [
      { id: 'rester', nom: 'Rester ici' },
      ...(exige
        ? [
            {
              id: 'traiter',
              nom: { match: 'Voir le match', saison: 'Ouvrir le bilan' }[exige.type] ?? 'Répondre maintenant',
              genre: 'fort',
            },
          ]
        : dernier
          ? [{ id: 'dernier', nom: 'Répondre maintenant', genre: 'fort' }]
          : fini
            ? []
            : [{ id: 'reprendre', nom: `Reprendre ${jusque(v)}`, genre: 'fort' }]),
    ],
  });
  if (r === 'traiter') return ctx.continuer();
  if (r === 'dernier') return ctx.aller(dernier.lien);
  if (r === 'reprendre') return reprendre(ctx);
}
/** Bandeau d'une avance en pause, y compris après un rechargement : elle se propose, elle ne repart jamais seule. */
export function rubanAvance(s) {
  const v = s.voyage;
  if (!v || v.etat === 'cours') return '';
  return h`<div class="ruban avance" role="status">${v.impossible ? h`<b>Destination impossible</b><p>${v.impossible}</p>` : h`<b>Avance en pause</b><p>${majuscule(jusque(v))}, ${pluriel(v.jours, 'jour déjà passé', 'jours déjà passés')}.</p>`}<div class="rang">${!v.impossible && bouton(h`Reprendre<span class="bureau"> ${jusque(v)}</span>`, { action: 'reprendreAvance', icone: 'faPlay', genre: 'petit' })}${bouton('Abandonner', { action: 'abandonnerAvance', genre: 'petit doux' })}</div></div>`;
}
