/** Mandats confiés au directeur sportif : la fenêtre qui fixe les limites, et leur suivi. */
import { SCENARIOS } from '../../carriere/projet.js';
import { h } from '../noyau/html.js';
import { lien } from '../noyau/routeur.js';
import { icone } from '../noyau/icones.js';
import { date, euros, salaire } from '../noyau/format.js';
import { bouton, ligneJoueur, puce, vide, fiche } from '../composants/elements.js';
import { STATUTS } from '../../carriere/joueurs.js';

const TONS = { encours: 'accent', arbitrage: 'moyen', reussi: 'bon', echoue: 'mauvais', annule: '', expire: '' };
const somme = (nom, etiquette, valeur, pas, aide) =>
  h`<label class="champ"><span>${etiquette}</span><span class="champ-ic apres"><input type="number" name="${nom}" min="0" step="${pas}" value="${valeur}" inputmode="numeric" /><i>€</i></span>${aide && h`<small>${aide}</small>`}</label>`;
const arrondir = (v, p) => Math.round(v / p) * p;

/** Ouvre la fenêtre des limites pour un joueur. Rien ne part sans validation. */
export async function confier(ctx, j) {
  const { s } = ctx,
    x = s.estimationMandat(j.id),
    libre = !j.clubId,
    pas = x.prix[0] > 5e6 ? 5e5 : 5e4,
    depart = {
      montant: libre ? 0 : arrondir(x.prix[1], pas),
      maximum: libre ? 0 : arrondir(x.prix[1] * 1.12, pas),
      salaire: arrondir(x.salaire * 1.12, 1e4),
    };
  const lire = (d) => {
    const v = (n) => Number(d.querySelector(`[name=${n}]`)?.value ?? 0),
      c = (n) => Boolean(d.querySelector(`[name=${n}]`)?.checked);
    return {
      limites: {
        montant: Math.round(v('montant')),
        maximum: Math.round(v('maximum')),
        salaire: Math.round(v('salaire')),
      },
      ...{ ans: v('ans'), statutMax: d.querySelector('[name=statutMax]').value || null },
      ...{ pret: c('pret'), sansRevente: c('sansRevente'), seul: c('seul') },
    };
  };
  const total = (y) =>
    h`<b>${euros(y.limites.montant + y.limites.salaire * y.ans)}</b> garantis au plus, dont ${euros(y.limites.salaire * y.ans)} de salaires sur ${y.ans} an${y.ans > 1 ? 's' : ''}${y.limites.maximum > y.limites.montant ? h`, et jusqu’à ${euros(y.limites.maximum - y.limites.montant)} de bonus` : ''}.`;
  const r = await ctx.fenetre({
    titre: `Confier ${j.court} au directeur sportif`,
    corps: h`<p>Il mène la discussion, sans jamais dépasser vos limites. ${libre ? 'Le joueur est libre : aucune indemnité.' : h`Prix probable : ${euros(x.prix[0])} à ${euros(x.prix[1])}.`}</p><div class="champs">${libre ? '' : h`${somme('montant', 'Montant garanti maximal', depart.montant, pas)}${somme('maximum', 'Maximum avec bonus', depart.maximum, pas, 'Le même montant : aucun bonus')}`}${somme('salaire', 'Salaire annuel maximal', depart.salaire, 1e4, h`Soit <span data-semaine></span> par semaine`)}<label class="champ"><span>Durée du contrat</span><select name="ans">${[1, 2, 3, 4, 5].map((n) => h`<option value="${n}"${n === 3 ? h` selected` : ''}>${n} an${n > 1 ? 's' : ''}</option>`)}</select></label><label class="champ"><span>Rôle maximal promis</span><select name="statutMax">${STATUTS.map((y) => h`<option value="${y.cle}"${y.cle === x.statut ? h` selected` : ''}>${y.nom}</option>`)}</select></label></div>${libre ? '' : h`<label class="case"><input type="checkbox" name="pret" /><span>Si l’achat échoue, demander un prêt avec option</span></label><label class="case"><input type="checkbox" name="sansRevente" /><span>Refuser tout pourcentage à la revente</span></label>`}<label class="case"><input type="checkbox" name="seul" /><span>Conclure sans me redemander</span></label><p class="alerte info">${icone('faCoins')}<span data-total></span></p>`,
    boutons: [
      { id: 'non', nom: 'Annuler' },
      { id: 'oui', nom: 'Confier le dossier', genre: 'fort' },
    ],
    monter(d) {
      const maj = () => {
        const y = lire(d);
        d.querySelector('[data-total]').innerHTML = total(y);
        d.querySelector('[data-semaine]').textContent = euros(y.limites.salaire / 52);
      };
      d.addEventListener('input', maj);
      maj();
    },
    surAction: async (id, d) => {
      if (id === 'oui') await ctx.agir('mandat', { joueurId: j.id, ...lire(d) });
    },
  });
  if (r !== 'oui') return;
  ctx.avis(`Le directeur sportif s’occupe de ${j.court}`);
  ctx.redessiner();
}

