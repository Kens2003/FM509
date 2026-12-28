/** Clubs qui cherchent un entraîneur : montré à un manager sans club comme à un manager en poste. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, euros, ordinal } from '../noyau/format.js';
import { bouton, fiche, jauge, nomClub, puce, vide } from './elements.js';

const REPONSES = {
  oui: ['Le club veut vous rencontrer', 'bon'],
  non: ['Candidature refusée', 'mauvais'],
  pourvu: ['Poste pourvu', ''],
};
const NOMS = { C: 'Diplôme C', B: 'Diplôme B', A: 'Diplôme A', PRO: 'Diplôme Pro' };
const TONS = { Bonnes: 'bon', Moyennes: 'moyen', Faibles: 'mauvais' };
/** Un banc fermé par le diplôme ne montre pas de chances : elles ne voudraient rien dire. */
const chances = (o) =>
  o.acces.refus
    ? puce(`${NOMS[o.acces.requis]} requis`, 'moyen', 'faLock')
    : puce(`Chances : ${o.chances.toLowerCase()}`, TONS[o.chances]);
const versFormations = () =>
  bouton('Voir les formations', { href: lien('professionnel?onglet=formations'), genre: 'petit', icone: 'faMedal' });
const etat = (s, o) =>
  o.candidature
    ? puce(...(REPONSES[o.candidature.reponse] ?? ['Candidature envoyée', 'accent']))
    : o.acces.refus
      ? versFormations()
      : bouton('Postuler', {
          ...{ action: 'postuler', id: o.clubId, genre: 'petit', icone: 'faPaperPlane' },
          raison: s.refus('postuler', { clubId: o.clubId }),
        });
/** Raisons d'une chance, avec un signe lisible sans la couleur. */
export const raisons = (l) =>
  l?.length > 0 &&
  h`<ul class="pour-contre">${l.map((r) => h`<li class="${r.bon ? 'pour' : 'contre-un'}">${icone(r.bon ? 'faPlus' : 'faMinus')}<span>${r.texte}</span></li>`)}</ul>`;
const fourchette = (o) => `${euros(o.salaire[0])} à ${euros(o.salaire[1])} brut par an`;
export const rang = (o) =>
  o.rang
    ? `${ordinal(o.rang, 'er')} sur ${o.sur}, ${ordinal(o.attendu, 'er')} attendu`
    : `${ordinal(o.attendu, 'er')} attendu sur ${o.sur}`;
const AUCUN = () =>
  vide('faBriefcase', 'Aucun club ne cherche d’entraîneur aujourd’hui.', null, 'La liste change au fil des semaines.');

/** Liste courte : quartier général et profil du manager. */
export const postesOuverts = (s, max = 12) =>
  s.opportunites.length
    ? h`<ul class="postes-ouverts">${s.opportunites.slice(0, max).map((o) => {
        const c = s.club(o.clubId);
        return h`<li>${nomClub(c, { taille: 36 })}<p>${s.competition(c.comp)?.nom ?? ''}<small>Départ : ${o.motif}. Choix attendu vers le ${date(o.jusque, 'courte')}</small></p>${chances(o)}${etat(s, o)}</li>`;
      })}</ul>`
    : AUCUN();
/** Liste complète, avec ce qu'il faut pour juger chaque poste. */
export const postesDetailles = (s, max) =>
  s.opportunites.length
    ? h`<ul class="postes-detail">${s.opportunites.slice(0, max).map((o) => {
        const c = s.club(o.clubId);
        return h`<li class="fiche-poste"><header>${nomClub(c, { taille: 40 })}<small>${s.competition(c.comp)?.nom ?? ''}</small>${chances(o)}</header>${fiche(
          [
            ['Catégorie', o.acces.categorie],
            ['Classement', rang(o)],
            ['Départ', o.motif],
            ['Direction', o.direction],
            ['Banc', o.stabilite],
            ['Budget de transfert', euros(o.budget)],
            ['Salaire', fourchette(o)],
            ['Choix attendu', date(o.jusque)],
          ],
        )}${o.acces.refus ? h`<p class="doux">${o.acces.refus}</p>` : raisons(o.raisons)}<footer>${etat(s, o)}</footer></li>`;
      })}</ul>`
    : AUCUN();

/** Diplôme détenu, postes ouverts et étape suivante : le même encart sur Emplois et au quartier général. */
export function encartDiplome(p) {
  const { suivie, ouvert, acces, suivant, enCours } = p.diplomes;
  if (!suivie) return '';
  return h`<section class="carte encart-diplome ${ouvert ? '' : 'ferme'}" aria-label="Diplôme et postes accessibles"><div class="carte-corps"><span class="vide-ic">${icone(ouvert ? 'faMedal' : 'faLock')}</span><div><h2>${p.personne.diplome}</h2><p>${ouvert ? h`Postes accessibles : ${acces[0].toLowerCase() + acces.slice(1)}.` : 'Sans diplôme, aucun club ne peut vous engager comme entraîneur principal.'}</p>${
    enCours
      ? jauge(enCours.nom, enCours.part, { texte: `Obtention le ${date(enCours.fin)}`, ton: 'accent', cls: 'mot' })
      : ''
  }${suivant ? h`<p class="doux">Étape suivante : ${suivant.nom}, ${suivant.mois} mois. Il ouvre : ${suivant.acces[0].toLowerCase() + suivant.acces.slice(1)}.</p>` : ''}</div>${
    suivant && !enCours
      ? bouton('Commencer une formation', {
          ...{ href: lien('professionnel?onglet=formations'), genre: ouvert ? '' : 'fort', icone: 'faSeedling' },
        })
      : ''
  }</div></section>`;
}
/** Action commune aux écrans qui montrent ces listes : ce que l'on risque est dit avant l'envoi. */
export const postuler = (ctx) => async (b) => {
  const { s } = ctx,
    clubId = b.dataset.id,
    o = s.opportunites.find((x) => x.clubId === clubId),
    c = s.club(clubId);
  if (!o) return;
  const r = await ctx.fenetre({
    titre: `Candidater à ${c.nom}`,
    corps: h`${fiche([
      ['Vos chances', o.chances],
      ['Salaire', fourchette(o)],
      ['Réponse', 'Sous trois jours'],
    ])}${raisons(o.raisons)}${
      o.baisse
        ? h`<label class="case"><input type="checkbox" name="baisse" /><span><b>Accepter de gagner moins qu’avant</b><small>Le club cessera de craindre votre dernier salaire.</small></span></label>`
        : ''
    }<label class="case"><input type="checkbox" name="publique" /><span><b>L’annoncer à la presse</b><small>Votre candidature pèse un peu plus. Un refus se verra${s.monClub ? ', et votre direction comme vos supporters le prendront mal' : ''}.</small></span></label>${
      s.monClub
        ? h`<p class="doux">Sans annonce, votre club peut quand même l’apprendre : environ une fois sur cinq.</p>`
        : ''
    }`,
    boutons: [
      { id: 'non', nom: 'Annuler' },
      { id: 'oui', nom: 'Envoyer la candidature', genre: 'fort' },
    ],
    surAction: async (id, d) => {
      if (id !== 'oui') return;
      const coche = (n) => Boolean(d.querySelector(`[name=${n}]`)?.checked);
      await ctx.agir('postuler', { clubId, baisse: coche('baisse'), publique: coche('publique') });
    },
  });
  if (r !== 'oui') return;
  ctx.avis('Candidature envoyée');
  ctx.redessiner();
};
export const lienDossier = (d) => lien(`emplois/${d.id}`);
