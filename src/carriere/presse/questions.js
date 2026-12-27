/**
 * Questions des journalistes, rangées par sujet. Un sujet correspond à un fait détecté dans la carrière (faits.js) ;
 * sans ce fait, ses questions n'existent pas. Une ligne : `registre > question`, avec le registre des réponses
 * (reponses.js). `[a|b]` : formulations au choix. `{adv}`, `{j}`, `{de:adv}`, `{n}`… : faits. Pour enrichir : ajouter une
 * ligne. L'identifiant d'une question vient de son texte, pas de sa place. Aucun accès à la page.
 */
/** `theme` oriente le choix du journaliste. `signe` : ambiance, pour enchaîner (1 bonne, -1 mauvaise, 0 neutre). */
const s = (theme, signe, texte) => ({ theme, signe, texte });

export const SUJETS = {
  /* ---------- Avant un match ---------- */
  avantMatch: s(
    'terrain',
    0,
    `
adversaire > [Comment abordez-vous|Dans quel état d'esprit abordez-vous] ce match [face à|contre] {adv} ?
adversaire > Qu'est-ce qui vous [inquiète|frappe|impressionne] le plus chez {adv} ?
adversaire > {adv} est {placeAdv} du championnat. [Cela change-t-il votre préparation ?|En tenez-vous compte ?]
tactique > [Allez-vous adapter votre système à|Faut-il s'attendre à une surprise tactique contre] {adv} ?
adversaire > [Où ce match peut-il se gagner ?|Quelle sera la clé de la rencontre ?]
objectif > [Un nul contre {adv} serait-il un bon résultat ?|Signez-vous pour un point avant de jouer ?]`,
  ),
  avantDerby: s(
    'emotion',
    0,
    `
derby > [Que représente|Que signifie] ce derby [pour vous|à vos yeux] ?
derby > [Avez-vous dû calmer vos joueurs cette semaine ?|Comment tient-on un groupe avant un match pareil ?]
derby > {adv} arrive. [Est-ce un match comme un autre ?|Peut-on vraiment dire que c'est un match comme un autre ?]
supportersPlus > [Quel message adressez-vous à vos supporters|Qu'attendez-vous du public] avant ce derby ?
rivalite > [Cette rivalité vous touche-t-elle personnellement ?|Vivez-vous cette rivalité comme vos supporters ?]`,
  ),
  avantFinale: s(
    'emotion',
    0,
    `
grandMatch > [Une finale, cela se prépare-t-il|Prépare-t-on une finale] comme un match ordinaire ?
grandMatch > [Que direz-vous|Que dit-on] à ses joueurs quelques minutes avant une finale ?
grandMatch > Vous êtes à un match d'un trophée. [Y pensez-vous la nuit ?|Mesurez-vous ce que cela représente ?]
adversaire > [Qui est le favori de cette finale|Voyez-vous un favori] entre vous et {adv} ?
objectif > Une saison sans ce trophée serait-elle [une déception|un échec] ?`,
  ),
  avantDemi: s(
    'emotion',
    0,
    `
grandMatch > [Vous voilà|Vous êtes] à une marche de la finale. [Le groupe en rêve-t-il ?|Comment garder les pieds sur terre ?]
grandMatch > [Craignez-vous le poids de l'enjeu ?|La demi-finale est-elle plus dure à jouer que la finale ?]
adversaire > Que craignez-vous le plus chez {adv} dans une demi-finale ?
tactique > [Jouerez-vous ce match avec prudence ?|Est-ce un match où l'on attaque ou un match où l'on attend ?]`,
  ),
  avantDecisif: s(
    'competition',
    0,
    `
course > Il reste {n} matchs et chaque point compte. [Le sentez-vous dans le vestiaire ?|Qu'est-ce que cela change au quotidien ?]
course > [Ce match contre {adv} peut-il décider de votre saison ?|Est-ce le match le plus important de votre saison ?]
grandMatch > [Comment dort-on avant une rencontre pareille ?|Comment protège-t-on ses joueurs de la pression ?]
objectif > Quel serait [pour vous|à vos yeux] un bon résultat, ni plus ni moins ?`,
  ),
  derniereJournee: s(
    'competition',
    0,
    `
bilanAnnee > C'est la dernière journée. [Quel regard portez-vous sur le chemin parcouru ?|Quel mot résume cette saison ?]
groupe > [Avez-vous déjà commencé à parler de la saison prochaine avec le groupe ?|Vos joueurs ont-ils encore la tête au football ?]
grandMatch > [Que reste-t-il à aller chercher contre {adv} ?|Que demandez-vous à vos joueurs pour ce dernier match ?]
philosophie > [Qu'avez-vous appris cette saison ?|En quoi cette saison vous a-t-elle changé comme entraîneur ?]`,
  ),
  debutSaison: s(
    'competition',
    0,
    `
objectif > La saison commence. [Où voulez-vous voir {club} au printemps ?|Quel objectif avez-vous donné à vos joueurs ?]
groupe > [Dans quel état avez-vous trouvé le groupe à la reprise ?|Êtes-vous satisfait de la préparation ?]
tactique > [Quel football voulez-vous montrer cette saison ?|À quoi reconnaîtra-t-on votre équipe cette année ?]
objectif > [Que promettez-vous à vos supporters pour cette saison ?|Qu'ont le droit d'attendre vos supporters ?]
marche > [Votre effectif est-il complet ?|Avez-vous l'équipe que vous vouliez ?]`,
  ),
  /* ---------- Résultat ---------- */
  victoire: s(
    'resultat',
    1,
    `
bilanPlus > [Que retenez-vous de|Que gardez-vous de] cette victoire [contre|face à] {adv} ?
bilanPlus > {score} contre {adv}. [Est-ce le match que vous vouliez voir ?|Votre équipe a-t-elle fait ce que vous lui demandiez ?]
tactique > [Qu'est-ce qui a fait la différence ?|À quel moment avez-vous senti que le match basculait de votre côté ?]
bilanPlus > Vous gagnez, mais [tout était-il parfait ?|avez-vous vu des choses à corriger ?]
objectif > [Cette victoire change-t-elle votre regard sur la suite ?|Ce succès vous fait-il voir plus loin ?]
groupe > [Que se disait-on dans le vestiaire après la rencontre ?|Quelle était l'ambiance dans le vestiaire ?]`,
  ),
  defaite: s(
    'resultat',
    -1,
    `
bilanMoins > [Comment expliquez-vous|Que dites-vous de] cette défaite [contre|face à] {adv} ?
cause > {score}. [Que s'est-il passé ?|Qu'est-ce qui n'a pas fonctionné ?]
cause > [À quel moment ce match vous a-t-il échappé ?|Avez-vous senti venir cette défaite ?]
bilanMoins > [Êtes-vous en colère ce soir ?|Ressentez-vous plus de colère ou plus de tristesse ?]
tactique > [Referiez-vous les mêmes choix ?|Votre plan de jeu était-il le bon ?]
groupe > [Qu'avez-vous dit à vos joueurs après la rencontre ?|Comment avez-vous retrouvé le vestiaire ?]`,
  ),
  nul: s(
    'resultat',
    0,
    `
bilanNul > [Un point gagné ou deux points perdus ?|Ce nul contre {adv} vous satisfait-il ?]
bilanNul > {score} contre {adv}. [Méritiez-vous mieux ?|Est-ce un résultat logique ?]
efficacite > [Que vous a-t-il manqué pour gagner ?|Qu'est-ce qui vous a empêché de prendre l'avantage ?]
tactique > [Avez-vous hésité à prendre plus de risques ?|Pourquoi ne pas avoir tout tenté en fin de match ?]`,
  ),
  victoireLarge: s(
    'resultat',
    1,
    `
bilanPlus > {n} buts d'écart. [Est-ce votre match le plus abouti ?|Vous attendiez-vous à une telle soirée ?]
objectif > [Cette victoire change-t-elle vos ambitions ?|Après un match pareil, peut-on encore cacher ses ambitions ?]
adversaire > [Avez-vous eu de la peine pour {adv} ?|Est-ce vous qui étiez forts ou {adv} qui était absent ?]
bilanPlus > [Comment éviter que vos joueurs se croient arrivés ?|Craignez-vous un relâchement après un tel score ?]
supportersPlus > [Que vous inspire la fête avec le public ?|Vos supporters rêvent déjà : les freinez-vous ?]`,
  ),
  defaiteLourde: s(
    'resultat',
    -1,
    `
cause > {n} buts d'écart. [Comment en arrive-t-on là ?|Comment expliquez-vous un tel effondrement ?]
bilanMoins > [Est-ce la pire soirée de votre saison ?|Avez-vous eu honte ce soir ?]
supporters > [Que dites-vous aux supporters qui ont assisté à cela ?|Devez-vous des excuses au public ?]
cause > [Vos joueurs ont-ils lâché ?|Avez-vous vu une équipe se battre jusqu'au bout ?]
avenir > [Une défaite pareille laisse-t-elle des traces sur votre avenir ?|Votre message passe-t-il encore ?]`,
  ),
  remontee: s(
    'resultat',
    1,
    `
bilanPlus > Vous étiez menés, et vous gagnez. [Y avez-vous toujours cru ?|Que s'est-il passé dans les têtes ?]
changement > [Qu'avez-vous changé pour renverser ce match ?|Qu'avez-vous dit à la pause ou depuis le banc ?]
bilanPlus > [Cette remontée dit-elle quelque chose du caractère de votre équipe ?|Est-ce le signe d'une grande équipe ?]
bilanPlus > [Pourquoi avoir attendu d'être menés pour jouer ainsi ?|Que penser de votre début de match ?]`,
  ),
  avanceGachee: s(
    'resultat',
    -1,
    `
cause > Vous meniez, et vous ne gagnez pas. [Qu'est-ce qui a lâché ?|Avez-vous reculé trop tôt ?]
choix > [Vos changements ont-ils déréglé l'équipe ?|Regrettez-vous vos choix en cours de match ?]
bilanMoins > [Est-ce plus dur à accepter qu'une défaite nette ?|Comment digère-t-on un avantage perdu ?]`,
  ),
  egalisationTardive: s(
    'resultat',
    1,
    `
bilanNul > Vous égalisez à la {min}e. [Ce point a-t-il le goût d'une victoire ?|Y croyiez-vous encore ?]
eloge > [Que dire de {j}, qui vous sauve ?|{j} vous sort d'un mauvais pas. L'aviez-vous senti ?]
bilanNul > [Un point arraché ainsi peut-il lancer une série ?|Que vaut un point pris de cette façon ?]`,
  ),
  victoireTardive: s(
    'emotion',
    1,
    `
bilanPlus > Un but à la {min}e. [Avez-vous regardé la fin du match ou vos chaussures ?|Qu'avez-vous ressenti à cet instant ?]
eloge > {j} vous offre la victoire. [Est-ce l'homme des grands moments ?|Que lui avez-vous dit ?]
bilanPlus > [Est-ce de la chance ou de l'obstination ?|Gagner si tard, est-ce un hasard ?]`,
  ),
  defaiteTardive: s(
    'emotion',
    -1,
    `
cause > Battus sur un but à la {min}e. [Manque de lucidité ou manque de réussite ?|Que s'est-il passé sur cette action ?]
bilanMoins > [Comment relève-t-on des joueurs après une telle fin ?|Est-ce la défaite la plus cruelle ?]
choix > [Fallait-il fermer le match plus tôt ?|Avez-vous hésité à défendre le nul ?]`,
  ),
  serieVictoires: s(
    'resultat',
    1,
    `
seriePlus > {n} victoires de suite. [Jusqu'où cela peut-il aller ?|Quel est votre secret ?]
seriePlus > [Avez-vous peur que cela s'arrête ?|Comment garder la même faim ?]
course > Avec {n} succès d'affilée, [vos rivaux doivent-ils s'inquiéter ?|devez-vous parler d'ambition plus haut ?]
groupe > [Qui sont les patrons de cette série dans le vestiaire ?|Que voit-on à l'entraînement quand tout réussit ?]`,
  ),
  serieDefaites: s(
    'resultat',
    -1,
    `
serieMoins > Votre équipe [vient de perdre {n} matchs de suite|en est à {n} défaites consécutives]. [Est-ce une crise ?|Comment en sortir ?]
avenir > {n} défaites d'affilée. [Craignez-vous pour votre poste ?|Vous sentez-vous encore soutenu ?]
serieMoins > [Avez-vous perdu votre vestiaire ?|Vos joueurs vous écoutent-ils encore ?]
tactique > [Allez-vous tout changer ?|N'est-il pas temps de revoir vos idées ?]
supporters > [Comprenez-vous l'inquiétude des supporters ?|Que répondez-vous à ceux qui ne croient plus en vous ?]`,
  ),
  sansVictoire: s(
    'resultat',
    -1,
    `
serieMoins > {n} matchs sans gagner. [Le doute s'est-il installé ?|Que manque-t-il pour repartir ?]
serieMoins > [Comment redonne-t-on confiance à un groupe qui ne gagne plus ?|Que faites-vous différemment à l'entraînement ?]
direction > [Avez-vous parlé de cette période avec vos dirigeants ?|La direction vous a-t-elle demandé des comptes ?]`,
  ),
  invaincu: s(
    'resultat',
    1,
    `
seriePlus > {n} matchs sans défaite. [Pensez-vous à ce chiffre ?|Êtes-vous devenus difficiles à battre ?]
seriePlus > [Cette série vous pèse-t-elle ou vous porte-t-elle ?|Une défaite ferait-elle du bien à quelqu'un ?]
tactique > [Est-ce votre défense ou votre attaque qui explique cette série ?|Qu'est-ce qui rend votre équipe si solide ?]`,
  ),
  finSerie: s(
    'resultat',
    -1,
    `
bilanMoins > Votre série s'arrête après {n} matchs. [Est-ce un soulagement ou un coup d'arrêt ?|Comment le groupe l'a-t-il pris ?]
seriePlus > [Que gardez-vous de cette belle série ?|Peut-on repartir aussitôt pour une autre ?]`,
  ),
  finMauvaiseSerie: s(
    'resultat',
    1,
    `
bilanPlus > Vous gagnez enfin, après {n} matchs d'attente. [Est-ce un soulagement ?|La spirale est-elle brisée ?]
groupe > [Qu'avez-vous vu dans les yeux de vos joueurs ?|Le vestiaire avait-il besoin de cela ?]
bilanPlus > [Qu'est-ce qui avait changé ce soir ?|Est-ce le vrai visage de votre équipe ?]`,
  ),
  sansCadre: s(
    'tactique',
    -1,
    `
efficacite > Aucun tir cadré [contre|face à] {adv}. [Comment est-ce possible ?|Comment l'expliquez-vous ?]
tactique > [Votre équipe manque-t-elle d'idées offensives ?|Avez-vous un problème de création ?]
marche > [Vous faut-il un attaquant de plus ?|Avez-vous les joueurs pour marquer ?]`,
  ),
  tresOffensif: s(
    'tactique',
    1,
    `
tactique > {n} tirs dans la rencontre. [Est-ce votre football idéal ?|Voulez-vous toujours jouer ainsi ?]
efficacite > [Avec autant d'occasions, fallait-il marquer davantage ?|Êtes-vous satisfait de votre efficacité ?]
adversaire > [{adv} a-t-il existé ce soir ?|Avez-vous été surpris de les trouver si bas ?]`,
  ),
  domination: s(
    'tactique',
    -1,
    `
efficacite > {n} tirs à {n2}, et pas de victoire. [Est-ce de la malchance ?|Que manque-t-il à votre domination ?]
efficacite > [Le meilleur a-t-il gagné ce soir ?|Trouvez-vous ce résultat injuste ?]
tactique > [La domination sert-elle à quelque chose sans but ?|Êtes-vous trop prévisibles ?]`,
  ),
  dominePourtant: s(
    'tactique',
    1,
    `
bilanPlus > Vous avez moins tiré que {adv} et vous gagnez. [Un hold-up ?|Est-ce la marque des équipes solides ?]
tactique > [Aviez-vous prévu de laisser venir ?|Assumez-vous un football plus réaliste que beau ?]`,
  ),
  cageInviolee: s(
    'tactique',
    1,
    `
tactique > Pas de but encaissé [contre|face à] {adv}. [Est-ce la première satisfaction ?|La défense est-elle votre base ?]
groupe > [Qui dirige cette défense ?|Comment construit-on une telle solidité ?]`,
  ),
  cageSerie: s(
    'tactique',
    1,
    `
seriePlus > {n} matchs de suite sans encaisser. [Est-ce la vraie force de votre équipe ?|Comment tient-on si longtemps ?]
tactique > [Une grande équipe commence-t-elle par sa défense ?|Vos attaquants défendent-ils autant que les autres ?]`,
  ),
  festivalButs: s(
    'emotion',
    0,
    `
tactique > {n} buts dans ce match. [Le public s'est amusé, et vous ?|Un entraîneur peut-il aimer un match pareil ?]
tactique > [Votre défense vous inquiète-t-elle ?|Faut-il choisir entre marquer et défendre ?]`,
  ),
  changementSysteme: s(
    'tactique',
    0,
    `
tactique > Vous êtes passés en {forme}. [Pourquoi maintenant ?|Que cherchiez-vous ?]
tactique > [Ce {forme} est-il appelé à durer ?|Vos joueurs sont-ils à l'aise dans ce {forme} ?]
tactique > [Pourquoi avoir changé une organisation connue ?|N'était-ce pas risqué ?]`,
  ),
  changementDecisif: s(
    'tactique',
    1,
    `
changement > {j} entre en jeu et marque. [Coup de génie ou coup de chance ?|Aviez-vous senti le moment ?]
eloge > [Que demandez-vous à {j} quand il entre ainsi ?|{j} peut-il être plus qu'un remplaçant ?]
eloge > [{j} a-t-il gagné sa place de titulaire ?|Sera-t-il au coup d'envoi du prochain match ?]`,
  ),
  choixControverse: s(
    'terrain',
    -1,
    `
choix > {j} n'a pas débuté. [Pourquoi vous en être privé ?|Beaucoup n'ont pas compris ce choix. Et vous ?]
choix > [{j} est-il puni ?|Y a-t-il un problème entre {j} et vous ?]
choix > Sans {j} au coup d'envoi, vous ne gagnez pas. [Y voyez-vous un lien ?|Le regrettez-vous ?]`,
  ),
  rougeNous: s(
    'joueur',
    -1,
    `
rouge > {j} est exclu. [Comprenez-vous cette décision ?|Que lui avez-vous dit ?]
rouge > [Ce carton change-t-il tout ?|À quel point ce carton a-t-il pesé ?]
rouge > [{j} sera-t-il sanctionné par le club ?|Attendez-vous des excuses de {j} ?]`,
  ),
  rougeEux: s(
    'terrain',
    0,
    `
bilanPlus > {adv} a fini à dix. [Cela explique-t-il votre victoire ?|Ce match aurait-il été le même à onze ?]`,
  ),
  derby: s(
    'emotion',
    0,
    `
derbyApres > [Que représentait ce derby pour vous ?|Que retenez-vous de l'ambiance de ce derby ?]
rivalite > [Un mot pour les supporters {de:adv} ?|Avez-vous échangé avec le banc {de:adv} ?]
derbyApres > [Un derby se gagne-t-il d'abord avec la tête ?|Vos joueurs ont-ils bien géré leurs nerfs ?]`,
  ),
  derbyGagne: s(
    'emotion',
    1,
    `
derbyApres > Vous gagnez le derby. [La ville est-elle à vous ce soir ?|Mesurez-vous la joie de vos supporters ?]
supportersPlus > [Que dites-vous à ceux qui attendaient cette soirée ?|À qui dédiez-vous cette victoire ?]`,
  ),
  derbyPerdu: s(
    'emotion',
    -1,
    `
supporters > Vous perdez le derby. [Comment regarder ses supporters en face ?|Comprenez-vous leur déception ?]
bilanMoins > [Une défaite dans un derby pèse-t-elle plus lourd ?|Vos joueurs ont-ils mesuré l'enjeu ?]`,
  ),
  /* ---------- Compétitions ---------- */
  finaleGagnee: s(
    'competition',
    1,
    `
titre > [Vous soulevez ce trophée. Que ressentez-vous ?|Quels mots vous viennent, ce trophée à la main ?]
titre > [À quel moment avez-vous su que ce serait votre soir ?|À qui pensez-vous en premier ?]
objectif > [Que reste-t-il à gagner quand on vient de gagner ?|Ce trophée en appelle-t-il d'autres ?]
groupe > [Qu'est-ce que ce groupe avait de particulier ?|Qui a porté cette équipe jusqu'ici ?]`,
  ),
  finalePerdue: s(
    'competition',
    -1,
    `
elimination > [Que retenez-vous de cette finale ?|Une finale perdue, cela laisse quelle trace ?]
bilanMoins > [Qu'avez-vous dit à vos joueurs en les voyant à terre ?|Comment console-t-on un vestiaire ce soir-là ?]
objectif > [Reviendrez-vous en finale ?|Cette défaite peut-elle nourrir la suite ?]`,
  ),
  qualification: s(
    'competition',
    1,
    `
tour > Vous passez ce tour contre {adv}. [Jusqu'où pouvez-vous aller ?|Commencez-vous à y croire ?]
tour > [Quel adversaire aimeriez-vous éviter ?|Regarderez-vous le prochain tirage ?]
objectif > [Cette épreuve est-elle devenue une priorité ?|Peut-on tout jouer à fond ?]`,
  ),
  elimination: s(
    'competition',
    -1,
    `
elimination > {adv} vous élimine. [Est-ce un échec ?|Comment vivez-vous cette sortie ?]
elimination > [Aviez-vous pris cette épreuve au sérieux ?|Avez-vous mis toutes les chances de votre côté ?]
objectif > [Que reste-t-il à jouer cette saison ?|Cette élimination peut-elle vous aider ailleurs ?]`,
  ),
  eliminationHumiliante: s(
    'competition',
    -1,
    `
cause > Éliminés par {adv}, moins fort que vous sur le papier. [Comment l'expliquer ?|Avez-vous sous-estimé l'adversaire ?]
elimination > [Est-ce une humiliation ?|Vos supporters parlent d'humiliation. Et vous ?]
avenir > [Votre direction peut-elle l'accepter ?|Attendez-vous un rappel à l'ordre ?]`,
  ),
  tirsAuBut: s(
    'emotion',
    0,
    `
tirs > Tout s'est joué aux tirs au but. [Loterie ou travail ?|Comment avez-vous choisi vos tireurs ?]
tirs > [Regardiez-vous les tireurs ou vos pieds ?|Peut-on préparer une séance de tirs au but ?]`,
  ),
  enTete: s(
    'competition',
    1,
    `
course > Vous êtes en tête {de:comp}. [Osez-vous parler de titre ?|Le mot « titre » est-il encore interdit ?]
course > [Est-il plus facile de chasser ou d'être chassé ?|Regardez-vous derrière vous ?]
supportersPlus > [Vos supporters ont-ils raison de rêver ?|Faut-il calmer l'enthousiasme autour de vous ?]`,
  ),
  courseTitre: s(
    'competition',
    0,
    `
course > La première place est à {ecart}, et il reste {n} matchs. [Y croyez-vous ?|Le titre est-il un objectif ?]
course > [Qui a le plus à perdre dans cette course ?|Regardez-vous les résultats de vos rivaux ?]
calendrier > [Votre calendrier est-il un avantage ?|Votre effectif est-il assez large pour aller au bout ?]`,
  ),
  courseEurope: s(
    'competition',
    0,
    `
course > Vous êtes {place} {de:comp}. [L'Europe est-elle un objectif ou un rêve ?|Parlez-vous d'Europe dans le vestiaire ?]
objectif > [Manquer l'Europe serait-il un échec ?|Votre club est-il prêt pour l'Europe ?]
marche > [L'Europe changerait-elle votre recrutement ?|Que manque-t-il à votre effectif pour ce rendez-vous ?]`,
  ),
  maintien: s(
    'competition',
    -1,
    `
maintien > Vous êtes {place}, dans la zone dangereuse. [Allez-vous vous sauver ?|Qu'est-ce qui vous fait croire au maintien ?]
maintien > [Vos joueurs savent-ils jouer avec cette peur ?|Avez-vous les caractères pour ce combat ?]
avenir > [Êtes-vous l'homme du maintien ?|Vous a-t-on fixé un nombre de points à prendre ?]
supporters > [Comment gardez-vous les supporters avec vous ?|Que dire à un public qui a peur ?]`,
  ),
  surprise: s(
    'competition',
    1,
    `
course > On vous attendait plus bas, et vous êtes {place}. [Qui avez-vous le plus surpris ?|Est-ce encore une surprise ?]
objectif > [Faut-il revoir vos objectifs à la hausse ?|Pouvez-vous tenir jusqu'au bout ?]
groupe > [À quoi tient cette réussite ?|Que se passe-t-il de particulier dans ce groupe ?]`,
  ),
  deception: s(
    'competition',
    -1,
    `
objectif > On vous attendait plus haut que cette {place} place. [Est-ce votre vrai niveau ?|Que vous manque-t-il ?]
direction > [La direction partage-t-elle votre analyse ?|Vos dirigeants sont-ils patients ?]
objectif > [L'objectif du début de saison tient-il toujours ?|À partir de quand serez-vous inquiet ?]`,
  ),
  titreChampion: s(
    'competition',
    1,
    `
titre > {club} est champion. [Que ressentez-vous ?|Quand avez-vous compris que c'était fait ?]
titre > [Est-ce le plus beau jour de votre carrière ?|Quel moment de la saison garderez-vous ?]
objectif > [Comment rester au sommet ?|Serez-vous encore là pour défendre ce titre ?]
direction > [Attendez-vous un geste de la direction pour la suite ?|Ce titre vous donne-t-il plus de poids au club ?]`,
  ),
  promotion: s(
    'competition',
    1,
    `
montee > {club} monte. [Que représente cette soirée ?|Quelle image garderez-vous ?]
montee > [Votre équipe est-elle prête pour le niveau supérieur ?|Que faudra-t-il changer pour tenir là-haut ?]
marche > [Allez-vous garder ceux qui ont gagné cette montée ?|Combien de recrues faudra-t-il ?]`,
  ),
  relegation: s(
    'competition',
    -1,
    `
descente > {club} descend. [Que dites-vous aux supporters ?|Comment avez-vous vécu cette soirée ?]
descente > [Quelle est votre part de responsabilité ?|Où cette saison s'est-elle perdue ?]
avenir > [Serez-vous là pour la remontée ?|Avez-vous encore l'envie de continuer ici ?]`,
  ),
  saisonHistorique: s(
    'competition',
    1,
    `
titre > {place} place : votre meilleur classement ici. [Mesurez-vous le chemin accompli ?|Que doit-on retenir de cette saison ?]
objectif > [Peut-on faire mieux ?|Où s'arrête la progression {de:club} ?]`,
  ),
  bilanSaison: s(
    'competition',
    0,
    `
bilanAnnee > La saison s'achève à la {place} place. [Quelle note donnez-vous à votre équipe ?|Votre objectif est-il rempli ?]
marche > [Que faut-il changer cet été ?|Combien de joueurs attendez-vous cet été ?]
bilanAnnee > [Quel moment garderez-vous de cette saison ?|Quel est votre plus grand regret ?]
marche > [Tous vos joueurs seront-ils encore là à la reprise ?|Craignez-vous des départs cet été ?]`,
  ),
  europe: s(
    'international',
    0,
    `
grandMatch > [Que change une soirée européenne ?|Sent-on une différence de niveau en {comp} ?]
objectif > [Jusqu'où pouvez-vous aller en {comp} ?|La {comp} est-elle une priorité ou un supplément ?]
calendrier > [Comment gérer l'enchaînement entre l'Europe et le championnat ?|Payez-vous les efforts européens le week-end ?]`,
  ),
  /* ---------- Joueurs ---------- */
  triple: s(
    'joueur',
    1,
    `
eloge > {n} buts pour {j} [ce soir|dans ce match]. [Les mots vous manquent-ils ?|Qu'est-ce qui rend {j} si fort ?]
eloge > [Aviez-vous déjà vu {j} à ce niveau ?|{j} gardera-t-il le ballon ?]
offre > [Craignez-vous d'attirer les acheteurs avec un tel match ?|Combien vaut {j} ce soir ?]`,
  ),
  double: s(
    'joueur',
    1,
    `
eloge > {j} marque deux fois. [Est-il en train de changer de dimension ?|Que vous apporte-t-il en plus des buts ?]
eloge > [Dépendez-vous trop de {j} ?|{j} est-il indispensable ?]`,
  ),
  hommeDuMatch: s(
    'joueur',
    1,
    `
eloge > {j} a été le meilleur homme du match. [Est-ce une surprise ?|Que lui aviez-vous demandé ?]
eloge > [En quoi {j} a-t-il progressé ?|{j} est-il un exemple pour le groupe ?]`,
  ),
  passeur: s(
    'joueur',
    1,
    `
eloge > {n} passes décisives pour {j}. [Est-il votre meilleur créateur ?|Que voit-il que les autres ne voient pas ?]`,
  ),
  gardienDecisif: s(
    'joueur',
    1,
    `
eloge > {j} vous a tenus dans ce match. [Est-il le grand homme de la soirée ?|Que serait ce résultat sans lui ?]
eloge > [Un gardien peut-il gagner un championnat ?|{j} est-il l'un des meilleurs à son poste ?]`,
  ),
  mauvaisMatch: s(
    'joueur',
    -1,
    `
soutenir > {j} a vécu un match difficile. [Que lui avez-vous dit ?|L'avez-vous reconnu ?]
soutenir > [{j} jouera-t-il le prochain match ?|{j} manque-t-il de repères ou de confiance ?]`,
  ),
  csc: s(
    'joueur',
    -1,
    `
soutenir > {j} marque contre son camp. [Comment va-t-il ?|Comment le relever ?]
soutenir > [Est-ce une simple malchance ?|Que dit-on à un joueur dans ces moments ?]`,
  ),
  penaltyManque: s(
    'joueur',
    -1,
    `
penalty > {j} manque son penalty. [Le tirera-t-il encore ?|Était-ce le bon tireur ?]
penalty > [Ce penalty a-t-il changé la rencontre ?|Travaillez-vous assez cet exercice ?]`,
  ),
  buteurForme: s(
    'joueur',
    1,
    `
eloge > {j} a marqué {n} buts lors de ses cinq derniers matchs. [Peut-on l'arrêter ?|D'où vient cette forme ?]
eloge > [Comment préserver {j} ?|Jouez-vous désormais pour {j} ?]
objectif > [{j} peut-il finir meilleur buteur ?|Lui avez-vous fixé un nombre de buts ?]`,
  ),
  attaquantPanne: s(
    'joueur',
    -1,
    `
soutenir > {j} n'a pas marqué depuis {n} matchs. [Vous inquiète-t-il ?|Garde-t-il votre confiance ?]
efficacite > [Comment aide-t-on un attaquant qui ne marque plus ?|Est-ce un problème de tête ou de jambes ?]
soutenir > [Allez-vous essayer quelqu'un d'autre à la place {de:j} ?|Un passage sur le banc peut-il faire du bien à {j} ?]`,
  ),
  jeuneRevelation: s(
    'formation',
    1,
    `
jeune > {j} n'a que {n} ans et il brille. [Où s'arrêtera-t-il ?|Faut-il le protéger ?]
jeune > [Êtes-vous surpris par la maturité de {j} ?|Depuis quand croyez-vous en {j} ?]
formation > [Faut-il faire plus confiance aux jeunes ?|{j} peut-il donner envie à d'autres jeunes ?]`,
  ),
  retourBlessure: s(
    'joueur',
    1,
    `
eloge > {j} retrouve les terrains. [Comment l'avez-vous trouvé ?|À quel point vous a-t-il manqué ?]
blessure > [N'est-ce pas trop tôt ?|Allez-vous ménager {j} encore quelque temps ?]`,
  ),
  blessureGrave: s(
    'joueur',
    -1,
    `
blessure > {j} est absent pour plusieurs semaines. [Comment va-t-il ?|Quel est l'état d'esprit de {j} ?]
blessure > [Comment remplacer {j} ?|Avez-vous une solution dans l'effectif ?]
marche > [Cette blessure change-t-elle vos plans de recrutement ?|Faut-il recruter à ce poste ?]`,
  ),
  infirmerie: s(
    'club',
    -1,
    `
infirmerie > {n} joueurs à l'infirmerie. [Est-ce de la malchance ?|Votre préparation est-elle en cause ?]
infirmerie > [Avec tant d'absents, peut-on vous juger ?|Jusqu'où votre effectif peut-il tenir ?]`,
  ),
  recordProche: s(
    'joueur',
    1,
    `
record > {j} est à un but de la barre des {n} buts cette saison. [Y pense-t-il ?|Allez-vous l'aider à l'atteindre ?]
record > [Les chiffres comptent-ils pour {j} ?|Un tel total change-t-il un joueur ?]`,
  ),
  recompense: s(
    'joueur',
    1,
    `
honneur > {j} remporte {prix}. [Est-ce justifié ?|Que lui avez-vous dit ?]
honneur > [Quelle part de cette récompense revient à l'équipe ?|Le statut {de:j} change-t-il dans le groupe ?]
offre > [Allez-vous pouvoir garder {j} ?|Son prix vient-il de monter ?]`,
  ),
  nomme: s(
    'joueur',
    1,
    `
record > {j} figure parmi les nommés pour {prix}. [Peut-il l'emporter ?|Voteriez-vous pour lui ?]`,
  ),
  joueurMecontent: s(
    'joueur',
    -1,
    `
mecontent > {j} joue moins que prévu. [Vous en a-t-il parlé ?|Comprenez-vous sa frustration ?]
mecontent > [Craignez-vous de perdre {j} ?|{j} a-t-il encore un avenir ici ?]
mecontent > [Que doit faire {j} pour retrouver l'équipe ?|Qu'est-ce qui vous manque chez {j} ?]`,
  ),
  plusieursMecontents: s(
    'club',
    -1,
    `
groupe > {n} joueurs attendent plus de temps de jeu. [Le groupe est-il divisé ?|Comment gérez-vous ces frustrations ?]
groupe > [Votre effectif est-il trop large ?|Avez-vous fait trop de promesses ?]`,
  ),
  cadre: s(
    'joueur',
    0,
    `
groupe > {j} est l'un de vos cadres. [Quel rôle joue-t-il dans le vestiaire ?|Est-il votre relais auprès du groupe ?]
eloge > [Que perdrait votre équipe sans {j} ?|{j} fera-t-il un jour un bon entraîneur ?]`,
  ),
  cadreConteste: s(
    'joueur',
    -1,
    `
soutenir > {j}, l'un de vos cadres, enchaîne les matchs moyens. [Son statut le protège-t-il ?|Est-il encore intouchable ?]
groupe > [Vos cadres montrent-ils l'exemple ?|Avez-vous besoin de nouveaux leaders ?]`,
  ),
  /* ---------- Marché ---------- */
  recrue: s(
    'mercato',
    1,
    `
recrue > {j} arrive chez vous. [Pourquoi lui ?|Qu'attendez-vous de lui ?]
recrue > [Où allez-vous faire jouer {j} ?|Quand le verra-t-on sur le terrain ?]
marche > [Est-ce la dernière recrue ?|Votre marché est-il terminé ?]`,
  ),
  recrueRecord: s(
    'mercato',
    1,
    `
recrue > {montant} pour {j}. [Les vaut-il ?|Ce prix ne va-t-il pas peser sur ses épaules ?]
finances > [Votre club peut-il se permettre une telle somme ?|Aviez-vous demandé cet effort ?]
objectif > [Après un tel investissement, avez-vous encore une excuse ?|Cette dépense vous oblige-t-elle à gagner ?]`,
  ),
  presentation: s(
    'mercato',
    1,
    `
recrue > {j}, votre nouvelle recrue, est à vos côtés. [Qu'est-ce qui vous a convaincu ?|Pourquoi lui et pas un autre ?]
recrue > [Quel rôle attend {j} dans ce groupe ?|{j} arrive-t-il pour jouer tout de suite ?]
recrue > [Que peut changer {j} dans votre façon de jouer ?|Que vous manquait-il que {j} possède ?]
recrue > [Combien de temps faut-il laisser à {j} pour s'adapter ?|{j} sera-t-il prêt dès le prochain match ?]
marche > [Avec {j}, votre groupe est-il complet ?|Attendez-vous encore du monde après {j} ?]
objectif > [L'arrivée de {j} change-t-elle vos ambitions ?|Doit-on vous attendre plus haut avec {j} ?]`,
  ),
  presentationGroupe: s(
    'mercato',
    1,
    `
recrue > {n} nouveaux visages d'un coup. [Comment les fait-on jouer ensemble ?|N'est-ce pas beaucoup à la fois ?]
groupe > [Comment le vestiaire accueille-t-il {n} recrues ?|Qui aide les nouveaux à trouver leurs repères ?]
choix > [Qui va perdre sa place après ces {n} arrivées ?|Avez-vous déjà parlé à ceux qui joueront moins ?]
marche > [Ces {n} arrivées étaient-elles toutes prévues cet été ?|Votre recrutement suit-il un plan précis ?]`,
  ),
  presentationPret: s(
    'mercato',
    0,
    `
pret > {j} arrive en prêt. [Qu'attendez-vous de lui en quelques mois ?|Peut-on construire avec un joueur de passage ?]
pret > {autre} vous confie {j}. [Avez-vous promis du temps de jeu ?|Que vous a demandé son club ?]`,
  ),
  optionPret: s(
    'mercato',
    0,
    `
pret > Une option d'achat existe pour {j}. [La lèverez-vous ?|De quoi dépendra votre décision ?]
finances > [Le prix de l'option pour {j} est-il dans vos moyens ?|Prépare-t-on déjà l'achat de {j} ?]`,
  ),
  ecarte: s(
    'joueur',
    -1,
    `
choix > {j} s'entraîne avec les jeunes. [Que lui reprochez-vous ?|Est-ce une sanction ?]
choix > [Reverra-t-on {j} avec les professionnels ?|La porte est-elle fermée pour {j} ?]
groupe > [Comment vos joueurs ont-ils pris la mise à l'écart de {j} ?|Avez-vous expliqué au groupe le cas de {j} ?]
direction > [Vos dirigeants vous suivent-ils sur le cas {j} ?|Avez-vous prévenu votre direction avant d'écarter {j} ?]`,
  ),
  jeunePromu: s(
    'formation',
    1,
    `
jeune > {j} vient du centre et joue déjà. [Vous a-t-il surpris ?|Qu'avez-vous vu en lui ?]
jeune > [Comment protège-t-on {j} de l'emballement ?|Craignez-vous d'aller trop vite avec {j} ?]
formation > [Que dit la montée de {j} aux autres jeunes du centre ?|D'autres suivront-ils {j} cette saison ?]`,
  ),
  buteurJeunes: s(
    'formation',
    1,
    `
jeune > {j} a déjà marqué {n} buts avec les jeunes. [Frappe-t-il à votre porte ?|L'avez-vous vu jouer récemment ?]
formation > [Allez-vous voir jouer vos jeunes ?|Parlez-vous souvent avec l'entraîneur du centre ?]`,
  ),
  jeunesChampions: s(
    'formation',
    1,
    `
formation > Vos jeunes sont champions. [Est-ce la relève de demain ?|Combien d'entre eux verra-t-on avec vous ?]
formation > [Ce titre des jeunes change-t-il vos projets de recrutement ?|Pourquoi acheter quand le centre gagne ?]`,
  ),
  premiersPas: s(
    'mercato',
    1,
    `
recrue > Premier but de {j} avec {club}. [Est-il déjà chez lui ?|Avait-il besoin de ce but ?]`,
  ),
  departStar: s(
    'mercato',
    -1,
    `
depart > {j} [quitte le club pour {autre}|rejoint {autre}]. [Auriez-vous voulu le garder ?|Est-ce un aveu de faiblesse ?]
depart > [Comment remplace-t-on un joueur pareil ?|Avez-vous essayé de le retenir ?]
depart > [Que dites-vous aux supporters qui l'aimaient ?|Comprenez-vous la tristesse des supporters ?]`,
  ),
  offreRefusee: s(
    'mercato',
    0,
    `
offre > Vous avez repoussé une offre {de:autre} pour {j}. [Pourquoi ce refus ?|Le dossier est-il fermé ?]
offre > [{j} a-t-il bien pris cette décision ?|Existe-t-il un prix auquel vous diriez oui ?]`,
  ),
  interetConcurrent: s(
    'mercato',
    0,
    `
offre > {autre} s'intéresse à {j}. [Que leur répondez-vous ?|Est-ce une menace pour votre saison ?]
rumeur > [Cet intérêt peut-il troubler {j} ?|En avez-vous parlé avec {j} ?]`,
  ),
  joueurListe: s(
    'mercato',
    0,
    `
surListe > {j} est sur la liste des transferts. [Est-ce une décision définitive ?|N'a-t-il plus sa place ?]
surListe > [Comment {j} vit-il cette situation ?|Peut-il encore changer votre avis ?]`,
  ),
  negociation: s(
    'mercato',
    0,
    `
marche > Vos discussions avec {autre} pour {j} [traînent|se prolongent]. [Allez-vous renoncer ?|Où en êtes-vous ?]
marche > [Tenez-vous vraiment à {j} ?|Avez-vous un autre nom en tête ?]`,
  ),
  contratExpirant: s(
    'mercato',
    0,
    `
contrat > Le contrat de {j} se termine en juin. [Va-t-il prolonger ?|Pourquoi n'est-ce pas encore réglé ?]
contrat > [Craignez-vous de le voir partir libre ?|{j} a-t-il la tête ailleurs ?]`,
  ),
  prolongation: s(
    'mercato',
    1,
    `
signature > {j} prolonge. [Est-ce un signal pour les autres ?|Était-ce une priorité ?]
signature > [Construisez-vous votre équipe autour de {j} ?|Que dit cette signature de vos ambitions ?]`,
  ),
  pretSortant: s(
    'mercato',
    0,
    `
pret > {j} part en prêt à {autre}. [Pourquoi ce choix ?|Reviendra-t-il plus fort ?]
pret > [Quel message avez-vous donné à {j} avant son départ ?|Le prêt {de:j} est-il un départ déguisé ?]`,
  ),
  pretEntrant: s(
    'mercato',
    1,
    `
recrue > {j} vous est prêté par {autre}. [Est-ce un renfort pour tout de suite ?|Aimeriez-vous le garder ensuite ?]`,
  ),
  rumeur: s(
    'mercato',
    0,
    `
rumeur > On parle d'un départ de {j}. [Que répondez-vous ?|Y a-t-il quelque chose de vrai ?]
rumeur > [Ces bruits vous agacent-ils ?|Avez-vous rassuré {j} ?]`,
  ),
  finMarche: s(
    'mercato',
    0,
    `
marche > Le marché ferme dans {n} jours. [Attendez-vous encore quelqu'un ?|Dormez-vous à côté de votre téléphone ?]
offre > [Craignez-vous un départ de dernière minute ?|Pouvez-vous garantir que tous vos cadres resteront ?]`,
  ),
  /* ---------- Entraîneurs ---------- */
  pression: s(
    'club',
    -1,
    `
avenir > [On dit votre direction inquiète.|Votre position semble fragile.] [Vous sentez-vous menacé ?|Que répondez-vous ?]
avenir > [Combien de matchs vous reste-t-il, selon vous ?|Dirigez-vous différemment quand on doute de vous ?]
direction > [Avez-vous encore la confiance de vos dirigeants ?|Quand avez-vous parlé à vos dirigeants pour la dernière fois ?]`,
  ),
  sursis: s(
    'club',
    -1,
    `
avenir > La direction vous a fixé un objectif : {n} points. [Est-ce humiliant ?|Est-ce un ultimatum ?]
direction > [Cet objectif vous semble-t-il juste ?|Peut-on travailler avec une date au-dessus de la tête ?]`,
  ),
  confianceForte: s(
    'club',
    1,
    `
direction > [La direction ne tarit pas d'éloges à votre sujet.|Votre direction vous soutient ouvertement.] [Est-ce un moteur ?|Cela vous donne-t-il plus de liberté ?]
poste > [Vous voyez-vous ici encore longtemps ?|Pourriez-vous finir votre carrière ici ?]`,
  ),
  rivalLicencie: s(
    'confreres',
    0,
    `
confrere > {autre} se sépare {de:coach}. [Votre réaction ?|Êtes-vous surpris ?]
confrere > [Ce métier est-il devenu trop dur ?|Un entraîneur a-t-il encore le temps de travailler ?]`,
  ),
  nouveauCoach: s(
    'confreres',
    0,
    `
confrereArrive > {coach} prend les commandes {de:autre}. [Est-ce une bonne nouvelle pour le championnat ?|Le connaissez-vous bien ?]
confrereArrive > [Que souhaitez-vous à {coach} ?|Un nouveau banc, est-ce un danger pour les autres ?]`,
  ),
  rivalitePersonnelle: s(
    'confreres',
    0,
    `
rivalite > Vous retrouvez {coach}, que vous aviez piqué dans une conférence. [Est-ce oublié ?|Allez-vous lui serrer la main ?]
rivalite > [Avez-vous un compte à régler avec {coach} ?|Que pensez-vous vraiment de {coach} ?]`,
  ),
  ancienClub: s(
    'emotion',
    0,
    `
ancienClub > Vous retrouvez {adv}, votre ancien club. [Que ressentez-vous ?|Est-ce un match spécial ?]
ancienClub > [Quel accueil attendez-vous là-bas ?|Fêterez-vous une victoire contre eux ?]`,
  ),
  offreEmploi: s(
    'confreres',
    0,
    `
poste > {autre} [vous a proposé son banc|pense à vous pour son banc]. [Allez-vous partir ?|Que leur avez-vous répondu ?]
poste > [Pouvez-vous dire ce soir que vous restez ?|Vos joueurs vous ont-ils posé la question ?]`,
  ),
  nouveauPoste: s(
    'club',
    0,
    `
arrivee > Vous venez d'arriver à {club}. [Pourquoi ce choix ?|Qu'est-ce qui vous a convaincu ?]
arrivee > [Qu'allez-vous changer en premier ?|Quelle équipe avez-vous trouvée en arrivant ?]
arrivee > [Que voulez-vous dire aux supporters {de:club} ?|Comment allez-vous gagner le cœur du public ?]
philosophie > [Comment définiriez-vous votre football ?|Quel entraîneur êtes-vous ?]`,
  ),
  /* ---------- Vie du club ---------- */
  financesDures: s(
    'club',
    -1,
    `
finances > Les comptes du club sont [tendus|dans le rouge]. [Cela vous limite-t-il ?|Devrez-vous vendre ?]
finances > [Êtes-vous informé de la situation ?|Peut-on être ambitieux avec moins d'argent ?]`,
  ),
  investissements: s(
    'club',
    0,
    `
finances > Le club a dépensé {montant} en transferts cette saison. [Vous oblige-t-il à gagner ?|En avez-vous fait bon usage ?]
direction > [Vous a-t-on tout donné ?|Pouvez-vous encore demander un effort à la direction ?]`,
  ),
  formation: s(
    'formation',
    1,
    `
formation > {n} joueurs formés au club dans votre effectif. [Est-ce une fierté ?|Est-ce un choix ou une nécessité ?]
formation > [Quelle place pour les jeunes dans vos plans ?|Le centre de formation est-il assez soutenu ?]`,
  ),
  supportersHostiles: s(
    'club',
    -1,
    `
supporters > Une partie du public vous conteste. [L'entendez-vous ?|Comment le vivez-vous ?]
avenir > [Peut-on entraîner contre son public ?|Avez-vous pensé à laisser votre place ?]`,
  ),
  supportersHeureux: s(
    'emotion',
    1,
    `
supportersPlus > Le public chante votre nom. [Y êtes-vous sensible ?|Est-ce la plus belle récompense ?]
supportersPlus > [Ce lien avec les supporters est-il votre force ?|Craignez-vous le jour où le vent tournera ?]`,
  ),
  fatigue: s(
    'terrain',
    -1,
    `
calendrier > Vos joueurs semblent fatigués. [Faut-il faire tourner ?|Avez-vous trop demandé aux mêmes ?]
calendrier > [Craignez-vous les blessures ?|Avez-vous adapté l'entraînement ?]`,
  ),
  calendrierCharge: s(
    'terrain',
    0,
    `
calendrier > {n} matchs en neuf jours. [Est-ce raisonnable ?|Comment tenez-vous le rythme ?]
calendrier > [Allez-vous sacrifier un match ?|Faudra-t-il s'attendre à une équipe remaniée ?]`,
  ),
  objectifAtteint: s(
    'club',
    1,
    `
objectif > Un objectif du club est atteint. [En fixez-vous un autre ?|Est-ce le minimum ou un exploit ?]
direction > [La direction vous a-t-elle félicité ?|Allez-vous demander des renforts ?]`,
  ),
  objectifManque: s(
    'club',
    -1,
    `
objectif > Un objectif fixé par le club est déjà manqué. [Était-il réaliste ?|Que dites-vous à votre direction ?]
avenir > [Craignez-vous les conséquences ?|Votre poste dépend-il de la suite ?]`,
  ),
  victoiresFortes: s(
    'resultat',
    1,
    `
course > Vous venez de battre {adv}, mieux classé que vous. [Est-ce un message envoyé aux autres ?|Avez-vous changé de catégorie ?]
bilanPlus > [Comment prépare-t-on un tel coup ?|Est-ce votre victoire de référence ?]`,
  ),
  fauxPas: s(
    'resultat',
    -1,
    `
cause > {adv}, moins bien classé, vous fait tomber. [Excès de confiance ?|Avez-vous pris ce match à la légère ?]
bilanMoins > [Est-ce le genre de match que l'on regrette en fin de saison ?|Comment éviter ces faux pas ?]`,
  ),
  /* ---------- Mémoire ---------- */
  rappelAmbitionMal: s(
    'memoire',
    -1,
    `
rappelTenir > [Le {quand}, vous disiez vouloir viser haut.|Vous aviez annoncé de grandes ambitions le {quand}.] Vous êtes {place}. [Étiez-vous trop optimiste ?|Le rediriez-vous ?]`,
  ),
  rappelAmbitionBien: s(
    'memoire',
    1,
    `
rappelRaison > [Le {quand}, vous parliez déjà de viser haut.|Vous aviez annoncé la couleur le {quand}.] Vous êtes {place}. [Aviez-vous vu juste ?|Certains avaient souri. Y repensez-vous ?]`,
  ),
  rappelSoutienOui: s(
    'memoire',
    1,
    `
rappelRaison > Vous aviez défendu {j} quand il ne marquait plus. [Il vous donne raison.|Le voilà de retour.] [Est-ce aussi votre victoire ?|Que voulez-vous dire à ceux qui doutaient ?]`,
  ),
  rappelSoutienNon: s(
    'memoire',
    -1,
    `
rappelTenir > Vous aviez publiquement soutenu {j}. [Il ne marque toujours pas.|Rien n'a changé depuis.] [Votre patience a-t-elle une limite ?|Le soutenez-vous encore ?]`,
  ),
  rappelCritique: s(
    'memoire',
    0,
    `
suiteCritique > Le {quand}, vous aviez été dur avec {j}. [En avez-vous reparlé avec lui ?|La relation est-elle réparée ?]
soutenir > [Vos mots sur {j} l'ont-ils fait réagir ?|Avec le recul, était-ce la bonne méthode avec {j} ?]`,
  ),
  rappelJeunes: s(
    'memoire',
    0,
    `
promesse > Le {quand}, vous promettiez une place aux jeunes. [Où en est-on ?|Les jeunes attendent toujours : pourquoi ?]`,
  ),
  rappelJeunesTenu: s(
    'memoire',
    1,
    `
rappelRaison > Vous aviez promis une place aux jeunes, et {j} joue. [Tenez-vous toujours parole ?|Y en aura-t-il d'autres ?]`,
  ),
  /* ---------- Toujours vrai : complètent un entretien ---------- */
  vestiaire: s(
    'club',
    0,
    `
groupe > [Comment sentez-vous votre groupe en ce moment ?|Quel est l'état d'esprit du vestiaire ?]
groupe > [Quel joueur vous parle le plus de jeu ?|Avez-vous un cercle de joueurs avec qui vous échangez ?]
groupe > [Êtes-vous un entraîneur proche de ses joueurs ?|Quelle distance gardez-vous avec le vestiaire ?]`,
  ),
  idees: s(
    'tactique',
    0,
    `
philosophie > [Votre équipe joue-t-elle déjà comme vous le voulez ?|À quel pourcentage de votre idée du jeu êtes-vous ?]
tactique > Vous jouez le plus souvent en {forme}. [Qu'est-ce qui vous plaît dans ce système ?|Est-il fait pour vos joueurs ?]
philosophie > [Préférez-vous bien jouer ou gagner ?|Un entraîneur doit-il d'abord plaire ou gagner ?]
philosophie > [Qu'est-ce qui guide vos choix ?|Comment définiriez-vous votre football en un mot ?]`,
  ),
  suite: s(
    'terrain',
    0,
    `
adversaire > Vous jouez ensuite contre {prochain}. [Y pensez-vous déjà ?|Quel match attendez-vous ?]
objectif > [Quel est le prochain cap à franchir ?|Que voulez-vous améliorer dès demain ?]
calendrier > [Aurez-vous le temps de bien préparer la suite ?|Allez-vous donner du repos à vos cadres ?]`,
  ),
  metier: s(
    'neutre',
    0,
    `
philosophie > [Qu'est-ce qui vous fait aimer ce métier ?|Quelle est la première qualité d'un entraîneur ?]
direction > [Quelle relation avez-vous avec vos dirigeants ?|Avez-vous les moyens de travailler comme vous le voulez ?]
supportersPlus > [Que vous disent les gens dans la rue ?|Sentez-vous le soutien des supporters ?]`,
  ),
  arrivants: s(
    'mercato',
    0,
    `
marche > [Votre effectif vous suffit-il pour la suite ?|S'il ne fallait renforcer qu'un poste, lequel choisiriez-vous ?]
formation > [Regardez-vous les matchs des jeunes du club ?|Un jeune peut-il encore surprendre cette saison ?]`,
  ),
  cloture: s(
    'neutre',
    0,
    `
conclusion > [Voulez-vous ajouter un mot ?|Un dernier mot avant de nous quitter ?|Y a-t-il une question que vous auriez voulu entendre ?]`,
  ),
};

