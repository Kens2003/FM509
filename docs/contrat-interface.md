# Interface et données : le contrat

L'interface ne lit jamais la base ni le moteur directement depuis un écran. Tout passe par une **source** (`src/interface/sources/source.js`). Une liste vide ou `null` veut dire « donnée absente » : l'écran le dit et n'invente rien.

| Source           | Fichier                             | Contenu                                                                                    |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| `SourceCarriere` | `src/interface/sources/carriere.js` | La sauvegarde du joueur, le monde `src/carriere/` et la base, qui n'est jamais modifiée    |
| `SourceApercu`   | `src/apercu/monde.js`               | Barcelona et les vrais clubs, saison simulée en mémoire, jamais enregistrée, ouvert à tous |

`src/interface/sources/raccordement.js` traduit les fiches de la base : postes, codes de pays, centimes en euros, salaire hebdomadaire en salaire annuel. C'est le seul fichier à changer si le format de la base évolue.

## Déjà raccordé à la vraie carrière

Pays, championnats, clubs, règlements (montées, relégations, places européennes), effectifs, attributs sur 100, valeurs, contrats, prêts, entraîneurs, stades, palmarès, saisons passées, transferts passés, recherche dans toute la base, budget annuel simulé, dates du championnat et du marché.

La saison, le marché, les contrats, la condition, les blessures, les suspensions, la messagerie, les jeunes, les archives et le musée viennent de `src/carriere/monde.js`. `src/interface/sources/traduction.js` met leurs données au format des écrans. Voir [la saison](saison.md).

La carrière commence le 1er juillet 2026. Les résultats relevés après cette date dans la base ne sont pas montrés. Les effectifs, eux, sont ceux de la date de référence de la base.

## Actions de la vraie carrière

Un écran appelle `agir(action, donnees)`. `refus(action, donnees)` rend la raison en clair, ou `null`. Le contrôle se fait dans le monde : un bouton masqué ne suffit jamais.

| Action                                                                            | Effet                                                                                                                                               |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `avancer`, `resultat`, `saison`                                                   | Passer au jour suivant, enregistrer un match, ouvrir une saison                                                                                     |
| `compo`, `planMatch`, `tactique`                                                  | Onze de la saison, plan pour un seul match, tactiques enregistrées                                                                                  |
| `offre`, `repondreOffre`, `contrat`                                               | Négocier avec un club, puis avec le joueur                                                                                                          |
| `liste`, `pret`, `rappel`, `suivre`                                               | Mettre en vente, prêter, rappeler un prêt, observer                                                                                                 |
| `lire`, `message`                                                                 | Messagerie et décisions                                                                                                                             |
| `programme`                                                                       | Choisir la séance de chaque jour : `{ jours }`, sept clés du lundi au dimanche                                                                      |
| `presse`                                                                          | Entretien : `{ id, choix, etape, reponse }`, choix `participer`, `refuser`, `deleguer`, `repondre`, `eluder`, `quitter`, ou `convoquer` sans `id`   |
| `habitude`                                                                        | Travail individuel d'un joueur : `{ joueurId, id, sens }`, sans `id` pour l'arrêter                                                                 |
| `parler`                                                                          | Échange avec un de nos joueurs : `{ joueurId, sujet }`, sujet `feliciter`, `critiquer`, `promettre` ou `expliquer` ; rend sa réaction en une phrase |
| `evenementVu`                                                                     | Marquer des grands événements comme montrés : `{ ids }`                                                                                             |
| `embaucher`, `separer`                                                            | Recruter un candidat du mois, se séparer d'un membre du staff : `{ id }`                                                                            |
| `basculerBudget`, `demanderSalaires`                                              | Déplacer une somme entre transferts et salaires, demander un effort à la direction : `{ montant }`                                                  |
| `postuler { clubId, publique, baisse }`, `repondreEntretien`, `conclureEntretien` | Candidature, réponses d'entretien `{ id, q, option }`, fin de l'entretien                                                                           |
| `negocierPoste`, `conseilAgent`, `signerPoste`, `declinerPoste`, `renegocier`     | Négocier les termes d'un contrat (en euros), signer, refuser, montrer une offre à son club                                                          |
| `inscrire`, `engagerAgent`, `rompreAgent`, `trainDeVie`                           | Formation `{ id, langue, payeur }`, agent, niveau de dépenses                                                                                       |
| `pause`, `finirPause`, `assister`, `carnet`, `tribune`                            | Vie sans club                                                                                                                                       |
| `guide`                                                                           | Avancement du tutoriel : `{ etat, etape, reussie }`, gardé dans `donnees.guide`                                                                     |
| `ceremonie`, `passerCeremonie`                                                    | Dévoiler l'étape suivante du Ballon d'or, ou afficher les résultats : `{ annee, etape }`                                                            |

`ballonDor` rend les éditions du prix, la plus récente en premier : `{ annee, saison, etat, etape, nommes, devoiles, finalistes, laureat }`. Une place ou un nombre de points n'y figure qu'une fois dévoilé.

`habitudes(id)` rend `{ liste, choix, travail }` : caractéristiques de jeu avec leur fréquence, puis, pour nos joueurs, ce qui peut se travailler et le travail en cours.

`direction` rend l'avis des dirigeants en mots, avec l'échéance éventuelle ; `opportunites` les clubs qui cherchent un entraîneur ; `bancsDuClub(id)` l'intérim, les profils étudiés et les passages précédents. Actions : `postuler` et `demissionner`.

