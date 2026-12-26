/** Les cinq défis : choisir une situation, créer son manager, puis jouer une partie indépendante. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { pluriel } from '../noyau/format.js';
import * as sauvegardes from '../noyau/sauvegardes.js';
import { ouvrirCarriere } from '../noyau/session.js';
import { BASE } from '../sources/base.js';
import { ecusson, NATIONS } from '../composants/dessins.js';
import { bouton } from '../composants/elements.js';
import { DEFIS } from '../../carriere/defis.js';
import { cadre } from './entree.js';

const manager = { nom: '', nationalite: 'FRA', age: '35', profil: 'confirme' };
let essai = false,
  creation = false;

const club = (d) => BASE.clubs.find((c) => c.id === d.clubId) ?? { nom: d.club };
export function defis(ctx) {
  const d = DEFIS.find((x) => x.id === ctx.id);
  return d ? choisi(ctx, d) : liste();
}
const liste = () => ({
  titre: 'Défis',
  plein: true,
  corps: cadre(
    'Défis',
    h`<div class="defis">${DEFIS.map((d) => h`<a class="choix-carte defi" href="#/defis/${d.id}">${ecusson(club(d), 58)}<h2>${d.nom}</h2><p><b>${club(d).nom}</b> · ${pluriel(d.saisons, 'saison')}</p><p>${d.situation}</p><p class="defi-but">${icone('faBullseye')}<span>${d.objectif}</span></p></a>`)}</div>`,
    { sous: 'Chaque défi ouvre une nouvelle partie. Vos carrières ne changent pas.' },
  ),
});
function choisi(ctx, d) {
  const err = essai ? sauvegardes.erreursManager(manager) : {},
    faute = (k) => err[k] && h`<span class="erreur" role="alert">${icone('faTriangleExclamation')}${err[k]}</span>`,
    invalide = (k) => (err[k] ? brut(' aria-invalid="true"') : '');
  return {
    titre: d.nom,
    plein: true,
    corps: cadre(
      d.nom,
      h`<div class="deux-colonnes"><section class="carte"><div class="carte-corps formulaire"><label class="champ"><span>Nom du manager</span><input type="text" name="nom" data-a-change="saisir" value="${manager.nom}" maxlength="40" autocomplete="off"${invalide('nom')} />${faute('nom')}</label><div class="champs"><label class="champ"><span>Nationalité</span><select name="nationalite" data-a-change="saisir">${Object.entries(
        NATIONS,
      )
        .sort((x, y) => x[1][0].localeCompare(y[1][0]))
        .map(
          ([k, [n]]) => h`<option value="${k}"${k === manager.nationalite ? brut(' selected') : ''}>${n}</option>`,
        )}</select></label><label class="champ"><span>Âge (18 ans minimum)</span><input type="number" name="age" inputmode="numeric" min="18" max="80" data-a-change="saisir" value="${manager.age}"${invalide('age')} />${faute('age')}</label></div>${bouton('Relever le défi', { action: 'relever', genre: 'fort', icone: 'faPlay' })}</div></section><aside class="carte"><div class="carte-corps defi">${ecusson(club(d), 84)}<h2>${club(d).nom}</h2><p>${d.situation}</p><p class="defi-but">${icone('faBullseye')}<span>${d.objectif}</span></p><p class="doux">Durée : ${pluriel(d.saisons, 'saison')}. Le défi est jugé à la fin, d’après les résultats. Vous pourrez ensuite continuer librement.</p></div></aside></div>`,
      { retour: '#/defis' },
    ),
    actions: {
      saisir: (c) => void (manager[c.name] = c.value),
      relever: async () => {
        /* un double clic ne crée qu'une partie */
        if (creation) return;
        essai = true;
        if (Object.keys(sauvegardes.erreursManager(manager)).length) {
          ctx.redessiner();
          document.querySelector('[aria-invalid=true]')?.focus();
          return;
        }
        creation = true;
        let clore = null;
        ctx.fenetre({
          monter: (_, fermer) => (clore = fermer),
          titre: d.nom,
          cls: 'patienter',
          boutons: [],
          corps: h`<div class="attente"><i class="rotor"></i><p>Préparation de la situation de départ…</p></div>`,
        });
        try {
          const s = sauvegardes.creer({
            ...{ manager, clubId: d.clubId, clubNom: club(d).nom, defi: d.id },
          });
          sauvegardes.renommer(s.id, d.nom);
          await ouvrirCarriere(s.id);
          essai = false;
          ctx.remplacer('#/carriere/quartier');
        } finally {
          creation = false;
          clore?.();
        }
      },
    },
  };
}