/**
 * Relances : ce que la dernière réponse appelle. Clé : ton de la réponse, puis ambiance (+ - ou rien). Elles gardent les
 * faits de la question précédente.
 */
export const RELANCES = {
  assume: `
suiteAssume > [Vous prenez tout sur vous.|Vous parlez de votre responsabilité.] [Que changeriez-vous si c'était à refaire ?|Que ferez-vous différemment ?]
suiteAssume > [Vous protégez vos joueurs, mais eux, n'ont-ils rien à se reprocher ?|Et la part des joueurs, dans tout cela ?]`,
  critique: `
suiteCritique > [Ces mots sont forts.|Le ton est sévère.] [L'avez-vous dit aussi en privé ?|Ne craignez-vous pas de braquer le vestiaire ?]
suiteCritique > [À qui pensez-vous exactement ?|Est-ce un avertissement ?]
tactique > [Si les choses vont mal, quels changements préparez-vous ?|Cela annonce-t-il des changements dans l'équipe ?]`,
  soutien: `
suiteSoutien > [Vous les défendez toujours.|Vous parlez d'eux avec chaleur.] [N'est-ce pas trop de protection ?|Leur dites-vous la même chose en privé ?]
suiteSoutien > [Cette confiance est-elle sans limite ?|Sur quoi se fonde cette confiance ?]`,
  evasif: `
suiteEvasif > [Vous ne répondez pas vraiment.|Vous évitez la question.] [Je me permets d'insister.|Pouvez-vous être plus clair ?]
suiteEvasif > [Ce silence n'en dit-il pas long ?|Faut-il comprendre que quelque chose ne va pas ?]`,
  ambition: `
suiteAmbition > [Ces mots seront retenus.|Voilà une déclaration forte.] [N'est-ce pas mettre la pression sur votre équipe ?|Et si vous échouez ?]
suiteAmbition > [Vos dirigeants partagent-ils cette ambition ?|En avez-vous parlé ainsi à vos joueurs ?]`,
  pique: `
suitePique > [À qui s'adresse cette pique ?|C'est une petite phrase, non ?] [L'assumez-vous ?|Voulez-vous la reformuler ?]
suitePique > [N'avez-vous pas peur d'ajouter de l'huile sur le feu ?|Cherchez-vous à créer une polémique ?]`,
  humour: `
suitePrudence > [Vous plaisantez, mais la question est sérieuse.|Derrière l'humour, il y a une vraie question.] [Qu'en pensez-vous au fond ?|Que faut-il en retenir ?]`,
  prudence: `
suitePrudence > [Vous restez très prudent.|Réponse mesurée.] [Avez-vous peur d'en dire trop ?|N'avez-vous pas envie d'être plus audacieux ?]`,
  ferme: `
suiteFerme > [Vous semblez agacé.|Le ton est ferme.] [Cette question vous dérange-t-elle ?|Y a-t-il des choses qui vous contrarient en ce moment ?]`,
  emotion: `
suiteEmotion > [On vous sent touché.|Cette réponse vient du cœur.] [L'émotion est-elle une force pour un entraîneur ?|Vous laissez-vous souvent emporter ainsi ?]`,
  analyse: `
tactique > [Vous parlez d'organisation.|Revenons au jeu.] [Comment le travaillez-vous concrètement ?|Qu'est-ce que vos joueurs ont encore du mal à appliquer ?]`,
  merci: `
groupe > [Vous parlez beaucoup des autres.|Vous partagez volontiers le mérite.] [Qui mérite le plus d'être cité ?|Sur qui vous appuyez-vous au quotidien ?]`,
  calme: `
suiteCalme > [Vous paraissez serein.|Rien ne semble vous atteindre.] [Est-ce sincère ?|Rien ne vous empêche donc de dormir ?]`,
};
