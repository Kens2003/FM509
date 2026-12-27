/**
 * Suite de la bibliothèque : d'autres angles pour les sujets de questions.js, dans le même format. Chaque ligne est une
 * question différente, pas une reformulation : les variantes d'une même idée restent entre crochets. Aucun accès à la page.
 */
export const SUITE = {
  avantMatch: `
tactique > Voulez-vous le ballon contre {adv}, ou préférez-vous le lui laisser ?
adversaire > Avez-vous repéré un point faible chez {adv} ?
adversaire > Quel joueur {de:adv} aimeriez-vous neutraliser en premier ?
choix > Votre équipe de départ est-elle déjà décidée ?
choix > Y a-t-il un poste sur lequel vous hésitez encore ?
tactique > Combien de séances avez-vous consacrées aux coups de pied arrêtés ?
groupe > Avez-vous senti vos joueurs concentrés à l'entraînement cette semaine ?
objectif > Que faudra-t-il voir contre {adv} pour que vous soyez satisfait, quel que soit le score ?
calendrier > Pensez-vous déjà au match suivant au moment de choisir votre équipe ?
tactique > Si {adv} vous attend très bas, avez-vous un plan ?
tactique > Et si {adv} vient vous presser haut dès la première minute ?`,
  avantDerby: `
derby > Vos recrues mesurent-elles ce que représente un derby ici ?
derby > Faut-il jouer ce match avec le cœur ou avec la tête ?
choix > Les joueurs formés ici ont-ils un avantage quand il s'agit de choisir l'équipe d'un derby ?
grandMatch > Craignez-vous un carton rouge dans une ambiance pareille ?
derby > Gagner ce derby effacerait-il un mauvais mois ?
rivalite > Serrerez-vous la main de l'entraîneur {de:adv} avec plaisir ?`,
  avantFinale: `
tactique > Garde-t-on son système habituel pour une finale ?
choix > Un joueur qui vous a menés jusqu'ici peut-il rester sur le banc en finale ?
tirs > Avez-vous préparé une séance de tirs au but ?
supportersPlus > Que voulez-vous dire à ceux qui feront le déplacement ?
grandMatch > Qui, dans votre groupe, sait déjà ce qu'est une finale ?
objectif > Préférez-vous gagner une finale laide ou en perdre une belle ?`,
  avantDemi: `
tirs > Cette demi-finale peut aller jusqu'aux tirs au but. Y êtes-vous prêts ?
grandMatch > Vos joueurs pensent-ils déjà à la finale plutôt qu'à {adv} ?
choix > Prendriez-vous le risque d'aligner un joueur diminué dans un match pareil ?
supportersPlus > Le public peut-il faire basculer cette demi-finale ?`,
  avantDecisif: `
course > Regardez-vous les résultats des autres pendant votre match ?
calendrier > Il reste {n} rencontres. Avez-vous encore les jambes pour finir ?
choix > Est-ce le moment de ne compter que sur vos cadres ?
adversaire > {adv} joue-t-il plus libéré que vous ?
course > Avez-vous fait les calculs de points avec vos joueurs ?`,
  derniereJournee: `
choix > Allez-vous donner du temps de jeu à ceux qui en ont moins eu ?
supportersPlus > Quel au revoir voulez-vous offrir à votre public ?
bilanAnnee > Si vous pouviez rejouer un seul match de cette saison, lequel choisiriez-vous ?
marche > Certains de vos joueurs disputent-ils contre {adv} leur dernier match ici ?`,
  debutSaison: `
course > Qui voyez-vous champion à la fin de la saison ?
formation > Un jeune vous a-t-il surpris pendant la préparation ?
tactique > Avez-vous profité de l'été pour essayer autre chose ?
calendrier > Que pensez-vous de votre calendrier de début de saison ?
choix > La hiérarchie des gardiens est-elle fixée ?
direction > Vos dirigeants vous ont-ils demandé la même chose que l'an passé ?
supportersPlus > Avez-vous senti de l'impatience chez les supporters ?
groupe > Avez-vous choisi votre capitaine seul, ou avec le vestiaire ?`,
  victoire: `
tactique > Votre pressing a-t-il fonctionné comme prévu contre {adv} ?
changement > Vos remplaçants ont-ils apporté ce que vous attendiez ?
bilanPlus > Laquelle de vos deux mi-temps avez-vous préférée ?
eloge > Qui mérite d'être cité et ne le sera pas dans les journaux ?
bilanPlus > Avez-vous eu peur à un moment de la rencontre ?
calendrier > Laisserez-vous un jour de repos à vos joueurs après ce succès ?
adversaire > {adv} vous a-t-il posé les problèmes que vous attendiez ?
bilanPlus > Ce {score} reflète-t-il vraiment ce que l'on a vu ?`,
  defaite: `
changement > Vos changements sont-ils arrivés trop tard ?
cause > {adv} vous a-t-il surpris par son organisation ?
bilanMoins > Avez-vous parlé à vos joueurs tout de suite, ou attendrez-vous demain ?
cause > Est-ce une question de fatigue ou une question d'envie ?
choix > Certains joueurs ont-ils perdu leur place ce soir ?
bilanMoins > Y a-t-il malgré tout une chose à sauver de ce match ?
supporters > Avez-vous entendu la réaction du public à la fin ?
cause > Ce {score} est-il sévère ou mérité ?`,
  nul: `
bilanNul > Si l'on vous avait proposé ce {score} avant le match, l'auriez-vous pris ?
changement > Pourquoi avoir attendu pour faire entrer du sang neuf ?
bilanNul > Le partage des points arrange-t-il quelqu'un d'autre que vous ?
adversaire > {adv} était-il venu pour ne pas perdre ?
groupe > Vos joueurs étaient-ils frustrés en rentrant au vestiaire ?`,
  victoireLarge: `
choix > Avez-vous pensé à ménager vos cadres quand le score s'est creusé ?
tactique > Qu'est-ce qui a si bien marché contre {adv} ?
groupe > Vos remplaçants auront-ils envie d'en faire autant ?
bilanPlus > Avez-vous demandé à vos joueurs de continuer à attaquer ?`,
  defaiteLourde: `
tactique > Garderez-vous la même organisation après un tel score ?
groupe > Qui a pris la parole dans le vestiaire ?
choix > Combien de titulaires de ce soir joueront le prochain match ?
bilanMoins > Regarderez-vous ces images avec le groupe, ou préférez-vous tourner la page ?
direction > Vos dirigeants sont-ils venus vous voir après la rencontre ?`,
  remontee: `
groupe > Quels mots avez-vous trouvés à la pause ?
eloge > Qui a sonné la révolte sur le terrain ?
supportersPlus > Le public a-t-il joué un rôle dans ce retour ?`,
  avanceGachee: `
tactique > Avez-vous reculé par choix ou parce que {adv} vous y a obligés ?
cause > Est-ce la première fois que vous voyez votre équipe trembler ainsi ?
groupe > Vous manque-t-il un joueur capable de calmer le jeu ?`,
  egalisationTardive: `
tactique > Avez-vous tout jeté devant dans les dernières minutes ?
eloge > {j} était-il la personne que vous vouliez voir devant le but à cet instant ?`,
  victoireTardive: `
groupe > Que dit ce but tardif de l'état physique de votre équipe ?
tactique > Un point vous aurait-il suffi, avant ce but de la {min}e ?
adversaire > Avez-vous eu un mot pour {adv} après un tel dénouement ?`,
  defaiteTardive: `
tactique > Aviez-vous demandé à vos joueurs de garder le ballon ?
cause > Est-ce un problème de concentration en fin de match ?
supporters > Le public est parti en silence. Que ressent-on à ce moment-là ?`,
  serieVictoires: `
choix > Peut-on changer une équipe qui vient de gagner {n} fois de suite ?
calendrier > La fatigue peut-elle arrêter votre série avant vos adversaires ?
objectif > Cette série oblige-t-elle à parler plus fort de vos ambitions ?
seriePlus > Avez-vous un rituel que vous n'osez plus changer ?`,
  serieDefaites: `
groupe > Vos cadres sont-ils venus vous parler ?
choix > Allez-vous écarter des joueurs importants ?
marche > Avez-vous demandé des renforts ?
serieMoins > Qu'est-ce qui vous fait croire que le prochain match sera différent ?
direction > Sentez-vous encore vos dirigeants derrière vous après {n} revers ?`,
  sansVictoire: `
tactique > Faut-il revenir à un football plus simple pour gagner de nouveau ?
efficacite > Le problème se trouve-t-il devant le but ?
supporters > La patience du public s'use-t-elle ?
serieMoins > Qu'avez-vous changé à l'entraînement depuis le début de cette période ?`,
  invaincu: `
adversaire > Vos adversaires jouent-ils différemment contre une équipe qui ne perd plus ?
seriePlus > Un match nul de plus vous ferait-il plaisir ou vous agacerait-il ?
objectif > Rester invaincu est-il devenu un but en soi ?`,
  finSerie: `
groupe > Comment vos joueurs, qui avaient oublié la défaite, l'ont-ils prise ?
adversaire > {adv} a-t-il trouvé la clé que d'autres cherchaient ?`,
  finMauvaiseSerie: `
supportersPlus > Le public a tenu bon pendant cette période. Que lui dites-vous ?
objectif > Pouvez-vous de nouveau regarder vers le haut ?`,
  sansCadre: `
choix > Aviez-vous assez de joueurs offensifs au coup d'envoi ?
cause > Le dernier geste ou l'avant-dernière passe : où se trouve le problème ?`,
  tresOffensif: `
tactique > N'êtes-vous pas trop exposés quand vous attaquez autant ?
supportersPlus > Est-ce le jeu que vos supporters viennent voir ?`,
  domination: `
adversaire > Le gardien {de:adv} vous a-t-il volé le match ?
tactique > Fallait-il tirer moins, mais tirer mieux ?
bilanNul > Dominer sans gagner est-il plus frustrant que d'être dominé ?`,
  dominePourtant: `
eloge > À qui devez-vous d'abord ce résultat ?
bilanPlus > Assumez-vous une victoire qui ne plaira pas à tout le monde ?
tactique > Une équipe peut-elle gagner longtemps ainsi ?`,
  cageInviolee: `
eloge > Votre gardien mérite-t-il la moitié de ce résultat ?
tactique > Demandez-vous à vos attaquants de défendre autant que les autres ?`,
  cageSerie: `
groupe > Vos défenseurs comptent-ils ces matchs entre eux ?
eloge > Quel défenseur parle le plus sur le terrain ?`,
  festivalButs: `
adversaire > {adv} a-t-il accepté le même combat que vous ?
supportersPlus > {n} buts : le public a-t-il eu droit au match de l'année ?`,
  changementSysteme: `
groupe > Vos joueurs ont-ils demandé ce changement ?
tactique > Qui, dans votre équipe, profite le plus du {forme} ?
adversaire > Avez-vous changé pour gêner l'adversaire ou pour vous rassurer ?`,
  changementDecisif: `
choix > Pourquoi avoir gardé {j} sur le banc au départ ?
groupe > Un remplaçant qui marque réveille-t-il les autres ?`,
  choixControverse: `
groupe > {j} a-t-il compris votre décision ?
supporters > Les supporters attendaient {j}. Que leur dites-vous ?`,
  rougeNous: `
tactique > Comment réorganise-t-on son équipe après l'exclusion de {j} ?
soutenir > Avez-vous parlé à {j} depuis son carton ?
groupe > Votre équipe manque-t-elle de sang-froid ?`,
  rougeEux: `
tactique > Jouer à onze contre dix est-il plus facile, ou plus ennuyeux ?
rouge > Ce carton vous a-t-il paru juste ?`,
  derby: `
groupe > Vos joueurs les plus jeunes ont-ils été à la hauteur de l'événement ?
derbyApres > Avez-vous reconnu votre équipe dans cette ambiance ?`,
  derbyGagne: `
groupe > Combien de temps laissez-vous vos joueurs fêter un derby gagné ?
objectif > Un derby gagné peut-il lancer une saison ?
derbyApres > Avez-vous pensé à ceux qui n'ont jamais gagné ce match ?`,
  derbyPerdu: `
cause > Votre équipe a-t-elle été trop tendre dans les duels ?
groupe > Vos joueurs savent-ils ce que cette défaite représente dans la ville ?
avenir > Un derby perdu se paie-t-il plus cher pour un entraîneur ?`,
  finaleGagnee: `
supportersPlus > À qui dédiez-vous ce trophée ?
choix > Quel choix fait aujourd'hui vous rend le plus fier ?
direction > Ce titre renforce-t-il votre position dans le club ?`,
  finalePerdue: `
choix > Changeriez-vous quelque chose à votre équipe de départ ?
groupe > Comment relance-t-on un vestiaire après une finale perdue ?
supporters > Un mot pour ceux qui ont fait le voyage ?`,
  qualification: `
choix > Vos remplaçants ont-ils gagné des points dans cette épreuve ?
calendrier > Un tour de plus, ce sont des matchs de plus. Est-ce un problème ?
adversaire > {adv} vous a-t-il fait douter ?`,
  elimination: `
choix > Aviez-vous aligné votre meilleure équipe ?
calendrier > Un calendrier plus léger peut-il vous aider en championnat ?
supporters > Le public rêvait de cette épreuve. Comprenez-vous sa déception ?`,
  eliminationHumiliante: `
choix > Avez-vous sous-estimé {adv} au moment de choisir votre équipe ?
groupe > Vos joueurs se sont-ils excusés ?`,
  tirsAuBut: `
tirs > Comment choisit-on l'ordre des tireurs ?
eloge > Votre gardien avait-il étudié les tireurs {de:adv} ?
tirs > Un joueur a-t-il refusé de tirer ?`,
  enTete: `
adversaire > Quel poursuivant vous inquiète le plus ?
choix > La première place vous oblige-t-elle à moins faire tourner ?
groupe > Le classement est-il affiché dans votre vestiaire ?
seriePlus > Le plus dur est-il d'arriver en tête, ou d'y rester ?`,
  courseTitre: `
groupe > Votre groupe a-t-il l'expérience d'une fin de saison pareille ?
grandMatch > Sentez-vous la nervosité monter dans l'équipe ?
course > Préférez-vous jouer avant ou après vos concurrents ?
choix > À {ecart} de la tête, peut-on encore faire tourner ?`,
  courseEurope: `
groupe > Vos joueurs vous parlent-ils d'Europe ?
finances > Une qualification européenne changerait-elle les moyens du club ?
adversaire > Quel concurrent craignez-vous dans cette course ?`,
  maintien: `
groupe > Qui sont vos joueurs les plus solides dans ces moments-là ?
tactique > Faut-il jouer plus prudemment quand on lutte pour rester ?
marche > Vous faut-il des joueurs habitués à ce combat ?
direction > La direction vous a-t-elle parlé d'une éventuelle descente ?
maintien > Combien de points faudra-t-il pour se sauver ?`,
  surprise: `
adversaire > Les grands clubs vous regardent-ils autrement ?
marche > Craignez-vous que l'on vienne se servir dans votre effectif ?
direction > Avez-vous demandé à vos dirigeants de rester discrets ?`,
  deception: `
marche > Vos recrues ont-elles répondu à vos attentes ?
cause > Quelle est la première raison de ce classement ?
supporters > Les supporters attendaient mieux. Que leur promettez-vous ?`,
  titreChampion: `
groupe > Quel joueur vous a le plus aidé à tenir ce groupe toute la saison ?
titre > Quel a été le match le plus important de ce titre ?
supportersPlus > Comment allez-vous fêter cela avec le public ?
adversaire > Qui a été votre rival le plus coriace ?`,
  promotion: `
groupe > Vos joueurs ont-ils mesuré ce qu'ils viennent de faire ?
finances > Le club a-t-il les moyens de rester en haut ?
objectif > Le maintien sera-t-il votre seul objectif la saison prochaine ?`,
  relegation: `
marche > Combien de joueurs vont partir ?
cause > À quel moment la saison a-t-elle basculé ?
direction > Avez-vous déjà parlé de la suite avec vos dirigeants ?`,
  saisonHistorique: `
direction > Vos dirigeants vont-ils placer la barre plus haut ?
groupe > Ce groupe peut-il rester ensemble ?`,
  bilanSaison: `
formation > Quel jeune a le plus grandi cette saison ?
direction > Vos dirigeants ont-ils la même lecture que vous de cette {place} place ?
philosophie > Avez-vous pris une décision que vous regrettez ?
supportersPlus > Que retenez-vous de votre public cette année ?`,
  europe: `
adversaire > Quelle équipe rêvez-vous d'affronter en {comp} ?
choix > Réservez-vous certains joueurs pour la {comp} ?
grandMatch > Vos joueurs entendent-ils différemment la musique d'avant-match ?
finances > Les revenus de cette compétition comptent-ils dans vos choix ?`,
  triple: `
groupe > {j} a-t-il offert quelque chose aux autres pour fêter ses {n} buts ?
eloge > Lequel des buts de {j} vous a le plus plu ?`,
  double: `
eloge > Qu'avez-vous demandé à {j} avant le match ?
offre > Un tel soir fait-il monter le prix de {j} ?`,
  hommeDuMatch: `
eloge > {j} fait-il partie de ceux que l'on ne sort jamais ?
groupe > {j} aide-t-il aussi les autres dans le vestiaire ?`,
  passeur: `
eloge > {j} préfère-t-il donner ou marquer ?
tactique > Tout votre jeu doit-il passer par {j} ?`,
  gardienDecisif: `
tactique > Votre gardien a eu beaucoup de travail. Est-ce bon signe ?
offre > {j} attire-t-il l'attention de clubs plus grands ?`,
  mauvaisMatch: `
choix > Pourquoi avoir laissé {j} sur le terrain ?
soutenir > {j} joue-t-il à son meilleur poste ?`,
  csc: `
groupe > Comment les autres ont-ils entouré {j} ?
soutenir > {j} dormira-t-il cette nuit ?`,
  penaltyManque: `
choix > Aviez-vous désigné {j} pour tirer, ou l'a-t-il décidé seul ?
soutenir > Que dit-on à {j} dans un moment pareil ?`,
  buteurForme: `
tactique > Vos équipiers cherchent-ils {j} plus souvent qu'avant ?
offre > Combien demanderiez-vous pour {j} aujourd'hui ?
groupe > Le succès de {j} fait-il des jaloux ?`,
  attaquantPanne: `
groupe > {j} plaisante-t-il encore dans le vestiaire ?
soutenir > {j} travaille-t-il devant le but après les séances ?
marche > Regardez-vous déjà d'autres attaquants ?`,
  jeuneRevelation: `
offre > Avez-vous déjà reçu des appels pour {j} ?
contrat > Faut-il vite sécuriser l'avenir de {j} ?
groupe > Qui guide {j} dans le vestiaire ?`,
  retourBlessure: `
choix > {j} reprend-il directement sa place ?
eloge > Qu'est-ce qui vous a manqué sans {j} ?`,
  blessureGrave: `
soutenir > Avez-vous parlé à {j} depuis sa blessure ?
choix > Un jeune peut-il prendre la place de {j} ?`,
  infirmerie: `
calendrier > Le rythme des matchs explique-t-il ces {n} absences ?
choix > Devez-vous aligner des joueurs qui ne sont pas à leur poste ?
formation > Allez-vous appeler des jeunes pour compléter le groupe ?`,
  recordProche: `
tactique > Vos joueurs vont-ils chercher {j} pour l'aider à atteindre ce total ?
choix > Laisserez-vous {j} sur le terrain jusqu'au bout pour qu'il y arrive ?`,
  recompense: `
groupe > Comment le vestiaire a-t-il accueilli {j} après la cérémonie ?
eloge > Que peut encore améliorer {j} ?`,
  nomme: `
eloge > {j} joue-t-il la meilleure saison de sa carrière ?
groupe > Cette nomination change-t-elle le regard des autres sur {j} ?`,
  joueurMecontent: `
groupe > La situation de {j} pèse-t-elle sur les autres ?
choix > Qui {j} doit-il dépasser pour jouer ?
pret > Un prêt serait-il une bonne solution pour {j} ?`,
  plusieursMecontents: `
marche > Laisserez-vous partir ceux qui ne jouent pas ?
choix > Comment annoncez-vous à un joueur qu'il ne jouera pas ?`,
  cadre: `
contrat > Voyez-vous {j} finir sa carrière ici ?
jeune > {j} aide-t-il vos plus jeunes joueurs ?`,
  cadreConteste: `
choix > Pouvez-vous mettre {j} sur le banc sans casser l'équipe ?
supporters > Le public s'impatiente avec {j}. Le comprenez-vous ?`,
  recrue: `
groupe > Qui s'est occupé de {j} à son arrivée ?
tactique > {j} connaît-il déjà vos consignes ?
choix > Quand verra-t-on {j} titulaire ?`,
  recrueRecord: `
supportersPlus > Le public attend énormément de {j}. Le lui avez-vous dit ?
groupe > Ce prix change-t-il quelque chose dans le vestiaire ?`,
  presentation: `
recrue > Depuis combien de temps suiviez-vous {j} ?
choix > Avez-vous promis une place de titulaire à {j} ?
groupe > Qui va accompagner {j} pendant ses premières semaines ?
tactique > Où {j} sera-t-il le plus utile : avec ou sans le ballon ?
supportersPlus > Que peuvent attendre les supporters de {j} dès cette saison ?
recrue > Aviez-vous d'autres noms sur votre liste avant {j} ?`,
  presentationGroupe: `
tactique > Allez-vous changer votre organisation pour ces {n} joueurs ?
objectif > Avec {n} renforts, n'avez-vous plus d'excuse ?
recrue > Ces {n} joueurs se connaissaient-ils déjà ?`,
  presentationPret: `
choix > Un joueur prêté peut-il passer devant un joueur du club ?
recrue > Qu'est-ce qui a décidé {j} à venir chez vous ?
objectif > {j} vient-il pour aider ou pour se relancer ?`,
  optionPret: `
pret > Que doit montrer {j} pour que vous leviez l'option ?
direction > Cette décision pour {j} vous revient-elle, ou revient-elle à vos dirigeants ?`,
  ecarte: `
choix > Est-ce une sanction ou un choix sportif pour {j} ?
offre > {j} peut-il quitter le club après cela ?
formation > Que peuvent apprendre vos jeunes au contact de {j} ?
soutenir > La porte est-elle encore ouverte pour {j} ?`,
  jeunePromu: `
groupe > Comment les anciens ont-ils accueilli {j} ?
pret > Faut-il prêter {j} pour qu'il joue davantage ?
contrat > {j} aura-t-il bientôt un contrat à la hauteur de ses débuts ?`,
  buteurJeunes: `
jeune > Que manque-t-il à {j} pour jouer avec les professionnels ?
groupe > {j} s'entraîne-t-il parfois avec vous ?`,
  jeunesChampions: `
supportersPlus > Le public devrait-il venir voir jouer les jeunes ?
jeune > Lequel de ces champions verra-t-on bientôt en équipe première ?`,
  premiersPas: `
soutenir > Ce but libère-t-il {j} ?
groupe > Ses coéquipiers l'ont beaucoup entouré. Est-ce un bon signe pour {j} ?`,
  departStar: `
finances > Allez-vous pouvoir dépenser l'argent de cette vente ?
groupe > Le vestiaire était-il au courant du départ de {j} ?
direction > Est-ce vous, ou vos dirigeants, qui avez décidé de vendre {j} ?`,
  offreRefusee: `
finances > Existe-t-il un prix auquel vous diriez oui pour {j} ?
contrat > Ce refus sera-t-il suivi d'un meilleur contrat pour {j} ?`,
  interetConcurrent: `
depart > Avez-vous déjà pensé à un remplaçant pour {j} ?
contrat > Une prolongation de {j} réglerait-elle la question ?`,
  joueurListe: `
marche > Avez-vous reçu des appels pour {j} ?
groupe > {j} s'entraîne-t-il toujours avec la même envie ?`,
  negociation: `
finances > Votre dernière proposition pour {j} est-elle la bonne ?
recrue > Que vous apporterait {j} que vous n'avez pas déjà ?`,
  contratExpirant: `
offre > Vaut-il mieux vendre {j} maintenant que le perdre pour rien ?
direction > Vos dirigeants sont-ils prêts à faire un effort pour {j} ?`,
  prolongation: `
objectif > Que voulez-vous gagner avec {j} ?
signature > La négociation avec {j} a-t-elle été longue ?`,
  pretSortant: `
formation > {j} reviendra-t-il plus fort de {autre} ?
pret > Suivrez-vous les matchs de {j} avec {autre} ?`,
  pretEntrant: `
choix > {j} jouera-t-il dès le prochain match ?
pret > Pourriez-vous garder {j} au-delà de cette saison ?`,
  rumeur: `
offre > Avez-vous reçu une offre pour {j}, oui ou non ?
soutenir > {j} vous a-t-il parlé de ces bruits ?`,
  finMarche: `
finances > Vous reste-t-il de l'argent à dépenser ?
marche > Quel poste vous empêche de dormir à {n} jours de la fermeture ?
direction > Vos dirigeants vous ont-ils donné tout ce que vous demandiez ?`,
  pression: `
groupe > Vos joueurs jouent-ils encore pour vous ?
avenir > Avez-vous pensé à partir de vous-même ?
tactique > Changeriez-vous vos idées pour garder votre place ?`,
  sursis: `
groupe > Avez-vous parlé de ces {n} points à vos joueurs ?
avenir > Comment prépare-t-on un match quand on joue sa place ?`,
  confianceForte: `
direction > Allez-vous en profiter pour demander des moyens ?
contrat > Parle-t-on déjà de prolonger votre contrat ?`,
  rivalLicencie: `
confrere > Avez-vous envoyé un message à {coach} ?
confrere > Un entraîneur est-il toujours le premier coupable ?`,
  nouveauCoach: `
adversaire > L'arrivée de {coach} rend-elle {autre} plus dangereux ?
confrereArrive > Connaissez-vous bien le jeu {de:coach} ?`,
  rivalitePersonnelle: `
grandMatch > Ce face-à-face avec {coach} prend-il trop de place ?
tactique > Comment joue-t-on contre une équipe {de:coach} ?`,
  ancienClub: `
adversaire > Connaître {adv} de l'intérieur vous donne-t-il un avantage ?
ancienClub > Fêterez-vous un but contre {adv} ?`,
  offreEmploi: `
poste > Que faudrait-il pour que vous quittiez votre club ?
groupe > Vos joueurs vous ont-ils posé la question {de:autre} ?`,
  nouveauPoste: `
groupe > Quel groupe avez-vous trouvé en arrivant ?
marche > Avez-vous demandé des recrues avant de signer ?
formation > Connaissez-vous déjà les jeunes du club ?
tactique > Garderez-vous l'organisation de votre prédécesseur ?
objectif > Quel délai vous donnez-vous pour que l'on reconnaisse votre équipe ?`,
  financesDures: `
offre > Allez-vous devoir vendre un joueur important ?
formation > Les jeunes sont-ils la réponse à ces difficultés ?`,
  investissements: `
marche > Toutes ces recrues étaient-elles votre choix ?
supportersPlus > Le public a-t-il raison d'attendre un titre après {montant} dépensés ?`,
  formation: `
direction > Votre direction vous encourage-t-elle à lancer des jeunes ?
groupe > Des joueurs formés ici donnent-ils une âme à une équipe ?`,
  supportersHostiles: `
groupe > Vos joueurs souffrent-ils des sifflets ?
supporters > Êtes-vous prêt à rencontrer les supporters ?`,
  supportersHeureux: `
objectif > Tant d'amour vous oblige-t-il à gagner quelque chose ?
poste > Pourriez-vous quitter un public pareil ?`,
  fatigue: `
choix > Quels joueurs doivent souffler en premier ?
tactique > Pouvez-vous presser aussi haut avec des jambes lourdes ?`,
  calendrierCharge: `
groupe > Vos remplaçants attendent-ils ce genre de période avec impatience ?
tactique > Adaptez-vous votre jeu pour économiser vos joueurs ?`,
  objectifAtteint: `
poste > Est-ce le bon moment pour parler de votre avenir ?
groupe > Avez-vous marqué le coup avec vos joueurs ?`,
  objectifManque: `
direction > Avez-vous dû vous expliquer devant vos dirigeants ?
supporters > Les supporters vous en veulent-ils ?`,
  victoiresFortes: `
adversaire > {adv} reste-t-il au-dessus de vous, malgré ce résultat ?
objectif > Pouvez-vous refaire cela chaque semaine ?`,
  fauxPas: `
groupe > Aviez-vous averti vos joueurs avant ce match ?
course > Ces points perdus peuvent-ils coûter cher ?`,
  rappelAmbitionMal: `
objectif > Reverriez-vous aujourd'hui l'objectif annoncé le {quand} ?`,
  rappelAmbitionBien: `
objectif > Allez-vous maintenant annoncer plus haut encore ?`,
  rappelSoutienOui: `
eloge > Qu'avez-vous fait pour aider {j} à revenir ?`,
  rappelSoutienNon: `
choix > {j} garde-t-il sa place malgré tout ?`,
  rappelCritique: `
groupe > Un entraîneur peut-il critiquer un joueur en public sans abîmer le groupe ?`,
  rappelJeunes: `
jeune > Quel jeune est le plus proche de jouer ?`,
  rappelJeunesTenu: `
jeune > {j} mérite-t-il sa place, ou est-ce pour l'exemple ?`,
  vestiaire: `
groupe > Que faites-vous quand deux joueurs ne se parlent plus ?
groupe > Avez-vous des règles strictes dans le vestiaire ?
groupe > La musique dans le vestiaire, c'est vous ou les joueurs ?
choix > Expliquez-vous toujours vos choix à ceux qui restent sur le banc ?`,
  idees: `
philosophie > Quel match vous a donné envie de devenir entraîneur ?
tactique > Existe-t-il un système que vous ne jouerez jamais ?
philosophie > Vos idées ont-elles changé depuis vos débuts ?
tactique > Que travaillez-vous le plus à l'entraînement ?`,
  suite: `
tactique > Garderez-vous la même équipe contre {prochain} ?
choix > Des joueurs peuvent-ils revenir pour affronter {prochain} ?`,
  metier: `
philosophie > Que faites-vous quand vous ne pensez pas au football ?
philosophie > Un entraîneur est-il forcément seul ?
philosophie > Quel conseil donneriez-vous à un jeune entraîneur ?
direction > Avez-vous votre mot à dire sur les transferts ?`,
  arrivants: `
marche > Regardez-vous vous-même les joueurs que l'on vous propose ?
formation > À partir de quel âge un joueur est-il prêt ?`,
  cloture: `
conclusion > Que souhaitez-vous que l'on retienne de cette conférence ?
conclusion > Avons-nous oublié quelque chose d'important ?
conclusion > Voulez-vous saluer quelqu'un avant de partir ?
conclusion > Un message pour ceux qui vous suivent de loin ?
conclusion > Reste-t-il un sujet que vous vouliez aborder ?
conclusion > Voulez-vous revenir sur l'une de vos réponses ?
conclusion > Que diriez-vous à ceux qui n'ont écouté que la fin ?
conclusion > Votre dernier mot est-il pour le vestiaire ou pour le public ?`,
};
/** Relances : même principe, rangées par ton de la réponse précédente. */
export const RELANCES_SUITE = {
  assume: `
suiteAssume > Assumer en public, est-ce aussi une manière d'éteindre l'incendie ?`,
  critique: `
suiteCritique > Vos joueurs vont lire cela demain. Est-ce voulu ?
suiteCritique > Regrettez-vous déjà ces mots ?`,
  soutien: `
suiteSoutien > Défendriez-vous de la même façon un joueur qui ne travaille pas ?`,
  evasif: `
suiteEvasif > Vos supporters aimeraient une réponse. Que leur dites-vous ?
suiteEvasif > Préférez-vous que nous posions la question à quelqu'un d'autre ?`,
  ambition: `
suiteAmbition > N'est-ce pas un peu tôt pour parler ainsi ?`,
  pique: `
suitePique > La personne visée va sans doute répondre. Y êtes-vous prêt ?`,
  humour: `
suitePrudence > Vous faites sourire la salle. Est-ce une façon d'éviter le sujet ?
suitePrudence > Et si vous deviez répondre sans plaisanter ?`,
  prudence: `
suitePrudence > Vous choisissez chaque mot. Est-ce le club qui vous l'a demandé ?
suitePrudence > Dites-vous la même chose quand les micros sont éteints ?`,
  ferme: `
suiteFerme > Êtes-vous aussi direct avec vos joueurs ?
suiteFerme > Avons-nous touché un point sensible ?`,
  emotion: `
suiteEmotion > Vos joueurs vous voient-ils parfois ainsi ?
suiteEmotion > Avez-vous besoin d'un moment ?`,
  analyse: `
tactique > Vos joueurs comprennent-ils tout de suite ce que vous leur expliquez là ?
tactique > Et si l'adversaire a fait la même lecture que vous ?`,
  merci: `
groupe > Et vous, quelle est votre part dans tout cela ?
groupe > Le dites-vous assez souvent à ceux que vous remerciez ?`,
  calme: `
suiteCalme > Ce calme, l'avez-vous toujours eu ?
suiteCalme > Vos joueurs sont-ils aussi tranquilles que vous ?`,
};
