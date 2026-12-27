/** Contrats et salaires : une ligne par contrat, les échéances d'abord. Ouvert depuis l'effectif et les finances. */
import { h } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { lien } from '../noyau/routeur.js';
import { date, euros, pluriel, salaire } from '../noyau/format.js';
import { bouton, choix, filtres, ligneJoueur, puce, tableau } from '../composants/elements.js';
import { STATUTS } from '../../carriere/joueurs.js';
import { RAPPELS } from '../../carriere/contrats.js';

const PERIODES = { an: ['par an', 1], mois: ['par mois', 12], semaine: ['par semaine', 52] };
const mois = (s, j) =>
  (+j.contrat.fin.slice(0, 4) - +s.date.slice(0, 4)) * 12 + (+j.contrat.fin.slice(5, 7) - +s.date.slice(5, 7));
const ton = (n) => (n <= 6 ? 'mauvais' : n <= 12 ? 'moyen' : '');

export function contrats(ctx) {
  const { s, q } = ctx,
    [suffixe, div] = PERIODES[q.par] ?? PERIODES.an,
    somme = (v) => euros(v / div),
    tous = [...s.effectif(), ...s.joueurs.filter((j) => j.ecarte && j.clubId === s.clubId)].filter((j) => j.contrat),
    nos = tous.filter((j) => !j.enPret),
    empruntes = tous.filter((j) => j.enPret),
    prets = s.joueurs.filter((j) => j.enPret && j.proprietaireId === s.clubId && j.clubId !== s.clubId),
    futurs = s.arriveesPrevues ?? [],
    limite = Number(q.fin) || 0,
    l = nos.filter((j) => !limite || mois(s, j) <= limite),
    masse = s.finances?.salaires;
  const C = [
    {
      id: 'joueur',
      nom: 'Joueur',
      cls: 'fige',
      val: (j) => j.court,
      rendu: (j) => ligneJoueur(s, j, { sous: j.poste }),
    },
    { id: 'age', nom: 'Âge', num: true, val: (j) => j.age, rendu: (j) => j.age },
    {
      id: 'role',
      nom: 'Rôle promis',
      val: (j) => STATUTS.findIndex((x) => x.cle === j.contrat.statutId),
      rendu: (j) => j.contrat.statut ?? '–',
    },
    {
      id: 'sal',
      nom: `Salaire ${suffixe}`,
      num: true,
      val: (j) => j.contrat.salaire,
      rendu: (j) => somme(j.contrat.salaire),
    },
    {
      id: 'prime',
      nom: 'Prime de match',
      num: true,
      val: (j) => j.contrat.prime ?? 0,
      rendu: (j) => (j.contrat.prime ? euros(j.contrat.prime) : '–'),
    },
    {
      id: 'fin',
      nom: 'Fin',
      val: (j) => j.contrat.fin,
      rendu: (j) =>
        h`<span class="nowrap">${date(j.contrat.fin.slice(0, 7))}</span> ${mois(s, j) <= RAPPELS[0] ? puce(`${mois(s, j)} mois`, ton(mois(s, j))) : ''}${j.sansSuite ? puce('Ira au bout', '', 'faClock') : ''}`,
    },
    {
      id: 'actions',
      nom: '',
      rendu: (j) =>
        h`<span class="rang serre">${bouton('Prolonger', { href: lien('contrat/' + j.id), genre: 'petit', raison: s.refus('contrat', { joueurId: j.id }) })}${s.monde ? h`${bouton('Déléguer', { action: 'deleguerContrat', id: j.id, genre: 'petit', raison: s.refus('contrat', { joueurId: j.id }) })}${bouton(j.surListe ? 'Ne plus vendre' : 'Vendre', { action: 'vendre', id: j.id, genre: 'petit', raison: s.refus('liste', { joueurId: j.id }) })}${bouton(j.sansSuite ? 'Revenir sur ce choix' : 'Laisser expirer', { action: 'laisserContrat', id: j.id, genre: 'petit', raison: s.refus('laisserContrat', { joueurId: j.id }) })}` : ''}</span>`,
    },
  ];
  const autre = (titre, liste, dire) =>
    liste.length > 0 &&
    h`<h2 class="titre-groupe">${titre}</h2><ul class="simple contrats-autres">${liste.map((x) => h`<li>${dire(x)}</li>`)}</ul>`;
  return h`${masse && h`<ul class="synthese"><li><b>${somme(masse.utilise)}</b> de salaires ${suffixe}</li><li><b>${somme(masse.marge)}</b> de marge</li>${masse.engage ? h`<li><b>${somme(masse.engage)}</b> déjà signés</li>` : ''}<li><b>${nos.filter((j) => mois(s, j) <= 12).length}</b> fins de contrat dans l’année</li><li><a href="${lien('finances')}">${icone('faCoins')} Voir les finances</a></li></ul>`}
    ${filtres(
      choix(
        'par',
        [
          ['', 'Par an'],
          ['mois', 'Par mois'],
          ['semaine', 'Par semaine'],
        ],
        q.par,
        'Montants',
      ),
      choix('fin', [['', 'Toutes'], ...RAPPELS.map((n) => [n, `Dans ${n} mois au plus`])], q.fin, 'Fin de contrat'),
    )}
    ${tableau(ctx, C, l, { defaut: 'fin:asc', legende: 'Contrats et salaires', attrsLigne: (j) => ({ 'data-joueur': j.id }), videTexte: 'Aucun contrat ne se termine dans ce délai.' })}
    ${autre('Joueurs que nous prêtons', prets, (j) => h`${ligneJoueur(s, j, { sous: `Prêté à ${s.club(j.clubId)?.nom ?? 'un club'} jusqu’au ${date(j.pret.fin)}` })}<b>${somme((j.contrat.salaire * j.pret.part) / 100)}</b><small>${j.pret.part} % à notre charge</small>`)}
    ${autre('Joueurs empruntés', empruntes, (j) => h`${ligneJoueur(s, j, { sous: `Appartient à ${s.club(j.proprietaireId)?.nom ?? 'un club'}, jusqu’au ${date(j.pret?.fin)}` })}<b>${somme((j.contrat.salaire * (100 - (j.pret?.part ?? 50))) / 100)}</b><small>${100 - (j.pret?.part ?? 50)} % à notre charge</small>`)}
    ${autre('Arrivées déjà signées', futurs, (x) => h`${ligneJoueur(s, s.joueur(x.joueurId), { sous: `Arrive le ${date(x.date)}` })}<b>${somme(x.salaire)}</b>`)}`;
}
/** Confie la prolongation au directeur sportif, avec un salaire à ne pas dépasser. */
export async function deleguerProlongation(ctx, j) {
  const actuel = j.contrat.salaire;
  let rep = null;
  const r = await ctx.fenetre({
    titre: `Prolonger ${j.court}`,
    corps: h`<p>Le directeur sportif discute à votre place et s’arrête à votre limite. Salaire actuel : ${salaire(actuel)}.</p><div class="champs"><label class="champ"><span>Salaire annuel maximal</span><span class="champ-ic apres"><input type="number" name="maximum" min="10000" step="10000" value="${Math.round((actuel * 1.25) / 1e4) * 1e4}" inputmode="numeric" /><i>€</i></span></label><label class="champ"><span>Durée</span><select name="duree">${[1, 2, 3, 4, 5].map((n) => h`<option value="${n}"${n === 3 ? h` selected` : ''}>${pluriel(n, 'an')}</option>`)}</select></label></div>`,
    boutons: [
      { id: 'non', nom: 'Annuler' },
      { id: 'oui', nom: 'Lui confier', genre: 'fort' },
    ],
    surAction: async (id, d) => {
      if (id !== 'oui') return;
      const v = Math.round(Number(d.querySelector('[name=maximum]').value));
      if (!Number.isFinite(v) || v < 10000) throw new Error('Indiquez un salaire annuel valable.');
      rep = await ctx.agir('deleguerContrat', {
        joueurId: j.id,
        maximum: v,
        duree: +d.querySelector('[name=duree]').value,
      });
    },
  });
  if (r !== 'oui') return;
  await ctx.fenetre({
    titre: rep.accord ? `${j.court} prolonge` : 'Pas d’accord',
    corps: h`<p>${rep.accord ? h`Il signe pour ${salaire(rep.salaire)}.` : h`${rep.motif}${rep.demande ? h` Sa demande : ${salaire(rep.demande)}.` : ''}`}</p>`,
  });
  ctx.redessiner();
}
