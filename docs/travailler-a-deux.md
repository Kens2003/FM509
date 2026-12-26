# Travailler à deux

## Inviter l'autre

Sur GitHub : **Settings → Collaborators → Add people**. Il accepte l'invitation, relie GitHub à son Claude, puis choisit ce dépôt.

## Chaque tâche

1. Demander à Claude de partir de la dernière version de `main`.
2. Tester le jeu en local avec `npm run dev`.
3. Claude lance les vérifications, pousse directement sur `main`, puis contrôle le résultat sur GitHub.

Pas de branche ni de pull request, sauf demande contraire. Les règles complètes sont dans [CLAUDE.md](../CLAUDE.md).

Répartition proposée : une personne sur le moteur de match, l'autre sur la gestion et les écrans.

## Mettre le jeu en ligne

Avec un hébergeur relié au dépôt (Cloudflare Pages, Netlify ou Vercel) :

| Réglage            | Valeur          |
| ------------------ | --------------- |
| Branche principale | `main`          |
| Commande           | `npm run build` |
| Dossier publié     | `dist`          |

Chaque changement de `main` met à jour le lien principal. Si une branche est créée sur demande, elle peut avoir son propre lien d'essai.
