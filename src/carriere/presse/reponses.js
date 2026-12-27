/**
 * Réponses du manager, rangées par registre : à chaque question son registre, à chaque registre des réponses qui
 * conviennent à toutes ses questions. Une ligne : `ton : texte`. Le ton porte les conséquences (consequences.js).
 * `[a|b]` : formulations au choix. `{j}`, `{adv}`… : faits de la question ; une réponse dont un fait manque est écartée.
 * Aucun accès à la page.
 */
export const REGISTRES = {
  /* ---------- Résultats ---------- */
  bilanPlus: `
calme : Trois points de plus, rien d'autre. [On récupère et on passe au suivant|Le prochain match compte autant].
analyse : Nous avons été patients, puis efficaces au bon moment. C'est ce que nous avions travaillé.
soutien : Le mérite revient aux joueurs. Ils ont respecté le plan du début à la fin.
ambition : Cette équipe peut faire encore mieux, et elle le sait. Je veux que l'on garde cette faim.
prudence : Le score est bon, tout ne l'était pas. Je préfère corriger après une victoire qu'après une défaite.
emotion : Je suis fier. On ne vit pas ce métier pour rester de marbre un soir comme celui-ci.
humour : Je vais enfin pouvoir dormir. Mon adjoint aussi, ce qui est bon pour mon café du matin.
merci : Le public nous a portés dans les moments difficiles. Cette victoire est aussi la sienne.
ferme : Nous avons gagné parce que nous l'avons voulu davantage. Je n'accepterai jamais moins que cela.`,
  bilanMoins: `
assume : La responsabilité est la mienne. [Je n'ai pas trouvé les bonnes solutions|J'ai fait des choix, ils n'ont pas suffi].
soutien : Je ne laisserai personne accabler mes joueurs. Ils ont donné ce qu'ils avaient.
critique : Nous avons manqué de caractère. À ce niveau, cela ne se pardonne pas.
analyse : Nous perdons ce match dans les duels et les seconds ballons, pas dans l'organisation.
calme : C'est une défaite, pas une catastrophe. On regarde les images et on repart au travail.
ferme : Je n'aime pas ce que j'ai vu, et le vestiaire l'a entendu avant vous.
prudence : À chaud, on dit des bêtises. Je veux revoir la rencontre avant de juger.
ambition : Ce résultat fait mal, mais il ne change rien à nos objectifs.
merci : Je pense d'abord aux supporters. Ils méritaient autre chose.`,
  bilanNul: `
calme : Un point reste un point. À la fin de la saison, nous verrons ce qu'il pèse.
analyse : Nous avons eu la maîtrise sans trouver la dernière passe. Le détail se joue là.
critique : Nous avons laissé deux points en route, et c'est notre faute.
soutien : Les joueurs n'ont rien lâché. Je retiens l'état d'esprit.
prudence : Il y avait aussi un adversaire en face. Ce partage n'a rien de honteux.
ambition : Une équipe comme la nôtre ne peut pas se contenter d'un nul.
humour : Personne n'est content et personne n'est triste : c'est la définition du match nul.
assume : J'ai peut-être attendu trop longtemps avant de changer les choses.`,
  cause: `
analyse : Nos lignes étaient trop éloignées. Chaque perte de balle devenait un danger.
assume : Le plan de départ n'était pas le bon. C'est moi qui l'ai choisi.
critique : Certains n'ont pas fait les efforts demandés. Nous en parlerons entre nous.
soutien : Il n'y a pas un coupable. On gagne ensemble, on perd ensemble.
calme : Le football a parfois une explication simple : l'autre équipe a été meilleure aujourd'hui.
prudence : Je pourrais chercher dix raisons ce soir et me tromper dix fois. Laissez-nous travailler.
ferme : Les explications, je les donnerai au vestiaire. Dehors, j'attends des actes.
pique : Vous aviez sans doute la solution. Dommage que vous ne me l'ayez pas donnée avant le match.
analyse : Nous avons mal géré les moments forts de l'adversaire. Dix minutes suffisent à perdre un match.`,
  efficacite: `
analyse : Nous arrivons dans les bonnes zones. Il nous manque un peu de calme au moment de conclure.
soutien : Un attaquant qui se crée des occasions finit toujours par marquer. Je suis tranquille.
critique : À ce niveau, on ne peut pas gâcher autant. Il faut être plus dur avec soi-même.
calme : Le ballon finira par rentrer. Changer tout maintenant serait une erreur.
assume : C'est à moi de trouver comment mieux servir nos joueurs offensifs.
humour : Nous avons travaillé la finition toute la semaine. Le but, lui, n'était pas au courant.
ferme : Nous ferons des séances devant le but jusqu'à ce que cela rentre.
prudence : Je m'inquiéterais davantage si nous ne créions rien.`,
  seriePlus: `
calme : Une série, on la regarde quand elle est terminée. Pour l'instant, on joue.
ambition : Pourquoi s'arrêter là ? Je veux voir jusqu'où ce groupe peut aller.
soutien : Ce sont les joueurs qui la construisent, chaque jour à l'entraînement.
prudence : Les séries endorment. Mon travail est de garder tout le monde éveillé.
humour : Je porte la même veste depuis la première victoire. Je ne prends aucun risque.
analyse : Notre force vient de la stabilité : mêmes repères, mêmes distances, mêmes efforts.
merci : Quand le stade pousse ainsi, on court plus vite. Nos supporters y sont pour beaucoup.
ferme : Personne ne se repose. Une place se gagne toutes les semaines.
emotion : Je savoure. Ces périodes sont rares dans une carrière d'entraîneur.`,
  serieMoins: `
assume : Quand les résultats ne viennent pas, l'entraîneur est le premier responsable.
calme : Il faut un match pour lancer une série, dans un sens comme dans l'autre. Le nôtre va venir.
soutien : Le groupe travaille bien. Je vois des joueurs touchés, pas des joueurs résignés.
critique : Nous répétons les mêmes erreurs. À un moment, il faut regarder les choses en face.
analyse : Le doute se lit dans nos sorties de balle. Nous allons revenir à des choses simples.
ferme : Il y aura des changements. Je ne regarderai pas cette situation sans agir.
ambition : Nous allons nous en sortir, et nous en sortirons plus forts.
merci : Je comprends la colère des supporters. Je leur demande de rester avec l'équipe encore un peu.
prudence : Je refuse de parler de crise. Il faut corriger, pas dramatiser.`,
  /* ---------- Avenir et direction ---------- */
  avenir: `
calme : Je comprends les inquiétudes, mais nous savons comment redresser la situation.
assume : Les résultats sont insuffisants et j'en assume la responsabilité.
soutien : Je reste convaincu que les joueurs peuvent inverser cette dynamique.
evasif : Je ne souhaite pas commenter les spéculations concernant mon avenir.
pique : Cette question doit être adressée à la direction. [Vous avez leur numéro, je crois|Moi, j'ai un entraînement à préparer].
ferme : Je n'ai jamais quitté un navire au premier coup de vent. Je serai là demain matin.
ambition : Je suis venu avec un projet, et je compte le mener à son terme.
humour : Dans ce métier, on a toujours une valise prête. La mienne est encore au grenier.
emotion : Bien sûr que cela me touche. Je vis pour ce club depuis mon premier jour ici.`,
  direction: `
calme : Nous échangeons régulièrement, avec franchise. C'est tout ce que je demande.
merci : La direction m'a donné sa confiance. À moi de la mériter.
critique : J'aimerais parfois sentir un soutien plus visible, je ne vais pas vous mentir.
ferme : Les discussions avec mes dirigeants restent dans leur bureau.
ambition : Nous voulons la même chose : faire grandir ce club. Il faudra s'en donner les moyens.
prudence : Chacun son rôle. Eux dirigent le club, moi je dirige l'équipe.
analyse : Un projet se juge sur plusieurs saisons. Nous en avons parlé dès le départ.
humour : Tant qu'on me laisse les clés du terrain d'entraînement, tout va bien.`,
  objectif: `
ambition : Nous n'avons pas peur des grands mots. Nous voulons aller au bout.
calme : L'objectif n'a pas changé : progresser et prendre des points chaque semaine.
prudence : Je vous parlerai d'objectifs quand il restera cinq matchs.
analyse : Regardez le calendrier : ce sont les confrontations directes qui décideront.
ferme : L'objectif fixé par le club sera tenu. Je m'y engage.
soutien : Ce groupe a les qualités pour viser haut. Je lui fais confiance.
assume : Si nous échouons, ce sera d'abord mon échec.
humour : Mon objectif du jour était de finir cette conférence à l'heure. C'est mal parti.`,
  finances: `
calme : Le club vit avec ses moyens, comme beaucoup d'autres. Mon travail ne change pas.
prudence : Je ne dépenserai jamais un euro que le club n'a pas.
ambition : L'argent aide, les idées aussi. Nous en avons.
critique : Il faut être lucide : sans investissement, on finit par le payer sur le terrain.
analyse : Nous cherchons des profils précis plutôt que des noms. C'est plus long, mais plus sain.
ferme : Les chiffres se discutent avec la direction, pas au micro.
merci : La direction a fait des efforts. À nous de rendre cette confiance.
humour : J'ai arrêté de regarder la calculatrice, elle me déprimait.`,
  supporters: `
merci : Sans eux, ce club n'existe pas. Nous leur devons tout.
assume : S'ils sont mécontents, c'est que je n'ai pas fait mon travail assez bien.
calme : Ils paient leur place, ils ont le droit de s'exprimer. Nous répondrons sur le terrain.
critique : Je comprends la déception, mais siffler ses propres joueurs n'a jamais aidé personne.
emotion : Quand j'entends ce stade, j'ai encore des frissons.
ferme : Je les entends. Cela ne me fera pas changer d'avis sur ce que je crois juste.
ambition : Je veux leur offrir une équipe dont ils parleront longtemps.
prudence : L'ambiance suit les résultats. À nous de donner le bon exemple.`,
  /* ---------- Joueurs ---------- */
  eloge: `
soutien : {j} est exemplaire. Ce que vous voyez le jour du match, je le vois tous les matins.
prudence : Il a été très bon, laissons-le tranquille. Demain, il repart de zéro comme les autres.
analyse : {j} comprend le jeu avant les autres. Il est toujours au bon endroit une seconde plus tôt.
ambition : Il n'a pas encore tout montré, croyez-moi.
humour : Je lui ai dit de ne pas lire les journaux demain. Il va le faire quand même.
calme : Il a fait son travail, et il l'a bien fait. L'équipe l'y a aidé.
ferme : Je lui demande de recommencer dès le prochain match. C'est ainsi que l'on devient grand.
emotion : Je suis heureux pour lui. Il a beaucoup travaillé pour vivre ce moment.
merci : Il sera le premier à remercier ses coéquipiers, et il aura raison.`,
  soutenir: `
soutien : {j} a toute ma confiance. Il jouera, il marquera les esprits, et vous m'en reparlerez.
critique : {j} sait qu'il doit faire mieux. Je le lui ai dit, il n'est pas surpris.
calme : Un joueur traverse des périodes. On ne le juge pas sur quelques semaines.
analyse : On ne voit pas toujours le travail qu'il fait sans le ballon. Moi, je le vois.
ferme : Personne n'a une place garantie. Ni lui, ni un autre.
assume : Je ne l'ai pas mis dans les meilleures conditions. C'est à moi de l'aider.
prudence : Nous en parlons ensemble. Le reste ne regarde que nous.
humour : Le jour où il débloquera son compteur, je vous offre le café.
pique : On juge toujours vite ici. Il n'a pas désappris son métier.`,
  jeune: `
prudence : Il a encore tout à apprendre. Protégeons-le, vous comme moi.
soutien : Il n'est pas là par hasard. Il a gagné sa place à l'entraînement.
ambition : Chez nous, l'âge ne compte pas. Quand on est bon, on joue.
analyse : Ce qui me frappe, c'est son calme. À cet âge, c'est rare.
ferme : Il aura d'autres occasions s'il garde les pieds sur terre.
merci : Il faut féliciter les éducateurs du centre et ceux qui l'ont accompagné.
humour : Quand j'avais son âge, je portais les ballons. Lui, il les met au fond.
emotion : Voir un jeune réussir ses débuts, c'est la plus belle partie de mon métier.`,
  blessure: `
calme : Le staff médical suit l'évolution chaque jour. Nous ne prendrons aucun risque.
soutien : Nous pensons d'abord à {j}. Il sait que nous l'attendrons.
ambition : C'est une occasion pour un autre. Le groupe est fait pour cela.
prudence : Je ne donnerai pas de date. Trop de retours ratés commencent par une date.
analyse : Nous devrons nous organiser autrement. J'ai déjà quelques idées.
critique : L'enchaînement des matchs finit toujours par se payer. Il faudra en parler un jour.
ferme : Je n'utiliserai pas cette absence comme une excuse.
emotion : C'est un coup dur pour lui et pour nous. Le vestiaire était silencieux.`,
  infirmerie: `
ferme : Onze joueurs suffisent pour commencer un match. Je ne me plaindrai pas.
analyse : Nous adaptons les charges d'entraînement. Certaines séances ont été allégées.
ambition : Les absents ont ouvert des portes. À ceux qui entrent de les garder ouvertes.
critique : À ce rythme, tous les effectifs souffrent. Les joueurs ne sont pas des machines.
calme : Toutes les équipes passent par là dans une saison. Notre tour est arrivé.
humour : Je connais maintenant le prénom de tous les kinés de la ville.
assume : Je dois peut-être faire tourner davantage. C'est une leçon pour moi.
soutien : Ceux qui jouent se battent aussi pour ceux qui sont en tribune.`,
  rouge: `
assume : Nous finissons à dix, et cela commence par la façon dont j'ai préparé ce match.
critique : {j} nous a laissés à dix. Il le sait, et il s'est excusé.
soutien : C'est un excès d'engagement, pas de la méchanceté. Je préfère cela à l'indifférence.
calme : Le carton est là, on ne va pas le refaire. Il purgera et il reviendra.
ferme : Ce genre de geste nous coûte cher. Il y aura une suite en interne.
prudence : Je veux revoir l'action avant de vous répondre.
analyse : À dix, nous avons dû défendre plus bas. Toute la rencontre a changé.
evasif : Vous l'avez vu comme moi. Je n'ajouterai rien.`,
  penalty: `
soutien : {j} a eu le courage de le tirer. Il tirera le prochain s'il le veut.
calme : Les plus grands en ont manqué. On n'en fera pas une affaire.
critique : Dans un match serré, ce sont des occasions qu'il faut convertir.
analyse : Nous avions étudié le gardien. Lui aussi nous avait étudiés.
assume : C'est moi qui désigne les tireurs. La critique est pour moi.
humour : Depuis mon banc, je les mets tous au fond. C'est plus facile d'ici.
ferme : La hiérarchie des tireurs sera revue cette semaine.
prudence : Laissez-lui la soirée. Nous en parlerons demain, tranquillement.`,
  mecontent: `
calme : {j} veut jouer, c'est normal. Un joueur content sur le banc m'inquiéterait.
soutien : Il aura du temps de jeu. Il le mérite par son attitude.
ferme : Je choisis l'équipe pour gagner, pas pour faire plaisir.
analyse : À son poste, la concurrence est forte. Il doit être prêt le jour où je l'appelle.
assume : Je lui avais parlé d'un rôle plus important. Je n'ai pas encore tenu parole.
critique : S'il a quelque chose à dire, ma porte est ouverte. Les journaux ne remplacent pas une conversation.
evasif : Cela se règle entre lui et moi.
prudence : La saison est longue. Dans trois mois, vous me demanderez peut-être s'il ne joue pas trop.`,
  honneur: `
soutien : C'est mérité. {j} travaille pour cela depuis des années.
merci : Une récompense individuelle se gagne à onze. Il est le premier à le dire.
calme : C'est une belle ligne sur son parcours. Nous préférons les trophées que l'on soulève ensemble.
ambition : J'espère que cela lui donnera envie d'en gagner d'autres, avec nous.
humour : Il va devoir payer le repas à tout le vestiaire.
emotion : Je suis fier d'avoir pu l'accompagner jusque-là.
ferme : Je le féliciterai ce soir. Demain matin, il s'entraîne à neuf heures.
prudence : Les honneurs passent vite. Il a les épaules pour le comprendre.`,
  groupe: `
calme : Le groupe vit bien. Il y a des discussions, comme dans toutes les familles.
ferme : Il y a des règles, elles valent pour tout le monde. Quand on les oublie, je les rappelle.
soutien : J'ai la chance d'avoir des hommes responsables. Les cadres font beaucoup.
analyse : Un vestiaire se construit à l'entraînement, dans les petites choses que vous ne voyez pas.
critique : J'attends davantage de certains. Ils savent de qui je parle.
evasif : Ce qui se passe dans le vestiaire reste dans le vestiaire.
humour : Le plus gros désaccord de la semaine portait sur la musique. J'ai perdu le vote.
ambition : Un groupe se soude quand il gagne ensemble. Nous allons continuer dans cette voie.`,
  /* ---------- Compétitions ---------- */
  course: `
ambition : Nous sommes là pour gagner cette course, pas pour y participer.
calme : Le classement se lit à la fin. D'ici là, je regarde notre jeu.
prudence : D'autres ont plus d'expérience que nous à ce niveau. Restons humbles.
analyse : Tout se jouera sur la régularité. Une mauvaise semaine peut coûter une saison.
pique : La pression ? Demandez plutôt à ceux qui avaient promis d'être devant nous.
soutien : Mes joueurs ont prouvé qu'ils supportaient la pression. Je ne suis pas inquiet.
ferme : Il reste des matchs, je veux tous les gagner. C'est aussi simple que cela.
humour : J'ai interdit les calculettes au centre d'entraînement.
emotion : On travaille toute une vie pour vivre des fins de saison comme celle-ci.`,
  maintien: `
ferme : Nous allons nous sauver. Je ne prépare rien d'autre.
assume : Si nous sommes à cette place, c'est que je n'ai pas assez bien fait mon travail.
soutien : Ces joueurs aiment ce maillot. Ils se battront jusqu'à la dernière minute.
analyse : Il faut prendre des points à domicile et cesser d'offrir des buts. Le reste suivra.
calme : La panique n'a jamais sauvé un club. On travaille, on avance.
merci : Nous avons besoin de tout le monde, à commencer par nos supporters.
critique : Il faut regarder le classement et comprendre où nous sommes. Certains n'ont pas encore compris.
emotion : Je ne dors pas beaucoup, je l'avoue. Ce club mérite mieux que cette place.`,
  adversaire: `
analyse : [Leur bloc est compact et ils sortent vite|Ils aiment avoir le ballon et attirer la pression]. Nous avons préparé deux ou trois réponses.
prudence : C'est une bonne équipe. Celui qui croit ce match facile va souffrir.
ambition : Nous respectons {adv}, mais nous jouons pour gagner.
calme : On les a étudiés, comme tous les autres. Maintenant, place au jeu.
ferme : Je m'intéresse surtout à ce que nous allons faire, nous.
pique : Ils parlent beaucoup avant les matchs. Nous, nous préférons répondre pendant.
humour : Vous voulez aussi ma composition ? Je vous la donne juste après le coup d'envoi.
soutien : J'ai pleine confiance en mes joueurs pour un rendez-vous comme celui-ci.`,
  derby: `
emotion : Un derby ne se joue pas, il se vit. Toute la ville en parle depuis des jours.
calme : Trois points, comme les autres. C'est l'ambiance qui change, pas le règlement.
ambition : Nous voulons que nos supporters aillent travailler fiers lundi matin.
prudence : Il faudra garder la tête froide. Ces matchs se perdent souvent sur un excès.
ferme : Dans un derby, je n'ai pas besoin de motiver mes joueurs. Je dois les tenir.
pique : Une rivalité, c'est quand les deux camps gagnent parfois. À nous de le rappeler.
merci : Je pense à ceux qui attendent ce match toute l'année. Nous jouons aussi pour eux.
analyse : Les duels du milieu décident souvent de ces rencontres. Nous l'avons beaucoup travaillé.`,
  grandMatch: `
emotion : C'est pour ces matchs que l'on commence le football, enfant.
calme : On prépare ce rendez-vous comme les autres. Changer ses habitudes, c'est déjà douter.
ambition : On ne vient pas pour bien figurer. On vient pour gagner.
prudence : À ce stade, les détails décident. Il faudra être concentré du début à la fin.
analyse : Le premier quart d'heure donnera le ton. Nous savons ce que nous voulons en faire.
soutien : Les joueurs ont gagné le droit d'être là. Je veux qu'ils en profitent.
humour : J'ai bien essayé de dormir. J'ai compté les corners.
ferme : La peur ne sert à rien. L'exigence, si.
merci : Nous allons porter les couleurs de tout un club. C'est une chance.`,
  tour: `
calme : Le travail est fait. Nous attendons le prochain adversaire avec respect.
ambition : Nous sommes encore en lice et nous voulons aller au bout.
prudence : Rien n'est gagné. Un tour passé ne garantit pas le suivant.
soutien : Les joueurs ont su souffrir ensemble. C'est ainsi que l'on passe des tours.
merci : Le public nous a donné ce supplément de force dont on a besoin en coupe.
analyse : Nous avons su lire les temps faibles. En match couperet, c'est la clé.
emotion : Voir la joie du vestiaire, cela n'a pas de prix.
humour : Je préfère ne pas regarder le tirage. La dernière fois, j'en ai perdu l'appétit.`,
  elimination: `
assume : J'avais les choix en main. Cette élimination est d'abord la mienne.
calme : L'aventure s'arrête, la saison continue. Il faut tourner la page vite.
critique : Quand on veut aller loin, on ne sort pas de cette façon.
soutien : Ils ont tout donné. Je ne leur reprocherai pas d'avoir essayé.
analyse : Tout s'est joué sur une période où nous avons cessé de jouer. C'est cruel, mais logique.
merci : Pardon à ceux qui ont fait le déplacement. Ils méritaient mieux.
ambition : Nous reviendrons l'an prochain, avec cette expérience en plus.
ferme : Je n'accepte pas cette sortie. Nous en tirerons des conséquences.`,
  titre: `
emotion : Je pense à ma famille, à mon staff, à tous ceux que l'on ne voit jamais. C'est immense.
merci : Ce trophée appartient aux joueurs et aux supporters. Moi, je l'ai seulement attendu avec eux.
ambition : Le plus beau titre est le prochain. Ce soir on fête, demain on y pense.
soutien : Ce groupe est entré dans l'histoire du club. Personne ne pourra le lui enlever.
humour : Je vais dormir avec. Ma famille est prévenue.
calme : C'est la récompense d'un travail discret. J'en suis simplement heureux.
analyse : Nous avons gagné par la régularité. Peu d'équipes ont su rester à ce niveau si longtemps.
pique : Certains avaient déjà rangé notre saison dans un tiroir. Ils peuvent le rouvrir.`,
  montee: `
emotion : Je n'oublierai jamais cette soirée. Tout un club se relève.
merci : C'est la victoire de tous, du vestiaire jusqu'à la billetterie.
ambition : Monter n'est qu'une étape. Nous voulons nous installer là-haut.
prudence : Il faudra grandir vite. Le niveau supérieur ne nous attendra pas.
soutien : Les joueurs ont répondu présent à chaque moment difficile.
calme : Fêtons-le comme il faut. Les questions viendront bien assez tôt.
analyse : Notre force a été de ne jamais perdre deux fois de la même manière.`,
  descente: `
assume : C'est un échec, et c'est le mien.
emotion : Je pense à ceux qui pleurent ce soir dans les tribunes. J'ai mal pour eux.
ferme : Ce club remontera. Il est plus grand que cette saison.
critique : On ne descend pas par malchance. Nous devons tous nous regarder en face.
calme : Il faudra reconstruire avec calme, sans chercher de coupables faciles.
soutien : Les joueurs portent une peine immense. Je leur demande de la transformer en force.
merci : Merci à ceux qui ont chanté jusqu'au bout. Nous vous devons une revanche.
evasif : Ce soir, je n'ai pas les mots. Pardonnez-moi.`,
  /* ---------- Marché ---------- */
  recrue: `
ambition : {j} vient pour nous faire franchir un cap. Il le sait et il en a envie.
prudence : Laissons-lui le temps de découvrir ses partenaires et la ville.
analyse : Il apporte un profil que nous n'avions pas. Nous l'avons suivi avec attention.
calme : C'est une bonne nouvelle, rien de plus. Il devra gagner sa place.
merci : La direction a fait ce qu'il fallait pour que ce dossier aboutisse.
soutien : Le vestiaire l'a très bien accueilli. Il a déjà trouvé sa chaise.
humour : Il m'a demandé s'il pleuvait souvent ici. J'ai changé de sujet.
ferme : Le prix ne joue pas au football. Je le jugerai sur le terrain.`,
  depart: `
merci : {j} a beaucoup donné à ce club. Je lui souhaite le meilleur.
calme : Un joueur part, un autre se révèle. C'est la vie d'un club.
critique : J'aurais préféré le garder. Je l'ai dit à ceux qui devaient l'entendre.
ambition : Nous serons plus forts autrement. J'en suis convaincu.
analyse : Son départ nous oblige à répartir les responsabilités. Ce n'est pas forcément un mal.
ferme : Personne n'est plus grand que le club.
emotion : On s'attache aux hommes. Ce matin, son casier vide m'a fait quelque chose.
prudence : L'offre était difficile à refuser. Le club a pensé à son avenir.`,
  offre: `
ferme : {j} n'est pas à vendre. La réponse sera la même demain.
calme : Quand on a de bons joueurs, on reçoit des appels. C'est plutôt bon signe.
prudence : Dans le football, il ne faut jamais dire jamais. Mais je compte sur lui.
analyse : Tout dépend de l'équilibre : ce que nous perdons, ce que nous pouvons construire.
soutien : Il est heureux chez nous et il compte beaucoup pour l'équipe.
evasif : Je laisse ces dossiers à la direction sportive.
pique : Si certains veulent nos joueurs, qu'ils commencent par nous battre.
ambition : On ne construit pas une grande équipe en vendant ses meilleurs éléments.`,
  rumeur: `
evasif : Je ne commente pas les rumeurs. Vous auriez trop de pages à remplir.
calme : Il s'entraîne bien, il est concentré. C'est la seule information que j'ai pour vous.
ferme : Tant qu'il porte notre maillot, je ne veux entendre parler de rien d'autre.
prudence : Le marché fait du bruit. Nous parlerons quand il y aura quelque chose à dire.
humour : J'apprends beaucoup de choses sur mon équipe en vous lisant.
soutien : Il sait ce que je pense de lui. Cela vaut mieux que les bruits de couloir.
critique : Ces histoires fatiguent tout le monde, le joueur le premier.
analyse : Chaque période de marché amène ces questions. Nous avons appris à les isoler du terrain.`,
  contrat: `
calme : Nous parlons avec {j}. Ces choses se font dans le calme.
ambition : Je veux construire avec lui. Il connaît ma position.
evasif : Un contrat se discute dans un bureau, pas devant des micros.
ferme : Le club fera une proposition juste. Ensuite, chacun prendra ses responsabilités.
soutien : Son implication est totale, quel que soit le temps qu'il reste sur son contrat.
prudence : Il faut trouver un accord bon pour lui et bon pour le club.
analyse : À son âge et à son niveau, la durée compte autant que le salaire.
critique : Ces dossiers auraient dû être réglés plus tôt.`,
  pret: `
analyse : Un prêt, c'est du temps de jeu. Il en avait besoin pour avancer.
soutien : Nous le suivrons chaque semaine. Il reste un joueur du club.
prudence : Nous verrons au bout de quelques mois. Rien n'est écrit.
calme : Tout le monde y gagne : lui, eux et nous.
ambition : S'il joue comme je l'espère, il reviendra avec d'autres arguments.
ferme : La porte n'est pas fermée, mais il devra la pousser lui-même.
humour : Je lui ai laissé mon numéro. J'espère qu'il ne me demandera pas la composition.`,
  marche: `
calme : Je travaille avec l'effectif que j'ai, et il me plaît.
ambition : S'il y a une occasion de grandir, nous la saisirons.
analyse : Nous savons où nous sommes un peu courts. Le profil compte plus que le nom.
prudence : Une mauvaise recrue coûte plus cher qu'une place vide.
critique : J'espère que les choses vont bouger. Le temps passe vite.
evasif : Vous ne pensez tout de même pas que je vais vous donner la liste ?
ferme : Personne n'arrivera juste pour faire plaisir à la presse.
merci : La cellule de recrutement fait un travail énorme, souvent la nuit.`,
  /* ---------- Banc ---------- */
  tactique: `
analyse : Ce système nous permet de mieux occuper la largeur et de protéger l'axe.
calme : Un système n'est qu'un point de départ. Ce sont les distances entre joueurs qui comptent.
ferme : Je crois en ces idées. Je ne changerai pas au premier contretemps.
prudence : Nous nous adaptons à l'adversaire et aux forces du moment.
assume : J'ai pris un risque. Quand cela marche, on parle d'audace, sinon d'erreur.
humour : J'ai déplacé des aimants toute la nuit. Celui du gardien est tombé derrière l'armoire.
ambition : Je veux une équipe qui impose son jeu, partout et contre tout le monde.
soutien : Les joueurs ont compris très vite ce que je voulais. Le mérite leur revient.
evasif : Si je vous explique tout, l'adversaire nous remerciera.`,
  changement: `
analyse : L'adversaire fatiguait sur les côtés. Il fallait de la vitesse à cet endroit.
soutien : Ceux qui entrent n'ont pas la tâche facile. Ils ont été remarquables d'attention.
humour : Quand cela marche, je l'avais prévu. Quand cela rate, c'est l'idée de mon adjoint.
calme : J'ai seulement suivi ce que je voyais. Parfois, le banc a raison.
ferme : Je dis toujours aux remplaçants qu'ils finissent les matchs, et que la fin est décisive.
prudence : Il y a de la réussite là-dedans. N'en faisons pas du génie.
merci : Mon staff m'aide à lire la rencontre. Il faut partager ce mérite.`,
  choix: `
ferme : C'est mon choix, je l'assume et je n'ai pas à m'en justifier.
analyse : Le plan demandait un autre profil. Ce n'est pas un jugement sur ses qualités.
assume : Avec le recul, on peut en discuter. C'est moi qui tranche, donc c'est moi qui réponds.
calme : La saison est longue. Tout le monde aura besoin de souffler.
soutien : {j} l'a pris comme un professionnel. Il sera là au prochain rendez-vous.
prudence : Il y avait un peu de fatigue. Je n'ai pas voulu prendre de risque.
pique : Je note votre composition. Vous me donnerez aussi vos résultats.
evasif : Les raisons, il les connaît. Elles ne sortiront pas d'ici.`,
  confrere: `
soutien : Je pense à l'homme avant l'entraîneur. Ce sont des moments difficiles.
calme : Notre métier est ainsi fait. On signe en sachant que cela finira un jour.
critique : On demande de la patience aux entraîneurs, et on ne leur en donne aucune.
prudence : Je ne connais pas la situation de l'intérieur. Je me garderai de juger.
humour : Cela rappelle à chacun de garder ses cartons de déménagement.
ferme : Je m'occupe de mon club. C'est déjà beaucoup de travail.
analyse : Un changement de banc bouscule tout le monde pendant quelques semaines. Il faudra s'en méfier.
ambition : Cela ne change rien pour nous. Nous regardons devant.`,
  rivalite: `
calme : Je respecte son travail. Le reste, c'est du théâtre.
pique : Il parle beaucoup de moi. Je dois lui manquer.
analyse : Nos équipes ont des idées opposées. C'est ce qui rend ces matchs intéressants.
humour : Nous nous serrerons la main. Fort, peut-être.
ferme : Je n'ai rien à retirer de ce que j'ai dit.
prudence : Ce sont deux équipes qui s'affrontent, pas deux bancs.
assume : J'ai peut-être parlé trop vite, l'autre fois. Cela arrive.
soutien : Il fait du bon travail, il faut savoir le reconnaître.`,
  ancienClub: `
emotion : J'ai laissé là-bas des gens que j'aime. Bien sûr que c'est un match à part.
calme : J'y ai de bons souvenirs. Pendant le match, je n'y penserai pas.
merci : Ce club m'a donné ma chance. Je ne l'oublierai pas.
ferme : Je suis payé pour gagner avec mon équipe d'aujourd'hui.
pique : J'espère qu'ils ont gardé mes affiches de tactique. Elles sont encore valables.
humour : Je ferai attention à ne pas me tromper de banc.
ambition : Le plus bel hommage que je puisse leur rendre, c'est de bien jouer contre eux.
prudence : Ils me connaissent, je les connais. Cela s'annule.`,
  poste: `
ferme : J'ai un contrat et une équipe. Ma réponse tient en deux mots : je reste.
evasif : Je ne parlerai pas d'un autre club dans cette salle.
calme : C'est flatteur, mais mon esprit est ici.
prudence : Dans ce métier, personne ne sait de quoi demain sera fait.
ambition : J'ai encore beaucoup de choses à gagner ici.
humour : Mon téléphone sonne, surtout pour me vendre des fenêtres.
merci : Ce club m'a fait confiance. On ne tourne pas le dos à cela.
analyse : Une carrière se construit par étapes. Je ne brûle pas les miennes.`,
  formation: `
ambition : Notre centre doit fournir l'équipe première. C'est une question d'identité.
analyse : Un jeune ne progresse que s'il joue. Il faut accepter ses erreurs.
prudence : Nous n'allons pas brûler des garçons de dix-huit ans pour une belle histoire.
merci : Les éducateurs font un travail formidable avec très peu de lumière.
soutien : Plusieurs jeunes frappent à la porte. Je leur ferai une place.
calme : Ils s'entraînent avec nous et nous les suivons. Le reste viendra.
ferme : Je ne ferai pas de cadeau. Le maillot se mérite, à dix-huit ans comme à trente.
critique : On parle beaucoup des jeunes, mais on demande aussi des résultats immédiats. Il faut choisir.`,
  calendrier: `
critique : On joue trop. Tout le monde le dit et rien ne change.
calme : Le calendrier est le même pour tous. On s'organise.
analyse : La récupération devient la séance la plus importante de la semaine.
ferme : Celui qui se plaint du nombre de matchs n'a qu'à ne pas se qualifier.
soutien : Les joueurs sont admirables. Ils enchaînent sans rien dire.
prudence : Je vais faire tourner. Il faudra accepter des équipes différentes.
humour : Je connais mieux la chambre d'hôtel que ma propre cuisine.
assume : J'ai peut-être trop tiré sur certains. Je corrigerai cela.`,
  philosophie: `
analyse : Je regarde d'abord les espaces, puis le ballon. Tout part de là.
ambition : Je veux que l'on reconnaisse mon équipe sans voir les maillots.
calme : Le football est simple. C'est nous qui le compliquons.
humour : Ma philosophie ? Marquer un but de plus que l'autre. J'y ai longtemps réfléchi.
emotion : Je fais ce métier parce qu'il me rend vivant. Le jour où ce sera fini, j'arrêterai.
ferme : L'exigence d'abord. Le talent sans exigence ne m'intéresse pas.
merci : J'ai beaucoup appris des autres, et surtout de mes joueurs.
prudence : Je me méfie des grandes théories. Elles vieillissent mal.`,
  /* ---------- Mémoire et relances ---------- */
  rappelTenir: `
ferme : Je ne retire rien. Je pensais ces mots et je les pense encore.
assume : Je m'étais avancé. Il faut savoir le reconnaître.
calme : Vous avez bonne mémoire. Le chemin est plus long que prévu, voilà tout.
ambition : Laissez-nous finir. On fera les comptes au bout.
humour : Je devrais demander une copie de mes déclarations avant chaque conférence.
analyse : Le contexte a changé. Les blessures, le calendrier, les adversaires : tout cela compte.
pique : Vous rappelez surtout les phrases qui vous arrangent.`,
  rappelRaison: `
calme : Je n'ai pas besoin d'avoir raison. Je suis simplement content pour l'équipe.
humour : Notez la date. Cela n'arrive pas si souvent.
soutien : Ce sont les joueurs qui m'ont donné raison. Moi, je n'ai fait que parler.
ambition : Nous n'avons encore rien fini. Je vous donne rendez-vous plus tard.
pique : J'attends encore les excuses de quelques-uns ici.
prudence : Le football change vite. Dans un mois, vous me direz peut-être le contraire.
merci : Merci de le rappeler. C'est assez rare pour être souligné.`,
  promesse: `
assume : Je n'ai pas encore tenu parole, c'est vrai. Je n'ai pas oublié.
ferme : Une promesse est une promesse. Elle sera tenue.
analyse : Il faut le bon moment. Lancer quelqu'un au mauvais moment ne rend service à personne.
calme : La saison n'est pas finie. Jugez-moi à la fin.
prudence : J'ai parlé d'une intention, pas d'un calendrier.
evasif : Je préfère en parler avec les intéressés d'abord.`,
  suiteAssume: `
analyse : Nous allons revoir l'organisation et la préparation. Je commence par mon propre travail.
ferme : Dire que je suis responsable ne veut pas dire que je vais tout accepter.
calme : C'est ma façon de voir ce métier. Le reste se règle à l'entraînement.
soutien : Je protège mes joueurs, oui. C'est mon rôle.
critique : Chacun devra aussi prendre sa part. Je ne jouerai pas à leur place.
ambition : La meilleure façon d'assumer, c'est de gagner le prochain.
humour : Il faut bien que mon salaire serve à quelque chose.`,
  suiteCritique: `
ferme : Je l'ai dit en face avant de le dire ici. Personne n'est surpris.
assume : Le ton était peut-être dur. Le fond, je le maintiens.
soutien : On ne critique que ceux dont on attend beaucoup.
calme : Tout est déjà réglé. On n'en fera pas un feuilleton.
analyse : Je parle de faits de jeu, pas de personnes.
prudence : Ne sortez pas mes mots de leur contexte, s'il vous plaît.
pique : Vous me demandez d'être sincère, puis vous vous étonnez que je le sois.`,
  suiteEvasif: `
evasif : Vous pouvez la poser autrement, ma réponse ne changera pas.
calme : Je comprends votre travail. Comprenez que je garde certaines choses pour moi.
ferme : Question suivante.
humour : Vous êtes tenace. Vous auriez fait un bon milieu défensif.
assume : Très bien : oui, la situation me préoccupe et nous y travaillons.
analyse : Disons que plusieurs réponses sont possibles et que je n'ai pas encore choisi la mienne.
prudence : Si je vous répondais, je le regretterais demain.`,
  suiteAmbition: `
ambition : La pression, je préfère la créer que la subir.
calme : Je n'ai rien promis. J'ai dit ce que nous voulions.
ferme : Si l'on a peur de le dire, on ne le fera jamais.
prudence : C'est une ambition, pas une prédiction. La nuance compte.
soutien : Mes joueurs ont besoin d'entendre que je crois en eux.
humour : Si je me trompe, vous aurez un bel article. Si j'ai raison, moi j'aurai mieux.
assume : Si cela échoue, on viendra me voir, et ce sera normal.`,
  suitePique: `
humour : C'était une plaisanterie. Enfin, à moitié.
ferme : J'ai dit ce que j'avais à dire. Chacun le prendra comme il veut.
calme : N'en faites pas une affaire. J'ai du respect pour tout le monde.
pique : S'ils se sentent visés, c'est intéressant.
assume : J'aurais pu m'en passer. Je retire le ton, pas l'idée.
prudence : Je vous vois venir avec votre titre de demain. Restons au football.`,
  suiteSoutien: `
soutien : Je le dirais même si personne ne m'écoutait.
analyse : Je me fie à ce que je vois à l'entraînement, pas à ce qui s'écrit.
ferme : Mon soutien n'est pas un chèque en blanc. J'attends du retour.
calme : C'est normal de défendre ses joueurs. Eux me défendent sur le terrain.
humour : Ils me le rendent bien, surtout quand la séance du matin est annulée.
prudence : En public, je les protège. En privé, nous nous disons tout.`,
  suitePrudence: `
prudence : Je préfère décevoir une salle de presse que mentir à un vestiaire.
ambition : Vous voulez une phrase forte ? Nous voulons gagner tout ce qui se présente.
calme : La prudence n'empêche pas l'envie. Elle évite les bêtises.
humour : On me reproche parfois d'en dire trop. Je m'adapte.
ferme : Je vous dis ce que je pense. Que ce soit plat ne le rend pas faux.
analyse : Les chiffres disent des choses, mais il faut du temps pour les lire correctement.`,
  bilanAnnee: `
calme : Il y a eu de bons et de mauvais jours. Je garde le chemin parcouru ensemble.
analyse : Nous avons grandi dans le jeu. Il nous manque encore de la régularité.
assume : J'ai des regrets, et ils portent surtout sur mes propres décisions.
merci : Je retiens les visages dans les tribunes, les soirs où tout semblait possible.
ambition : Je suis déjà tourné vers la suite. Il y a mieux à faire.
soutien : Je suis fier de ces joueurs. Ils se sont accrochés toute la saison.
prudence : Laissez-moi quelques jours. On juge mal une saison le soir où elle se termine.
humour : Je retiens surtout que mes cheveux n'étaient pas gris au mois d'août.`,
  derbyApres: `
emotion : Quelle ambiance. On sort de ces matchs vidé, quel que soit le score.
calme : C'était intense, parfois brouillon. Un derby, en somme.
analyse : Ce match s'est décidé dans les duels, comme souvent.
merci : Nos supporters ont été à la hauteur de l'affiche.
soutien : Mes joueurs savaient ce que ce maillot demandait ce soir.
pique : Je laisse le banc d'en face vous donner sa version. Elle sera sans doute différente.
prudence : Que cela reste du football. C'est la plus belle façon de faire vivre une rivalité.
ferme : Dans ces matchs, je juge le comportement autant que le jeu.`,
  supportersPlus: `
emotion : Un public pareil, on n'a pas le droit de le décevoir.
merci : Ils nous suivent partout, par tous les temps. Nous leur devons beaucoup.
ambition : Qu'ils rêvent, c'est leur droit. À nous de courir pour que ces rêves durent.
prudence : Leur enthousiasme fait plaisir. Le mien attendra encore un peu.
calme : C'est un public qui connaît le football. Il sait quand une équipe se donne.
humour : Même mon boulanger me donne sa composition. Elle n'est pas mauvaise, d'ailleurs.
soutien : Ils portent les joueurs quand les jambes ne répondent plus.
ferme : Je leur demande une chose : pousser jusqu'à la dernière minute.`,
  tirs: `
calme : À cet instant, l'entraîneur ne peut plus rien. Il regarde, comme vous.
analyse : Cela se travaille. Le geste, la respiration, le chemin jusqu'au ballon.
soutien : Il faut du courage pour y aller. J'ai du respect pour chacun des tireurs.
humour : J'ai étudié avec soin mes chaussures. Elles ont besoin d'un cirage.
emotion : C'est cruel et magnifique. On ne s'y habitue jamais.
prudence : Je ne crois pas à la loterie, mais je ne crois pas non plus aux certitudes.
assume : C'est moi qui ai donné la liste. J'en portais la responsabilité.`,
  arrivee: `
ambition : J'ai vu un club qui voulait grandir. C'est exactement ce que je cherchais.
merci : Je remercie la direction pour sa confiance. Je vais travailler pour la mériter.
calme : Je découvre, j'écoute, j'observe. Les discours viendront après.
analyse : Il y a de la qualité ici. Il faut d'abord remettre de l'ordre et des repères.
prudence : Donnez-moi un peu de temps. On ne transforme pas une équipe en trois séances.
ferme : Tout le monde repart de zéro. Les places se gagnent à partir de maintenant.
humour : Je cherche encore les toilettes du centre d'entraînement. Pour la tactique, on verra demain.
soutien : J'ai rencontré des joueurs qui ont envie. C'est le plus important.`,
  confrereArrive: `
calme : Je lui souhaite la bienvenue. Ce sera un adversaire de plus à étudier.
soutien : C'est un bon choix. Il connaît son métier.
prudence : Attendons de voir. Il faut toujours du temps pour poser sa patte.
analyse : Un nouveau banc donne souvent un élan. Il faudra regarder ses premiers matchs de près.
humour : Je lui conseille d'acheter des bottes et un bon parapluie.
ferme : Je m'occupe de mon équipe. Il s'occupera très bien de la sienne.
pique : Qu'il profite des premiers jours. Après, ils nous joueront.
ambition : Plus il y a de bons entraîneurs, plus le championnat est relevé. Cela me plaît.`,
  record: `
calme : Il y pense sûrement, mais il pense d'abord à l'équipe.
soutien : {j} mérite ce qui lui arrive. Nous serons tous derrière lui.
prudence : N'en parlons pas trop. Ces choses viennent quand on ne les attend plus.
humour : On m'a interdit d'aborder le sujet au petit-déjeuner.
ambition : S'il y arrive, qu'il vise tout de suite plus haut.
ferme : Le collectif passe avant les chiffres. Il est le premier à le savoir.
analyse : Ces chiffres racontent surtout une régularité. C'est ce qui est le plus difficile.`,
  surListe: `
calme : Le club étudiera ce qui se présente. En attendant, il s'entraîne avec nous.
ferme : La décision est prise. Elle est sportive, pas personnelle.
prudence : Le marché dira ce qu'il en est. Rien n'oblige à conclure.
analyse : Il a besoin de jouer, et je ne peux pas le lui garantir ici.
assume : Je n'ai pas réussi à trouver la bonne place pour {j}. Je le regrette.
soutien : {j} reste irréprochable. S'il part, il partira la tête haute.
evasif : C'est une affaire entre le club et lui.`,
  signature: `
ambition : Nous voulons construire dans la durée, et {j} fait partie des fondations.
merci : Tout le monde a fait un pas vers l'autre. Je remercie la direction et le joueur.
calme : C'est une bonne chose de faite. Nous pouvons tous nous concentrer sur le terrain.
soutien : Il aurait pu écouter d'autres propositions. Son choix dit beaucoup de lui.
ferme : Un contrat ne donne pas une place. Il le sait très bien.
analyse : À son poste, trouver mieux aurait coûté très cher. C'est une décision sage.
humour : Il a signé avec mon stylo. Je ne l'ai pas revu depuis.`,
  suiteEmotion: `
emotion : Je suis comme je suis. Je n'ai jamais su faire semblant.
calme : L'émotion passe, le travail reste. Demain matin, je serai au terrain.
humour : C'est la poussière. Cette salle n'est jamais nettoyée.
analyse : Il faut la garder pour soi pendant le match. Après, on a le droit.
soutien : Mes joueurs ont besoin de voir un homme, pas une machine.
prudence : Je vais m'arrêter là, sinon vous en ferez votre première page.`,
  suiteFerme: `
calme : Pas du tout. Je réponds simplement comme je le pense.
ferme : Ce qui me contrarie, c'est de perdre du temps sur ce qui ne compte pas.
humour : C'est mon visage normal. Demandez à mes proches.
assume : Peut-être un peu. La semaine a été longue, excusez-moi.
analyse : Je suis exigeant avec tout le monde, à commencer par moi.
pique : Seulement quand on me la pose trois fois.
prudence : N'y voyez rien de plus que ce que j'ai dit.`,
  suiteCalme: `
calme : Oui. S'agiter n'a jamais fait gagner un match.
assume : Je dors mal, comme tous les entraîneurs. Je le cache mieux que d'autres.
humour : Venez voir mon bureau un soir de match. Vous changerez d'avis.
analyse : Mon rôle est de garder les idées claires quand les autres les perdent.
ferme : Ce que je ressens regarde mon staff. Vous, vous avez mon analyse.
ambition : Je suis serein parce que je sais où nous allons.
soutien : Quand on travaille avec un groupe comme celui-là, on peut l'être.`,
  conclusion: `
calme : Non, tout a été dit. Merci à vous et bonne fin de journée.
merci : Un mot pour nos supporters : restez avec nous, nous avons besoin de vous.
ambition : Oui : regardez bien cette équipe dans les prochaines semaines.
humour : Que quelqu'un éteigne la lumière en sortant. La direction surveille la facture.
soutien : Je voudrais saluer le travail de mon staff. On n'en parle jamais assez.
ferme : Que l'on nous juge sur le terrain, et seulement là.
emotion : Simplement que je mesure la chance de faire ce métier.`,
};
