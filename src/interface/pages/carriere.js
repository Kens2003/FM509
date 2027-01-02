/** Création, reprise et gestion des carrières. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import * as sauvegardes from '../noyau/sauvegardes.js';
import { ecrituresFinies } from '../noyau/stockage.js';
import { ouvrirCarriere, fermerCarriere, carriereOuverte } from '../noyau/session.js';
import { BASE, nationsADiriger } from '../sources/base.js';
import { nation } from '../sources/selections.js';
import { avatar, drapeau, ecusson, maillot, NATIONS, nomPays } from '../composants/dessins.js';
import { bouton, vide, fiche, puce, choix, recherche } from '../composants/elements.js';
import { estimation } from '../composants/patrimoine.js';
import { argent, cle, date, instant, duree, nombre, ordinal, pluriel } from '../noyau/format.js';
import { calculerAge } from '../../donnees/services/calculAge.js';
import { cadre } from './entree.js';
import { codePays } from '../sources/raccordement.js';
import { motReputation } from '../sources/professionnel.js';
import * as K from '../../carriere/manager/reglages.js';
import { DEBOUCHES } from '../../carriere/manager/eligibilite.js';
import * as patrimoine from '../../carriere/manager/patrimoine.js';
import { FORMATIONS } from '../../tactique/formations.js';
import * as poste from '../../selections/reglages.js';

const ICONES = {
  ...{ legende: 'faStar', joueur: 'faShirt', confirme: 'faMedal' },
  ...{ adjoint: 'faClipboardList', jeunes: 'faSeedling', debutant: 'faPersonWalking' },
};
/** Profils de départ : [nom, texte, icône, renommée]. Les valeurs viennent des réglages de la carrière. */
export const PROFILS = Object.fromEntries(
  Object.entries(K.ORIGINES).map(([k, o]) => [k, [o.nom, o.texte, ICONES[k], motReputation(o.reputation.mondiale)]]),
);
const ETAPES = [
  ['pays', 'Pays'],
  ['club', 'Club'],
  ['manager', 'Manager'],
  ['patrimoine', 'Patrimoine'],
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
const COULEURS = [
  ['#ff4000', 'Orange'],
  ['#1b4f9c', 'Bleu'],
  ['#1a7f45', 'Vert'],
  ['#c2212b', 'Rouge'],
  ['#111111', 'Noir'],
];
const neuf = () => ({
  etape: 'pays',
  pays: null,
  clubId: null,
  sansClub: false,
  /* une sélection à diriger dès le premier jour : null, '' tant qu'elle n'est pas choisie, ou son code */
  nation: null,
  essai: false,
  /* null : la suggestion du profil. Sinon, le choix du joueur : { id, texte }, gardé même s'il change de profil. */
  argent: null,
  train: 'econome',
  manager: {
    ...{ nom: '', prenom: '', nomFamille: '', naissance: '', ville: '', pays: 'FRA', nationalite: 'FRA' },
    ...{ langues: { fr: 4 }, profil: 'debutant', diplome: 'aucun' },
    ...{ philosophie: 'equilibre', formation: '4-3-3', personnalite: 'calme' },
    avatar: { coupe: 'courte', tenue: 'costume', couleur: '#ff4000' },
  },
});
/** Montant retenu : le choix explicite du joueur, zéro compris, ou la suggestion du profil. { montant } ou { erreur }. */
export const sommeDe = (b) =>
  b.argent ? patrimoine.lireMontant(b.argent.texte) : { montant: patrimoine.suggestion(b.manager.profil) };
const estimerDepart = (b, montant, date) =>
  patrimoine.estimer(date, {
    ...{ solde: montant * 100, train: b.train, diplome: b.manager.diplome },
    ...{ origine: b.manager.profil, enPoste: Boolean(b.clubId || b.nation) },
  });
const brouillons = { reel: neuf(), apercu: neuf() };

/** Ce que ces choix changent dans le jeu, dit avant de valider. */
function consequences(b) {
  const m = b.manager,
    { montant } = sommeDe(b),
    o = K.ORIGINES[m.profil],
    r = o.reputation,
    fort = Object.entries(o.competences)
      .filter(([, v]) => v >= K.NEUTRE)
      .map(([k]) => K.COMPETENCES[k][0].toLowerCase()),
    dossier = 0.35 * r.sportive + 0.25 * r.dirigeants + 0.2 * r.nationale + 0.2 * r.mondiale,
    parle = Object.entries(K.LANGUE_DU_PAYS)
      .filter(([, l]) => (m.langues[l] ?? 0) >= 3)
      .map(([p]) => nomPays(codePays(p))),
    style = K.PHILOSOPHIES[m.philosophie][0].toLowerCase();
  return [
    [
      'Réputation',
      dossier < 25
        ? 'Elle convient à des clubs modestes'
        : dossier < 45
          ? 'Elle convient à la deuxième division et aux petits clubs de première division'
          : 'Elle convient à la première division, sauf aux plus grands clubs',
    ],
    ['Argent personnel', montant === undefined ? 'À préciser' : `${argent(montant)}, à votre choix`],
    ['Points forts', fort.length ? fort.join(', ') : 'Aucun pour l’instant : tout s’apprend'],
    [
      'Personnalité',
      Object.keys(K.PERSONNALITES[m.personnalite][1])
        .map((k) => K.COMPETENCES[k][0])
        .join(' et '),
    ],
    [
      'Postes accessibles',
      `${DEBOUCHES[m.diplome]}${b.clubId ? '. Votre premier club reste votre choix : la règle vaut pour le suivant' : ''}`,
    ],
    ['Langues', parle.length ? `Intégration rapide : ${parle.join(', ')}` : 'Intégration plus lente partout'],
    ['Idées de jeu', `Les clubs qui aiment ce style (${style}) vous écouteront mieux`],
  ];
}

/** Sélections que son diplôme permet de diriger, de la mieux classée à la dernière. */
const nationsOuvertes = (base, b) =>
  (base.nations ?? []).filter(
    (n) => poste.ORDRE.indexOf(b.manager.diplome) >= poste.ORDRE.indexOf(poste.diplomeRequis(n.rang)),
  );
export function nouvelle(ctx) {
  const demo = Boolean(ctx.s),
    base = demo ? ctx.s : BASE,
    b = brouillons[demo ? 'apercu' : 'reel'],
    i = ETAPES.findIndex(([e]) => e === b.etape),
    club = base.clubs.find((c) => c.id === b.clubId) || null,
    pays = (b.nation && base.nations?.find((n) => n.id === b.nation)) || null,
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
    const m = b.manager,
      age = sauvegardes.erreursManager(m).naissance ? null : calculerAge(m.naissance, sauvegardes.DEBUT.date);
    return h`<aside class="carte carte-manager" aria-label="Aperçu du manager">${avatar(m, 132)}<h3>${m.nom.trim() || 'Votre nom'}</h3><p>${drapeau(m.nationalite)} ${nomPays(m.nationalite)}${age === null ? '' : h` · ${age} ans`}</p>${fiche(
      [
        ['Profil', PROFILS[m.profil][0]],
        ['Renommée mondiale', PROFILS[m.profil][3]],
        pays
          ? ['Sélection', h`<span class="nom-club">${ecusson(pays, 22)}${pays.nom}</span>`]
          : ['Club', club ? h`<span class="nom-club">${ecusson(club, 22)}${club.nom}</span>` : 'Sans club'],
        ['Début', date(sauvegardes.DEBUT.date)],
      ],
    )}<h4>Ce que cela change</h4>${fiche(consequences(b))}</aside>`;
  };
  const corps = {
    pays: () =>
      base.pays.length
        ? h`<div class="grille-pays">${base.pays.slice(0, 5).map((p) => {
            const l = base.competitions.filter((c) => c.pays === p.id && c.type === 'championnat');
            return h`<button type="button" class="choix-carte" data-a="pays" data-id="${p.id}" aria-pressed="${b.pays === p.id}">${drapeau(p.id, 54)}<b>${p.nom}</b><small>${l.map((c) => c.nom).join(' · ')}</small><small>${pluriel(eligibles(p.id).length, 'club ouvert', 'clubs ouverts')}</small></button>`;
          })}</div><p class="ou-autrement">ou commencez autrement</p><div class="departs">${[
            [
              'modeste',
              'faSeedling',
              'Un club modeste',
              'Tiré parmi les plus petits clubs de deuxième division. Peu de moyens, attentes mesurées.',
            ],
            [
              'sansClub',
              'faPersonWalking',
              'Commencer sans club',
              'Sans salaire. Vous candidatez, passez des entretiens et négociez votre premier contrat.',
            ],
            ...(!demo
              ? [['selection', 'faFlag', 'Une sélection nationale', 'Selon votre diplôme, parmi 211 nations.']]
              : []),
          ].map(
            ([a, ic, n, t]) =>
              h`<button type="button" class="choix-carte depart" data-a="${a}">${icone(ic)}<span><b>${n}</b><small>${t}</small></span></button>`,
          )}<a class="choix-carte depart" href="#/defis">${icone('faBullseye')}<span><b>Relever un défi</b><small>Une situation de départ imposée et un objectif daté.</small></span></a></div>`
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
      const m = b.manager,
        erreur = (k) =>
          err[k] &&
          h`<span class="erreur" id="err-${k}" role="alert">${icone('faTriangleExclamation')}${err[k]}</span>`,
        faute = (k) => (err[k] ? brut(` aria-invalid="true" aria-describedby="err-${k}"`) : ''),
        texte = (nom, libelle, max = 40) =>
          h`<label class="champ"><span>${libelle}</span><input type="text" name="${nom}" data-a-change="saisir" value="${m[nom]}" maxlength="${max}" autocomplete="off"${nom === 'nomFamille' ? faute('nom') : ''} />${nom === 'nomFamille' ? erreur('nom') : ''}</label>`,
        liste = (nom, libelle, options, v = m[nom]) =>
          h`<label class="champ"><span>${libelle}</span><select name="${nom}" data-a-change="saisir">${options.map(([k, n]) => h`<option value="${k}"${String(k) === String(v) ? brut(' selected') : ''}>${n}</option>`)}</select></label>`,
        noms = (table) => Object.entries(table).map(([k, x]) => [k, Array.isArray(x) ? x[0] : (x.nom ?? x)]),
        pays = noms(NATIONS).sort((x, y) => x[1].localeCompare(y[1]));
      return h`<div class="deux-colonnes"><div class="carte"><div class="carte-corps formulaire">
        <fieldset><legend>Identité</legend><div class="champs">${texte('prenom', 'Prénom', 20)}${texte('nomFamille', 'Nom', 19)}<label class="champ"><span>Date de naissance</span><input type="date" name="naissance" min="1946-07-02" max="2008-07-01" data-a-change="saisir" value="${m.naissance}"${faute('naissance')} />${erreur('naissance')}</label>${texte('ville', 'Ville de naissance')}${liste('pays', 'Pays de naissance', pays)}${liste('nationalite', 'Nationalité', pays)}</div></fieldset>
        <fieldset><legend>Parcours</legend><div class="profils">${Object.entries(PROFILS).map(
          ([k, [n, d, ic]]) =>
            h`<label class="profil"><input type="radio" name="profil" value="${k}" data-a-change="saisir"${m.profil === k ? brut(' checked') : ''} /><span>${icone(ic)}<b>${n}</b><small>${d}</small></span></label>`,
        )}</div><div class="champs">${liste('diplome', 'Diplôme d’entraîneur', [['aucun', 'Aucun'], ...noms(K.DIPLOMES)])}${b.nation !== null ? liste('nation', 'Sélection à diriger', [['', 'À choisir'], ...nationsOuvertes(base, b).map((n) => [n.id, `${n.nom} (${n.rang})`])], b.nation) : ''}</div></fieldset>
        <fieldset><legend>Langues</legend><div class="champs langues">${noms(K.LANGUES).map(([k, n]) =>
          liste(
            `langue:${k}`,
            n,
            K.MAITRISES.map((x, i) => [i, x]),
            m.langues[k] ?? 0,
          ),
        )}</div></fieldset>
        <fieldset><legend>Idées et caractère</legend><div class="champs">${liste('philosophie', 'Philosophie', noms(K.PHILOSOPHIES))}${liste(
          'formation',
          'Formation favorite',
          Object.keys(FORMATIONS).map((k) => [k, k]),
        )}${liste('personnalite', 'Personnalité', noms(K.PERSONNALITES))}</div></fieldset>
        <fieldset><legend>Apparence</legend><div class="champs">${liste('coupe', 'Coiffure', COUPES, m.avatar.coupe)}${liste('tenue', 'Tenue', TENUES, m.avatar.tenue)}${liste('couleur', 'Couleur', COULEURS, m.avatar.couleur)}</div></fieldset>
      </div></div>${apercuManager()}</div>`;
    },
    patrimoine: () => {
      const { montant, erreur } = sommeDe(b),
        suggere = patrimoine.suggestion(b.manager.profil),
        rapide = Object.entries(K.PATRIMOINES).find(([, [, v]]) => v === suggere)?.[0],
        actif = b.argent?.id ?? rapide ?? 'suggestion',
        cartes = [
          ...(rapide ? [] : [['suggestion', 'Suggestion du profil', suggere]]),
          ...Object.entries(K.PATRIMOINES).map(([id, [nom, v]]) => [id, nom, v]),
        ];
      return h`<div class="deux-colonnes"><div class="carte"><div class="carte-corps formulaire">
        <p>C’est l’argent personnel dont vous disposez en euros le ${date(sauvegardes.DEBUT.date)}. Il ne dépend ni de votre profil, ni de votre diplôme, ni de votre club. Il ne change ni votre réputation, ni vos chances d’être recruté, ni vos résultats, et n’entre jamais dans les caisses d’un club.</p>
        <fieldset><legend>Montant</legend><div class="choix-argent">${cartes.map(
          ([id, nom, v]) =>
            h`<button type="button" class="choix-carte" data-a="somme" data-id="${id}" data-valeur="${v}" aria-pressed="${String(id === actif)}"><b>${nom}</b><strong>${argent(v)}</strong>${v === suggere && h`<small>Suggéré pour ce profil</small>`}</button>`,
        )}<button type="button" class="choix-carte" data-a="somme" data-id="perso" aria-pressed="${String(actif === 'perso')}"><b>Personnalisé</b><small>Un montant libre, en euros entiers</small></button></div>${
          actif === 'perso' &&
          h`<label class="champ"><span>Montant en euros</span><input type="text" name="montant" inputmode="numeric" autocomplete="off" data-a-change="montant" value="${b.argent.texte}"${erreur ? brut(' aria-invalid="true" aria-describedby="err-montant"') : ''} />${erreur && h`<span class="erreur" id="err-montant" role="alert">${icone('faTriangleExclamation')}${erreur}</span>`}</label>`
        }${b.argent && montant !== suggere && bouton(`Rétablir ${argent(suggere)}, le montant suggéré`, { action: 'suggestion', icone: 'faRotateLeft' })}</fieldset>
        <fieldset><legend>Train de vie</legend><div class="segments trains" role="group" aria-label="Train de vie">${Object.entries(
          K.TRAINS,
        ).map(
          ([id, [nom, v]]) =>
            h`<button type="button" data-a="train" data-id="${id}" aria-pressed="${String(id === b.train)}"><b>${nom}</b><small>${argent(v / 100)} par mois</small></button>`,
        )}</div><p class="doux">Vous pourrez le changer à tout moment dans votre espace professionnel. Le montant de départ, lui, ne se change plus ensuite.</p></fieldset>
      </div></div><aside class="carte" aria-label="Ce que cela permet"><div class="carte-corps"><h3>Ce que cela permet</h3>${
        montant === undefined
          ? h`<p class="doux">Indiquez d’abord un montant valable.</p>`
          : estimation(estimerDepart(b, montant, sauvegardes.DEBUT.date), {
              solde: montant * 100,
              revenu: club || pays ? 'sans compter votre salaire' : 'sans aucun revenu',
              creation: true,
            })
      }</div></aside></div>`;
    },
    resume: () =>
      h`<div class="deux-colonnes"><section class="carte"><div class="carte-corps">${club ? h`<div class="resume-club">${ecusson(club, 84)}<div><h3>${club.nom}</h3><p class="doux">${[club.ville, nomPays(club.pays)].filter(Boolean).join(', ')}</p></div>${maillot(club.tenue, 10, { taille: 84 })}</div>` : pays ? h`<div class="resume-club">${ecusson(pays, 84)}<div><h3>${pays.nom}</h3><p class="doux">${ordinal(pays.rang, 'er')} au classement mondial</p></div></div>` : vide('faPersonWalking', 'Vous commencez sans club.', null, 'Votre carrière débute au lancement de la saison 2026-2027.')}${fiche(
        [
          ['Saison', '2026-2027'],
          ['Premier jour', date(sauvegardes.DEBUT.date)],
          !pays && [
            'Championnat',
            club ? base.competitions.find((c) => c.type === 'championnat' && c.clubs.includes(club.id))?.nom : 'Aucun',
          ],
          ['Diplôme', K.DIPLOMES[b.manager.diplome]?.nom ?? 'Aucun'],
          ['Argent personnel', h`<strong>${argent(sommeDe(b).montant)}</strong>`],
          ['Train de vie', `${K.TRAINS[b.train][0]}, ${argent(K.TRAINS[b.train][1] / 100)} par mois`],
        ],
      )}</div></section>${apercuManager()}</div>`,
  }[b.etape]();
  const titres = {
    pays: 'Où voulez-vous entraîner ?',
    club: 'Choisissez votre club',
    manager: 'Créez votre manager',
    patrimoine: 'Patrimoine de départ',
    resume: 'Tout est prêt',
  };
  const suite = {
    club: b.clubId ? null : 'Choisissez un club.',
    pays: b.pays ? null : 'Choisissez un pays.',
    manager:
      b.nation !== ''
        ? null
        : nationsOuvertes(base, b).length
          ? 'Choisissez une sélection.'
          : 'Une sélection demande au moins le diplôme B.',
    patrimoine: sommeDe(b).erreur ?? null,
  }[b.etape];
  const assistant = h`<ol class="etapes" aria-label="Étapes">${ETAPES.map(([e, n], k) => h`<li class="${k < i ? 'faite' : ''}"${k === i ? brut(' aria-current="step"') : ''}><i>${k < i ? icone('faCheck') : k + 1}</i><span>${n}</span></li>`)}</ol><section class="etape"><h2 tabindex="-1">${titres[b.etape]}</h2>${corps}</section><footer class="pied-etapes">${i > 0 ? bouton('Retour', { action: 'precedent', icone: 'faArrowLeft' }) : h`<span></span>`}${b.etape === 'resume' ? bouton('Commencer la carrière', { action: 'creer', genre: 'fort', icone: 'faPlay' }) : (b.etape !== 'pays' || base.pays.length > 0) && bouton(b.etape === 'club' && club ? `Continuer avec ${club.nom}` : 'Suivant', { action: 'suivant', genre: 'fort', icone: 'faArrowRight', raison: suite })}</footer>`;
  return {
    titre: 'Nouvelle carrière',
    plein: !demo,
    corps: demo ? assistant : cadre('Nouvelle carrière', assistant, { cls: 'assistant', sous: 'Saison 2026-2027' }),
    actions: {
      pays: (x) => {
        /* le club choisi reste valable tant qu'il appartient au pays affiché */
        if (club && club.pays !== x.dataset.id) b.clubId = null;
        Object.assign(b, { pays: x.dataset.id, sansClub: false, nation: null });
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
      modeste: () => {
        const deux = new Set(base.competitions.filter((c) => c.niveau === 2).flatMap((c) => c.clubs)),
          l = eligibles(null)
            .filter((c) => deux.has(c.id))
            .sort((x, y) => (x.stade?.capacite ?? 1e6) - (y.stade?.capacite ?? 1e6)),
          petits = l.slice(0, Math.max(1, Math.round(l.length / 3))),
          c = petits[Math.floor(Math.random() * petits.length)];
        Object.assign(b, { sansClub: false, pays: c.pays, clubId: c.id, nation: null });
        aller('manager');
        ctx.avis(`${c.nom} vous attend. « Retour » permet d’en choisir un autre.`);
      },
      sansClub: () => {
        Object.assign(b, { sansClub: true, clubId: null, nation: null });
        aller('manager');
      },
      selection: async () => {
        base.nations ??= await nationsADiriger();
        Object.assign(b, { sansClub: true, clubId: null, nation: '' });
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
        if (c.name === 'nation') b.nation = c.value;
        else if (['coupe', 'tenue', 'couleur'].includes(c.name)) m.avatar[c.name] = c.value;
        else if (c.name.startsWith('langue:')) m.langues = { ...m.langues, [c.name.slice(7)]: Number(c.value) };
        else m[c.name] = c.value;
        m.nom = `${m.prenom.trim()} ${m.nomFamille.trim()}`.trim();
        if (b.nation !== null && ['nation', 'diplome'].includes(c.name)) {
          if (!nationsOuvertes(base, b).some((n) => n.id === b.nation)) b.nation = '';
          ctx.redessiner();
          return document.querySelector(`[name=${c.name}]`)?.focus({ preventScroll: true });
        }
        const v = document.querySelector('.carte-manager');
        if (v) v.outerHTML = String(apercuManager());
      },
      somme: (x) => {
        const { id, valeur } = x.dataset;
        /* « Personnalisé » reprend le montant affiché : rien ne change tant qu'on n'écrit pas */
        if (id === 'perso') b.argent = { id, texte: nombre(sommeDe(b).montant ?? 0) };
        else b.argent = { id, texte: valeur };
        ctx.redessiner();
        const champ = document.querySelector('input[name=montant]');
        if (champ) champ.select();
        else document.querySelector(`[data-a=somme][data-id="${id}"]`)?.focus({ preventScroll: true });
      },
      montant: (c) => {
        const { montant } = patrimoine.lireMontant(c.value);
        b.argent = { id: 'perso', texte: montant === undefined ? c.value : nombre(montant) };
        ctx.redessiner();
      },
      suggestion: () => {
        b.argent = null;
        ctx.redessiner();
      },
      train: (x) => {
        b.train = x.dataset.id;
        ctx.redessiner();
        document.querySelector(`[data-a=train][data-id="${b.train}"]`)?.focus({ preventScroll: true });
      },
      creer: async () => {
        const { montant, erreur } = sommeDe(b);
        if (erreur) return aller('patrimoine');
        if (demo) {
          ctx.avis('Dans l’aperçu, aucune carrière n’est créée.');
          brouillons.apercu = neuf();
          return ctx.aller('quartier');
        }
        const s = sauvegardes.creer({
          manager: { ...b.manager, patrimoine: montant, train: b.train },
          clubId: club?.id ?? null,
          clubNom: club?.nom ?? pays?.nom ?? null,
          nation: pays?.id ?? null,
        });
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
    ? h`<article class="carte sauvegarde"><div class="sv-tete">${ecusson((x.nation ? nation(x.nation) : BASE.clubs.find((c) => c.id === x.clubId)) || null, 52)}<div><h2>${x.nom}</h2><p>${x.clubNom || 'Sans club'}</p></div>${ouverte === id && puce('Ouverte', 'accent')}</div>${fiche(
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
          [x.nation ? 'Sélection' : 'Club', x.clubNom || 'Sans club'],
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
