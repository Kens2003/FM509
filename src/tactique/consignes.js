/**
 * Consignes telles qu'un manager les lit : quatre phases de jeu, des choix nommés, et ce que chacun change. Chaque
 * choix est une valeur d'un axe du moteur (0 à 100) ; une valeur intermédiaire reste valable et se range dans le choix
 * le plus proche, sans être modifiée. Aucun accès à la page.
 */
/** [valeur, nom, effet attendu]. */
export const PHASES = [
  {
    id: 'construction',
    nom: 'Construction',
    axes: [
      [
        'verticalite',
        'Direction du jeu',
        [
          [
            15,
            'Construction patiente',
            'Le ballon circule jusqu’à trouver un joueur libre. Peu de pertes, attaques lentes.',
          ],
          [50, 'Équilibrée', 'L’équipe avance quand l’occasion se présente.'],
          [72, 'Verticale', 'Première idée : jouer devant. Attaques plus rapides, ballon moins longtemps gardé.'],
          [93, 'Très directe', 'Le ballon atteint vite les attaquants. Beaucoup de duels et de ballons rendus.'],
        ],
      ],
      [
        'tempo',
        'Rythme',
        [
          [22, 'Posé', 'On souffle avec le ballon. L’adversaire a le temps de se replacer.'],
          [50, 'Normal', 'Le rythme suit l’action.'],
          [70, 'Soutenu', 'Le bloc adverse se replace moins bien, vos joueurs aussi.'],
          [90, 'Très élevé', 'Tout va vite : occasions soudaines, fatigue et passes manquées.'],
        ],
      ],
      [
        'soutien',
        'Soutien au porteur',
        [
          [20, 'À distance', 'Peu d’appuis courts, plus de joueurs déjà devant.'],
          [50, 'Normal', 'Un ou deux appuis proches.'],
          [72, 'Proche', 'Toujours une solution courte. Moins de monde devant le ballon.'],
          [92, 'Très proche', 'Triangles serrés autour du porteur. Les espaces lointains sont délaissés.'],
        ],
      ],
      [
        'risque',
        'Prise de risque',
        [
          [15, 'Passe sûre', 'On ne force pas la dernière passe.'],
          [50, 'Mesurée', 'Les joueurs jugent eux-mêmes.'],
          [72, 'Audacieuse', 'Davantage de passes dans l’intervalle, donc davantage d’interceptions.'],
          [92, 'Tout tenter', 'Chaque ouverture est jouée. Beaucoup de ballons perdus devant.'],
        ],
      ],
    ],
  },
  {
    id: 'progression',
    nom: 'Progression',
    axes: [
      [
        'largeur',
        'Largeur',
        [
          [20, 'Resserrée', 'Combinaisons dans l’axe, couloirs laissés aux latéraux.'],
          [50, 'Normale', 'Les ailiers tiennent leur couloir sans s’y coller.'],
          [75, 'Large', 'Le bloc adverse s’étire. L’axe est moins occupé à la perte.'],
          [94, 'Très large', 'Deux joueurs sur les lignes de touche. Axe ouvert si le ballon est perdu.'],
        ],
      ],
      [
        'renversements',
        'Changements d’aile',
        [
          [15, 'Rares', 'On insiste du même côté.'],
          [50, 'Selon le jeu', 'On change de côté quand il se libère.'],
          [74, 'Fréquents', 'Le côté faible est cherché. Passes longues, donc plus difficiles.'],
          [94, 'Systématiques', 'On renverse dès que possible. Exige de bons passeurs.'],
        ],
      ],
      [
        'lateraux',
        'Latéraux',
        [
          [12, 'En couverture', 'Ils restent derrière. Peu de largeur, peu de contres subis.'],
          [50, 'Équilibrés', 'L’un monte, l’autre surveille.'],
          [74, 'Offensifs', 'Ils dédoublent souvent. Leur couloir s’ouvre à la perte.'],
          [94, 'Très hauts', 'Ils jouent comme des ailiers. Les centraux sont seuls à la perte.'],
        ],
      ],
      [
        'combinaisons',
        'Combinaisons',
        [
          [15, 'Simples', 'Une passe, puis on se replace.'],
          [50, 'Naturelles', 'Une-deux quand la course suit la passe.'],
          [74, 'Recherchées', 'Le passeur repart aussitôt. Le milieu se vide un instant.'],
          [94, 'Permanentes', 'Une-deux et remises en série. Très exigeant techniquement.'],
        ],
      ],
    ],
  },
  {
    id: 'finition',
    nom: 'Dernier tiers',
    axes: [
      [
        'centres',
        'Centres',
        [
          [15, 'Rares', 'On cherche l’axe ou la passe en retrait.'],
          [45, 'Mesurés', 'On centre si quelqu’un est placé.'],
          [70, 'Fréquents', 'Le ballon part vite dans la surface. Utile avec un bon joueur de tête.'],
          [92, 'Dès que possible', 'Chaque débordement finit par un centre. Beaucoup sont repoussés.'],
        ],
      ],
      [
        'tirs',
        'Tirs',
        [
          [12, 'De près', 'On garde le ballon jusqu’à une vraie occasion.'],
          [50, 'Bien placés', 'Chacun tire quand il se sent en position.'],
          [74, 'De loin aussi', 'Plus de frappes, de moins bonne qualité.'],
          [94, 'À vue', 'On tire dès que le but est visible.'],
        ],
      ],
      [
        'appels',
        'Appels en profondeur',
        [
          [15, 'Dans les pieds', 'Les attaquants viennent au ballon.'],
          [50, 'Variés', 'Appels et décrochages alternent.'],
          [74, 'Dans le dos', 'La défense adverse recule. Hors-jeu plus fréquents.'],
          [94, 'Incessants', 'Toujours un départ derrière la ligne. Très fatigant.'],
        ],
      ],
      [
        'surface',
        'Présence dans la surface',
        [
          [12, 'Un seul joueur', 'Les milieux restent en couverture.'],
          [50, 'Deux ou trois', 'Un milieu accompagne l’action.'],
          [74, 'En nombre', 'Les milieux se projettent. L’entrée de la surface se vide.'],
          [94, 'Tout le monde', 'On remplit la surface. Contre adverse très dangereux.'],
        ],
      ],
    ],
  },
  {
    id: 'defense',
    nom: 'Sans ballon',
    axes: [
      [
        'hauteur',
        'Hauteur du bloc',
        [
          [18, 'Bas', 'L’équipe défend près de sa surface. Peu d’espace dans le dos.'],
          [48, 'Médian', 'On attend l’adversaire à hauteur du milieu.'],
          [70, 'Haut', 'L’adversaire est loin du but, mais l’espace s’ouvre derrière les défenseurs.'],
          [90, 'Très haut', 'Toute l’équipe défend dans le camp adverse. Une passe suffit à la prendre à revers.'],
        ],
      ],
      [
        'pression',
        'Pressing',
        [
          [20, 'Attendre', 'On garde les places et on ferme les passes.'],
          [50, 'Pression modérée', 'Un joueur sort sur le porteur.'],
          [74, 'Pressing haut', 'Récupération plus haute, mais fatigue accrue et espace dans le dos.'],
          [93, 'Harcèlement intense', 'Deux joueurs sortent sans cesse. Très coûteux après l’heure de jeu.'],
        ],
      ],
      [
        'reaction',
        'À la perte du ballon',
        [
          [12, 'Se replacer', 'Tout le monde revient derrière le ballon.'],
          [45, 'Gêner le porteur', 'Le plus proche ralentit la relance.'],
          [72, 'Contre-pressing', 'Quelques secondes de chasse avant de se replacer.'],
          [96, 'Reconquête immédiate', 'On chasse à plusieurs. Si l’adversaire en sort, le contre est ouvert.'],
        ],
      ],
      [
        'compacite',
        'Écart entre les lignes',
        [
          [25, 'Espacées', 'Terrain mieux occupé, intervalles plus grands.'],
          [52, 'Normales', 'Distances habituelles.'],
          [70, 'Serrées', 'L’axe est fermé, les côtés sont plus libres.'],
          [90, 'Très serrées', 'Un bloc court. L’adversaire change d’aile facilement.'],
        ],
      ],
      [
        'repli',
        'Repli des attaquants',
        [
          [12, 'Ils restent devant', 'Prêts pour le contre. Les latéraux défendent seuls.'],
          [50, 'Repli normal', 'Ils ferment leur couloir.'],
          [74, 'Repli complet', 'Dix joueurs derrière le ballon. Le contre part de plus loin.'],
          [94, 'Collés au bloc', 'Aucun joueur devant à la récupération.'],
        ],
      ],
    ],
  },
];
const PAR_AXE = Object.fromEntries(PHASES.flatMap((p) => p.axes.map((a) => [a[0], a])));
export const axeDe = (id) => PAR_AXE[id];
/** Rang du choix le plus proche d'une valeur. */
export const choixDe = (axe, v) =>
  PAR_AXE[axe][2].reduce((b, x, i, l) => (Math.abs(x[0] - v) < Math.abs(l[b][0] - v) ? i : b), 0);
/** Une valeur entre deux choix est un réglage fin : elle est montrée telle quelle. */
export const estFin = (axe, v) => Math.abs(PAR_AXE[axe][2][choixDe(axe, v)][0] - v) > 4;
