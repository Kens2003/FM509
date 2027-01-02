# Monde vivant

Tout est tiré de la partie : aucun bonus caché, aucun résultat décidé d'avance, aucune opération lancée sans ordre du manager. Le hasard suit la graine de la carrière. Une ancienne sauvegarde démarre avec une mémoire vide ; le passé n'est pas inventé.

| Élément                | Règle                                                                                                                                    | Code                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Histoire du monde      | Faits datés et sans doublon (900 au plus), trajectoires des clubs, rivalités nées de confrontations répétées sur au moins quatre saisons | `src/carriere/chronique.js`   |
| Soins                  | Normal, prudent ou retour anticipé ; reprise limitée à 15 ou 30 minutes                                                                  | `src/carriere/medical.js`     |
| Analyste               | Cinq derniers matchs, faits et tendances séparés ; mémoire bornée des entraîneurs adverses                                               | `src/carriere/analyste.js`    |
| Rotation               | Conseils seulement, le onze n'est jamais modifié                                                                                         | `src/carriere/rotation.js`    |
| Reports                | Rares, motivés ; même match, nouveau créneau avec le repos respecté, sinon « non résolu »                                                | `src/competitions/reports.js` |
| Staff                  | Un club peut approcher un membre : le retenir ou le laisser partir                                                                       | `src/carriere/personnel.js`   |
| Plan à trois saisons   | Proposé le 10 juillet ou à l'arrivée dans un club ; aucune opération de marché à la réponse                                              | `src/carriere/projet.js`      |
| Staff des autres clubs | Marché d'été, un seul employeur par personne, effet léger                                                                                | `src/carriere/staffClubs.js`  |
| Population             | Arrivées et départs équilibrés, à moins de 2 % du départ                                                                                 | `src/carriere/demographie.js` |
| Récompenses            | Ballon d'or à six profils de jurés, Golden Boy, prix européens, entraîneurs                                                              | `src/carriere/recompenses/`   |

## Limites connues

- Le rapport d'analyste demande des matchs joués ; sans eux, il dit ce qui est inconnu.
- Les tirs ne sont pas enregistrés pour les matchs résolus rapidement : leur mesure vient du moteur complet.