const ETATS_PLAN = { attente: 'En attente', accepte: 'Accepté', rejete: 'Rejeté', reporte: 'Reporté' };
/** Le plan à trois saisons : le manager choisit le scénario ; aucun achat ni vente n'en découle. */
export const carteProjet = (s) => {
  const p = s.projet;
  if (!p) return '';
  const noms = (l) =>
    l
      .map((id) => s.joueur(id)?.nom)
      .filter(Boolean)
      .join(', ') || '–';
  return h`<div class="carte"><div class="carte-corps"><h3>Plan ${p.saison} ${puce(ETATS_PLAN[p.etat], p.etat === 'accepte' ? 'accent' : '')}</h3>${fiche(
    [
      ['Cadres de 32 ans ou plus', noms(p.constats.agees)],
      ['Contrats à échéance', noms(p.constats.fins)],
      ['Postes sans doublure', p.constats.doublures.join(', ') || '–'],
      ['Joueurs de 21 ans ou moins', String(p.constats.jeunes)],
    ],
  )}<div class="rang">${Object.entries(SCENARIOS).map(([k, x]) => bouton(`${x.nom} · ${euros(p.couts[k])} · risque ${x.risque}`, { action: 'scenario', id: k, genre: p.choix === k ? 'petit fort' : 'petit' }))}</div></div></div>`;
};
export const listeMandats = (s) =>
  s.mandats.length
    ? h`<p class="doux">Deux mandats au même poste forment une cible et son repli : le second attend l’échec du premier.</p><ul class="mandats">${s.mandats.map(
        (x) => {
          const j = s.joueur(x.joueurId),
            o = x.offre && s.offres.find((y) => y.id === x.offre);
          return h`<li class="carte"><header>${ligneJoueur(s, j, { sous: `${j.poste} · ${s.club(j.clubId)?.nom ?? 'Sans club'}`, taille: 42 })}${puce(x.nomEtat, TONS[x.etat])}</header><p>${x.montant ? h`Jusqu’à <b>${euros(x.montant)}</b>${x.maximum > x.montant ? ` (${euros(x.maximum)} avec bonus)` : ''}, ` : ''}${salaire(x.salaire)} au plus, ${x.ans} an${x.ans > 1 ? 's' : ''}. Engagement total : <b>${euros(x.garanti)}</b>.</p><ol class="journal">${[
            ...x.journal,
          ]
            .reverse()
            .slice(0, 5)
            .map(
              (y) => h`<li><time>${date(y.date, 'courte')}</time>${y.texte}</li>`,
            )}</ol>${x.actif ? h`<footer><small>Terme : ${date(x.echeance)}</small>${o ? bouton('Voir l’offre', { href: lien(`offre/${o.id}`), genre: 'petit' }) : ''}${bouton('Reprendre le dossier', { action: 'annulerMandat', id: x.id, genre: 'petit' })}</footer>` : ''}</li>`;
        },
      )}</ul>`
    : vide(
        'faBriefcase',
        'Aucun dossier confié.',
        null,
        'Depuis le menu ou la fiche d’un joueur, choisissez « Confier au directeur sportif ».',
      );
