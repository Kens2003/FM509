# Corrections d’après l’audit FM509

- Date et heure UTC — 2027-01-01 22:16
- Responsable humain — Kensley
- Contributions et outils — commande et signalements : Kensley ; analyse, code, tests et rapport : Claude Code
- Mission ou version — PDF « FM509 — Prompt de corrections », départ fb687c9
- PDF détaillé — [001-20270101-220623Z-kensley-corrections-audit.pdf](001-20270101-220623Z-kensley-corrections-audit.pdf)

## Volet — comptes, sauvegardes et mercato

- Objectif et résultat — un retour dans un ancien club ne bloque plus les comptes ; deux onglets ne s’écrasent plus ; option d’achat levable ; salaire plancher ; bonus couverts ; échange différé atomique ; retraite moins brutale.
- Fichiers touchés — src/carriere/ (finances, clauses, monde, negociations, marche, regles, menage, joueurs, saisons, recruteur), src/interface/ (stockage, sauvegardes, application, joueur, sources), coquille.css

## Volet — matchs et postes

- Objectif et résultat — penaltys détaillés à 78,7 % au lieu de 40 % ; second jaune et minutes distinctes en calcul rapide ; note au poste ; Eric Garcia défenseur central.
- Fichiers touchés — src/moteur/ (config, gestes, gardien), src/saison/matchRapide.js, src/tactique/onze.js, composition.js, raccordement.js, tactique.js, src/donnees/configuration/postesProches.js (fichier partagé)

## Volet — objectifs et coach de l’année

- Objectif et résultat — objectifs selon la capacité du club ; « Coach de l’année » à la cérémonie du Ballon d’or (version à trois critères).
- Fichiers touchés — src/carriere/objectifs.js, src/carriere/recompenses/ (coach, ballonOr), saisons.js, ballonDor.js
- Outil — outils/managerControle.js : la situation « deux offres » ferme les dossiers antérieurs

## Bilan commun

- Vérifications — npm test 352/352, puis 2 tests ajoutés réussis à part ; build, data:validate, analyser 20, simuler 10 et saison réussis ; navigateur et mobile non exécutés
- À tester — conflit entre deux onglets, bouton « Lever l’option », note au poste, carte « Coach de l’année »
- Pour l’autre membre — la commande n’est pas entièrement traitée : le registre complet est en section 6 du PDF ; anciennes sauvegardes lisibles
