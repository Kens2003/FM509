/** Création, reprise et gestion des carrières. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import * as sauvegardes from '../noyau/sauvegardes.js';
import { ecrituresFinies } from '../noyau/stockage.js';
import { ouvrirCarriere, fermerCarriere, carriereOuverte } from '../noyau/session.js';
import { BASE } from '../sources/base.js';
import { avatar, drapeau, ecusson, maillot, NATIONS, nomPays } from '../composants/dessins.js';
import { bouton, vide, fiche, puce, choix, recherche } from '../composants/elements.js';
import { cle, date, instant, duree, pluriel } from '../noyau/format.js';
import { cadre } from './entree.js';

export const PROFILS = {
  debutant: ['Débutant', 'Premier poste. Réputation locale, tout reste à prouver.', 'faSeedling', 'Locale'],
  joueur: ['Ancien joueur', 'Carrière de joueur reconnue. Le vestiaire vous connaît déjà.', 'faShirt', 'Régionale'],
  confirme: [
    'Entraîneur confirmé',
    'Plusieurs saisons sur un banc. Les dirigeants vous suivent.',
    'faMedal',
    'Nationale',
  ],
};
const ETAPES = [
  ['pays', 'Pays'],
  ['club', 'Club'],
  ['manager', 'Manager'],
  ['resume', 'Confirmation'],
];
const COUPES = [
  ['courte', 'Courte'],
  ['longue', 'Longue'],
  ['chignon', 'Chignon'],
  ['casquette', 'Casquette'],
  ['aucune', 'Rasée'],
];
const TENUES = [
  ['costume', 'Costume'],
  ['survetement', 'Survêtement'],
  ['col', 'Col roulé'],
  ['chemise', 'Chemise'],
];
const neuf = () => ({
  etape: 'pays',
  pays: null,
  clubId: null,
  sansClub: false,
  essai: false,
  manager: {
    nom: '',
    nationalite: 'FRA',
    age: '',
    profil: 'debutant',
    avatar: { coupe: 'courte', tenue: 'costume', couleur: '#ff4000' },
  },
});
const brouillons = { reel: neuf(), apercu: neuf() };

export function nouvelle(ctx) {
  const demo = Boolean(ctx.s),
    base = demo ? ctx.s : BASE,
    b = brouillons[demo ? 'apercu' : 'reel'],
    i = ETAPES.findIndex(([e]) => e === b.etape),
    club = base.clubs.find((c) => c.id === b.clubId) || null,
    err = b.essai ? sauvegardes.erreursManager(b.manager) : {};
  const aller = (e) => {
    b.etape = e;
    b.essai = false;
    ctx.redessiner();
    scrollTo(0, 0);
    document.querySelector('.etape h2')?.focus({ preventScroll: true });
  };
  const eligibles = (p) => base.clubs.filter((c) => c.eligible !== false && (!p || c.pays === p));
  const apercuManager = () => {
    const m = b.manager;
    return h`<aside class="carte carte-manager" aria-label="Aperçu du manager">${avatar(m, 132)}<h3>${m.nom.trim() || 'Votre nom'}</h3><p>${drapeau(m.nationalite)} ${nomPays(m.nationalite)}${m.age && h` · ${m.age} ans`}</p>${fiche(
      [
        ['Profil', PROFILS[m.profil][0]],
        ['Réputation', PROFILS[m.profil][3]],
        ['Club', club ? h`<span class="nom-club">${ecusson(club, 22)}${club.nom}</span>` : 'Sans club'],
        ['Début', date(sauvegardes.DEBUT.date)],
      ],
    )}</aside>`;
  };
  const corps = {
    pays: () =>
      base.pays.length
        ? h`<div class="grille-pays">${base.pays.slice(0, 5).map((p) => {
            const l = base.competitions.filter((c) => c.pays === p.id && c.type === 'championnat');
            return h`<button type="button" class="choix-carte" data-a="pays" data-id="${p.id}" aria-pressed="${b.pays === p.id}">${drapeau(p.id, 54)}<b>${p.nom}</b><small>${l.map((c) => c.nom).join(' · ')}</small><small>${pluriel(eligibles(p.id).length, 'club ouvert', 'clubs ouverts')}</small></button>`;
          })}</div><p class="ou">${bouton('Commencer sans club', { action: 'sansClub', icone: 'faPersonWalking', genre: 'discret' })}</p>`
        : vide(
            'faEarthEurope',
            'Aucun championnat n’est encore installé.',
            bouton('Commencer sans club', { action: 'sansClub', genre: 'fort', icone: 'faArrowRight' }),
            'Vous pouvez déjà créer votre manager. Il commencera la saison 2026-2027 sans club.',
          ),
    club: () => {
      const divisions = base.competitions.filter((c) => c.pays === b.pays && c.type === 'championnat'),
        division = divisions.some((c) => c.id === ctx.q.division) ? ctx.q.division : '',
        cherche = cle(ctx.q.nom ?? ''),
        l = eligibles(b.pays).filter((x) => cle(`${x.nom} ${x.ville ?? ''}`).includes(cherche)),
        groupes = divisions
          .filter((c) => !division || c.id === division)
          .map((c) => ({ c, clubs: l.filter((x) => c.clubs.includes(x.id)) }))
          .filter((g) => g.clubs.length),
        nb = groupes.reduce((n, g) => n + g.clubs.length, 0),
        cache = club && !groupes.some((g) => g.clubs.includes(club));
      return h`<div class="barre-choix">${recherche('nom', ctx.q.nom, 'Rechercher un club')}${
        divisions.length > 1 &&
        choix('division', [['', 'Toutes'], ...divisions.map((c) => [c.id, c.nom])], division, 'Division')
      }<p>${pluriel(nb, 'club ouvert', 'clubs ouverts')} en ${nomPays(b.pays)}</p>${bouton('Club au hasard', { action: 'hasard', icone: 'faDice' })}</div>${cache && h`<p class="choix-garde">${ecusson(club, 26)}<span><b>${club.nom}</b> reste sélectionné, même si vos filtres le masquent.</span></p>`}${
        groupes.length
          ? groupes.map(
              ({ c, clubs }) =>
                h`<h3 class="titre-groupe">${c.nom}</h3><div class="grille-clubs">${clubs.map((x) => {
                  const choisi = b.clubId === x.id;
                  return h`<button type="button" class="choix-carte club" data-a="club" data-id="${x.id}" aria-pressed="${String(choisi)}">${ecusson(x, 48)}<span><b>${x.nom}</b><small>${choisi ? h`<strong class="club-choisi">${icone('faCheck')} Club sélectionné</strong>` : [x.ville, x.stade?.nom].filter(Boolean).join(' · ')}</small></span>${maillot(x.tenue, null, { taille: 34 })}</button>`;
                })}</div>`,
            )
          : vide('faMagnifyingGlass', 'Aucun club ne correspond à cette recherche.')
      }`;
    },
    manager: () => {
      const m = b.manager;
      const erreur = (k) =>
        err[k] && h`<span class="erreur" id="err-${k}" role="alert">${icone('faTriangleExclamation')}${err[k]}</span>`;
      return h`<div class="deux-colonnes"><div class="carte"><div class="carte-corps formulaire">
        <label class="champ"><span>Nom du manager</span><input type="text" name="nom" data-a-change="saisir" value="${m.nom}" maxlength="40" autocomplete="off"${err.nom ? brut(' aria-invalid="true" aria-describedby="err-nom"') : ''} />${erreur('nom')}</label>
        <div class="champs"><label class="champ"><span>Nationalité</span><select name="nationalite" data-a-change="saisir">${Object.entries(
          NATIONS,
        )
          .sort((x, y) => x[1][0].localeCompare(y[1][0]))
          .map(
            ([k, [n]]) => h`<option value="${k}"${k === m.nationalite ? brut(' selected') : ''}>${n}</option>`,
          )}</select>${erreur('nationalite')}</label>
        <label class="champ"><span>Âge (18 ans minimum)</span><input type="number" name="age" inputmode="numeric" min="18" max="80" data-a-change="saisir" value="${m.age}"${err.age ? brut(' aria-invalid="true" aria-describedby="err-age"') : ''} />${erreur('age')}</label></div>
        <fieldset><legend>Parcours</legend><div class="profils">${Object.entries(PROFILS).map(
          ([k, [n, d, ic]]) =>
            h`<label class="profil"><input type="radio" name="profil" value="${k}" data-a-change="saisir"${m.profil === k ? brut(' checked') : ''} /><span>${icone(ic)}<b>${n}</b><small>${d}</small></span></label>`,
        )}</div></fieldset>
        <fieldset><legend>Apparence</legend><div class="champs"><label class="champ"><span>Coiffure</span><select name="coupe" data-a-change="saisir">${COUPES.map(([k, n]) => h`<option value="${k}"${k === m.avatar.coupe ? brut(' selected') : ''}>${n}</option>`)}</select></label><label class="champ"><span>Tenue</span><select name="tenue" data-a-change="saisir">${TENUES.map(([k, n]) => h`<option value="${k}"${k === m.avatar.tenue ? brut(' selected') : ''}>${n}</option>`)}</select></label></div></fieldset>
      </div></div>${apercuManager()}</div>`;
    },
    resume: () =>
      h`<div class="deux-colonnes"><section class="carte"><div class="carte-corps">${club ? h`<div class="resume-club">${ecusson(club, 84)}<div><h3>${club.nom}</h3><p class="doux">${[club.ville, nomPays(club.pays)].filter(Boolean).join(', ')}</p></div>${maillot(club.tenue, 10, { taille: 84 })}</div>` : vide('faPersonWalking', 'Vous commencez sans club.', null, 'Votre carrière débute au lancement de la saison 2026-2027.')}${fiche(
        [
          ['Saison', '2026-2027'],
          ['Premier jour', date(sauvegardes.DEBUT.date)],
          [
            'Championnat',
            club ? base.competitions.find((c) => c.type === 'championnat' && c.clubs.includes(club.id))?.nom : 'Aucun',
          ],
        ],
      )}</div></section>${apercuManager()}</div>`,
  }[b.etape]();
  const titres = {
    pays: 'Où voulez-vous entraîner ?',
    club: 'Choisissez votre club',
    manager: 'Créez votre manager',
    resume: 'Tout est prêt',
  };
  const suite = { club: b.clubId ? null : 'Choisissez un club.', pays: b.pays ? null : 'Choisissez un pays.' }[b.etape];
  const assistant = h`<ol class="etapes" aria-label="Étapes">${ETAPES.map(([e, n], k) => h`<li class="${k < i ? 'faite' : ''}"${k === i ? brut(' aria-current="step"') : ''}><i>${k < i ? icone('faCheck') : k + 1}</i><span>${n}</span></li>`)}</ol><section class="etape"><h2 tabindex="-1">${titres[b.etape]}</h2>${corps}</section><footer class="pied-etapes">${i > 0 ? bouton('Retour', { action: 'precedent', icone: 'faArrowLeft' }) : h`<span></span>`}${b.etape === 'resume' ? bouton('Commencer la carrière', { action: 'creer', genre: 'fort', icone: 'faPlay' }) : (b.etape !== 'pays' || base.pays.length > 0) && bouton(b.etape === 'club' && club ? `Continuer avec ${club.nom}` : 'Suivant', { action: 'suivant', genre: 'fort', icone: 'faArrowRight', raison: suite })}</footer>`;
  return {
    titre: 'Nouvelle carrière',
    plein: !demo,
    corps: demo ? assistant : cadre('Nouvelle carrière', assistant, { cls: 'assistant', sous: 'Saison 2026-2027' }),
    actions: {
      pays: (x) => {
        /* le club choisi reste valable tant qu'il appartient au pays affiché */
        if (club && club.pays !== x.dataset.id) b.clubId = null;
        Object.assign(b, { pays: x.dataset.id, sansClub: false });
        ctx.redessiner();
      },
      club: (x) => {
        b.clubId = x.dataset.id;
        ctx.redessiner();
      },
      hasard: () => {
        const l = eligibles(b.pays);
        if (ctx.q.nom || ctx.q.division) ctx.maj({ nom: '', division: '' });
        b.clubId = l[Math.floor(Math.random() * l.length)].id;
        ctx.redessiner();
        document
          .querySelector('.choix-carte[aria-pressed=true]')
          ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      },
      sansClub: () => {
        Object.assign(b, { sansClub: true, clubId: null });
        aller('manager');
      },
      precedent: () => aller(b.etape === 'manager' && b.sansClub ? 'pays' : ETAPES[i - 1][0]),
      suivant: () => {
        if (b.etape === 'manager') {
          b.essai = true;
          if (Object.keys(sauvegardes.erreursManager(b.manager)).length) {
            ctx.redessiner();
            document.querySelector('[aria-invalid=true]')?.focus();
            return;
          }
        }
        aller(ETAPES[i + 1][0]);
      },
      saisir: (c) => {
        const m = b.manager;
        if (c.name === 'coupe' || c.name === 'tenue') m.avatar[c.name] = c.value;
        else m[c.name] = c.value;
        const v = document.querySelector('.carte-manager');
        if (v) v.outerHTML = String(apercuManager());
      },
      creer: async () => {
        if (demo) {
          ctx.avis('Dans l’aperçu, aucune carrière n’est créée.');
          brouillons.apercu = neuf();
          return ctx.aller('quartier');
        }
        const s = sauvegardes.creer({ manager: b.manager, clubId: club?.id ?? null, clubNom: club?.nom ?? null });
        await ouvrirCarriere(s.id);
        brouillons.reel = neuf();
        ctx.remplacer('#/carriere/quartier');
      },
    },
  };
}

