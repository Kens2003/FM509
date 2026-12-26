# Travailler à deux

## Inviter l'autre

Sur GitHub : **Settings → Collaborators → Add people**. Il accepte l'invitation, relie GitHub à son Claude, puis choisit ce dépôt.

## Chaque tâche

1. Demander à Claude de partir de la dernière version de `main` et de créer une branche.
2. Tester le lien d'essai de la branche.
3. Fusionner dans `main`, puis supprimer la branche.

Répartition proposée : une personne sur le moteur de match, l'autre sur la gestion et les écrans.

## Mettre le jeu en ligne

Avec un hébergeur relié au dépôt (Cloudflare Pages, Netlify ou Vercel) :

| Réglage            | Valeur          |
| ------------------ | --------------- |
| Branche principale | `main`          |
| Commande           | `npm run build` |
| Dossier publié     | `dist`          |

Chaque changement de `main` met à jour le lien principal ; chaque branche peut avoir son propre lien d'essai.
