# Les interviews

Tout est calculé dans le navigateur, à partir de la graine de la carrière et des faits enregistrés. Aucun service extérieur.

| Fichier (`src/carriere/presse/`) | Rôle                                                                                                                   |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `questions.js`                   | 132 sujets, relances selon le ton de la réponse précédente                                                             |
| `questionsSuite.js`              | D'autres angles pour les mêmes sujets ; 779 modèles de questions en tout                                               |
| `reponses.js`                    | 561 réponses rangées par registre et par ton (13 tons)                                                                 |
| `texte.js`                       | Formulations au choix `[a\|b]`, trous `{adv}`, accords de « de », « à », « que »                                       |
| `journalistes.js`                | 9 profils, 12 journalistes et médias fictifs, entrées en matière                                                       |
| `faits.js`                       | Ce qui est vrai aujourd'hui : match, série, classement, coupes, joueurs, marché, bancs, finances, déclarations passées |
| `entretien.js`                   | Invitation, choix de la question et des réponses, refus, délégation, départ, article final                             |
| `consequences.js`                | Effets d'une réponse, plafonnés par entretien, et déclarations retenues                                                |
| `relations.js`                   | Avis des médias, des supporters, image, relation avec chaque joueur ; tout revient lentement à l'équilibre             |

- Une question n'est posée que si toutes ses valeurs existent. Ajouter un sujet : l'écrire dans `questions.js`, puis le signaler avec `dire()` dans `faits.js`.
- Une ligne de question commence par le registre de ses réponses ; il faut au moins quatre tons utilisables avec les mêmes valeurs.
- Les faits sont figés le jour de l'invitation et effacés à la fin. La sauvegarde garde quatorze entretiens (identifiants et valeurs, jamais les textes).
- L'invitation retient le calendrier : il faut participer, envoyer l'adjoint ou refuser. Elle n'est lancée que si au moins cinq questions différentes sont possibles.
- Une question posée ne revient pas pendant six conférences, tant qu'une autre convient.
- Les nouvelles recrues sont présentées ensemble, une fois leur inscription terminée.
- Refuser coûte un à deux points auprès des médias, partir en cours deux points. Une réponse ne décide jamais seule d'un licenciement.
- Mémoire : ambition affichée, soutien ou critique d'un joueur, promesse de temps de jeu, confiance aux jeunes, pique à un confrère. Elles reviennent après vingt-cinq jours, avec la date.
- Un joueur soutenu en public accepte un peu mieux une prolongation ; un joueur critiqué, un peu moins. Un public conquis remplit un peu mieux le stade.