/* ---------- Sauvegardes ---------- */
const telecharger = (nom, texte) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const carteSauvegarde = ({ id, sauvegarde: x, erreur }, ouverte) =>
  x
    ? h`<article class="carte sauvegarde"><div class="sv-tete">${ecusson(BASE.clubs.find((c) => c.id === x.clubId) || null, 52)}<div><h2>${x.nom}</h2><p>${x.clubNom || 'Sans club'}</p></div>${ouverte === id && puce('Ouverte', 'accent')}</div>${fiche(
        [
          ['Manager', x.manager.nom],
          ['Saison', x.saison],
          ['Date du jeu', date(x.date)],
          ['Dernière sauvegarde', instant(x.sauveLe)],
          ['Temps de carrière', duree(x.tempsJeu)],
        ],
      )}<footer>${bouton('Reprendre', { action: 'reprendre', id, genre: 'fort', icone: 'faPlay' })}<span class="outils">${[
        ['renommer', 'faPen', 'Renommer'],
        ['copier', 'faCopy', 'Sauvegarder dans un autre emplacement'],
        ['exporter', 'faDownload', 'Exporter'],
        ['supprimer', 'faTrash', 'Supprimer'],
      ].map(
        ([a, ic, t]) =>
          h`<button type="button" class="btn-ic" data-a="${a}" data-id="${id}" aria-label="${t} : ${x.nom}" title="${t}">${icone(ic)}</button>`,
      )}</span></footer></article>`
    : h`<article class="carte sauvegarde abimee"><div class="sv-tete"><span class="vide-ic">${icone('faTriangleExclamation')}</span><div><h2>Sauvegarde incompatible</h2><p>${erreur}</p></div></div><p class="doux">Le fichier d’origine est conservé sans modification.</p><footer>${bouton('Exporter l’original', { action: 'exporter', id, icone: 'faDownload' })}<span class="outils"><button type="button" class="btn-ic" data-a="supprimer" data-id="${id}" aria-label="Supprimer cette sauvegarde" title="Supprimer">${icone('faTrash')}</button></span></footer></article>`;