`pro` rend l'espace professionnel (personne, compte, réputation en mots, compétences, études, agent, mandats, promesses), `dossiers` les emplois en cours et clos, `comparaison` les offres mesurées sur les mêmes axes. Tout vient de `sources/professionnel.js`, qui ne contient aucune règle. Ces trois valeurs sont vides dans l'aperçu. `avisBudget(demande)` rend, avant l'envoi, ce qui aide, ce qui freine et les autres solutions, sans probabilité.

`entretien(id)` rend l'entretien en mots : journaliste, échanges passés, question en cours et ses quatre ou cinq réponses. Voir [presse.md](presse.md).

`interet(id)` rend `{ etat, motif }` avec `inconnu`, `interesse`, `hesite` ou `refuse`. « Inconnu » n'est jamais présenté comme un refus. Aucune méthode ne rend le potentiel.

`rapportDuStaff(id)` rend les dernières notes, la part des minutes jouées et ce qu'elle vaut face au contrat. `consignesIndividuelles(id)` rend les seules consignes qui changeraient vraiment le jeu de ce joueur.

Une composition porte aussi `individuelles` (`{ joueurId: consigne }`, voir `src/tactique/individuelles.js`) et `prevus` (`[{ sort, entre, min }]`). Les deux valent à chaque match tant qu'on les garde. Une ancienne composition sans ces champs s'ouvre telle quelle.

## Menu du joueur

`src/interface/composants/menuJoueur.js` rend les groupes Profil, Sportif, Interactions, Contrat, Transfert et Suivi, selon que le joueur est à nous, à l'académie ou ailleurs. Le clic droit, l'appui long et le bouton « Actions » ouvrent la même liste. Une action impossible reste visible avec sa raison, donnée par `refus`. Sur le terrain tactique, l'appui long sert à glisser : on y passe par « Actions ».

## Grands événements

Un message peut porter `evenement: { genre, niveau, vu }`. `info` montre une carte dans un coin, `choix` une fenêtre à laquelle on peut répondre plus tard, `bloquant` une fenêtre dont la réponse est attendue par le calendrier, `lecture` les nouvelles des compétitions, groupées et jamais devant une décision. Chaque événement se montre une fois, jamais pendant un match, et reste dans la messagerie. Un événement de plus de dix jours n'ouvre plus rien, sauf une décision bloquante. `cle` empêche d'annoncer deux fois le même fait. Un entretien avec la presse n'ouvre pas de fenêtre : la raison du blocage s'affiche près de « Continuer », avec un lien.

## Premier jour

`src/interface/accueil/briefing.js` présente le club, l'effectif et une formation conseillée. `tutoriel.js` guide en sept étapes ; l'aide se replace quand l'écran change, l'étape survit à un rechargement et la tactique essayée est rendue à la fin. Tout se retrouve dans « Aide et tutoriel ».

`placesEurope` rend `{ clubId → { comp, acces, raison, provisoire } }` ; `composants/zones.js` y ajoute sigle et couleur. `mouvements` rend chaînes de transferts, dernières décisions et raisons des refus.

## Thème

`preferences.theme` vaut `clair` (par défaut), `sombre` ou `auto` (celui de l'appareil). `appliquer()` pose `data-theme` sur la page. Un écran n'écrit jamais une couleur en dur : il prend un jeton de `styles/interface/jetons.css`, défini dans les deux thèmes.

## Raccourcis

Espace et C continuent la carrière. Espace garde son sens dans un champ, sur un bouton, un lien, un onglet, dans un menu ou une fenêtre ; une touche maintenue ne compte qu'une fois, et une décision bloquante n'est jamais sautée. Les raccourcis se coupent dans les paramètres.

## Vie du club

| Champ           | Contenu                                                                                                                                  | Écran       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `semaine`       | Les sept prochains jours ; `reserve` signale un jour imposé par un match                                                                 | Préparation |
| `programme`     | Sept séances choisies, ou `null` si l'écran se consulte seulement ; `seances` et `programmes` donnent les choix                          | Préparation |
| `staff`         | Membres, compétences, contrat, effet du poste et indemnité de départ ; `postesLibres` donne les postes vacants et leurs candidats        | Personnel   |
| `finances.mois` | Un relevé par mois : `{ mois, recettes, depenses, totalR, totalD, tresorerie, encours }` ; le mois en cours n'a que ses mouvements réels | Finances    |

## Règles d'affichage

- Jamais de moral ni de cohésion, même si la base les contient.
- Jamais de note de match ni de moyenne de notes ; la MOY, elle, reste visible.
- Salaires toujours par an et en euros. Attributs toujours sur 100.
- Dates du monde du jeu uniquement ; l'horloge de l'ordinateur ne sert qu'à dater les sauvegardes.
- Le onze entier, gardien compris, se voit sans défiler dans l'écran de tactique, avec le poste et la note de chacun.
- Une statistique absente se voit comme telle (tiret « Non évalué » ou texte), jamais 0.

## Le match

`match.html` est l'écran de match d'origine. L'interface l'affiche dans un cadre et lui passe `window.fm509Match` :

```js
{
  equipes,   // deux équipes au format du moteur
  choisies,  // facultatif : reçoit les équipes choisies ; sans lui, le choix est masqué
  suivi: { mitemps, fin, graine, creer }, // creer : match avec règlement et consignes
  pret(ecran), // ecran.match, ecran.commence, ecran.suspendre(), ecran.reprendre()
}
```

## Sauvegardes

`src/interface/noyau/sauvegardes.js` : format `fm509-carriere`, version 3, dans le stockage du navigateur. La version 2 a ajouté `donnees.saison`, la version 3 `donnees.monde`. Les versions 1 et 2 s'ouvrent toujours : le monde est reconstruit à partir de leur saison. Toute évolution du format ajoute une entrée à `MIGRATIONS`. Une sauvegarde illisible ou plus récente est signalée et jamais effacée.