export function listeSauvegardes() {
  const l = sauvegardes.lister(),
    ouverte = carriereOuverte()?.sauvegarde.id;
  return l.length
    ? h`<div class="grille-sauvegardes">${l.map((x) => carteSauvegarde(x, ouverte))}</div>`
    : vide(
        'faFolderOpen',
        'Aucune carrière enregistrée.',
        bouton('Nouvelle carrière', { href: '#/nouvelle', genre: 'fort', icone: 'faPlay' }),
      );
}
export const actionsSauvegardes = (ctx) => {
  const trouver = (id) => sauvegardes.lister().find((x) => x.id === id);
  return {
    reprendre: async (b) => {
      await ouvrirCarriere(b.dataset.id);
      ctx.aller('#/carriere/quartier');
    },
    renommer: async (b) => {
      const id = b.dataset.id,
        n = await ctx.demanderTexte({
          titre: 'Renommer la carrière',
          etiquette: 'Nom',
          valeur: trouver(id).sauvegarde.nom,
        });
      if (!n) return;
      const s = sauvegardes.renommer(id, n);
      if (carriereOuverte()?.sauvegarde.id === id) carriereOuverte().sauvegarde.nom = s.nom;
      ctx.avis('Carrière renommée');
      ctx.redessiner();
    },
    copier: async (b) => {
      const s = sauvegardes.dupliquer(b.dataset.id);
      ctx.avis(`« ${s.nom} » créée`);
      ctx.redessiner();
    },
    exporter: async (b) => {
      /* la copie exportée vient de la mémoire ; on laisse d'abord finir les écritures en cours */
      await ecrituresFinies();
      const x = trouver(b.dataset.id);
      telecharger(
        `fm509-${(x.sauvegarde?.nom || 'sauvegarde').replace(/[^\p{L}\d]+/gu, '-').toLowerCase()}.json`,
        sauvegardes.contenuBrut(b.dataset.id),
      );
    },
    supprimer: async (b) => {
      const id = b.dataset.id,
        x = trouver(id);
      if (
        !(await ctx.confirmer({
          titre: 'Supprimer la sauvegarde',
          texte: `« ${x.sauvegarde?.nom || 'Sauvegarde incompatible'} » sera effacée définitivement. Exportez-la d’abord si vous voulez la garder.`,
          oui: 'Supprimer',
          danger: true,
        }))
      )
        return;
      if (carriereOuverte()?.sauvegarde.id === id) fermerCarriere();
      sauvegardes.supprimer(id);
      ctx.avis('Sauvegarde supprimée');
      if (ctx.s && !carriereOuverte() && ctx.s.mode === 'carriere') return ctx.aller('#/continuer');
      ctx.redessiner();
    },
    importer: async () => {
      const fichier = await new Promise((ok) => {
        const i = document.createElement('input');
        i.type = 'file';
        i.accept = '.json,application/json';
        i.onchange = () => ok(i.files[0]);
        i.oncancel = () => ok(null);
        i.click();
      });
      if (!fichier) return;
      if (fichier.size > 2e7) throw new Error('Ce fichier est trop volumineux pour une sauvegarde de FM509.');
      const texte = await fichier.text(),
        x = sauvegardes.analyser(texte);
      const r = await ctx.fenetre({
        titre: 'Importer cette carrière ?',
        corps: h`${fiche([
          ['Nom', x.nom],
          ['Manager', x.manager.nom],
          ['Club', x.clubNom || 'Sans club'],
          ['Saison', x.saison],
          ['Date du jeu', date(x.date)],
          ['Dernière sauvegarde', instant(x.sauveLe)],
        ])}<p class="doux">Elle s’ajoutera à vos carrières, sans en remplacer aucune.</p>`,
        boutons: [
          { id: 'non', nom: 'Annuler' },
          { id: 'oui', nom: 'Importer', genre: 'fort' },
        ],
      });
      if (r !== 'oui') return;
      sauvegardes.importer(texte);
      ctx.avis('Carrière importée');
      ctx.redessiner();
    },
    sauvegarder: async () => {
      carriereOuverte().sauvegarder();
      ctx.avis('Carrière sauvegardée');
      ctx.redessiner();
    },
  };
};
export const continuer = (ctx) => ({
  titre: 'Continuer une carrière',
  plein: true,
  corps: cadre(
    'Continuer une carrière',
    h`<div class="barre-choix"><p class="doux">La plus récente en premier.</p>${bouton('Importer', { action: 'importer', icone: 'faUpload' })}</div>${listeSauvegardes()}`,
  ),
  actions: actionsSauvegardes(ctx),
});
