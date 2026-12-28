# Travailler à deux

## Inviter l'autre

Sur GitHub : **Settings → Collaborators → Add people**. Il accepte l'invitation, relie GitHub à son Claude, puis choisit ce dépôt.

## Chaque tâche

1. Demander à Claude de partir de la dernière version de `main`, de consulter les rapports de [Jerry](rapports/Jerry/) et de [Kensley](rapports/Kensley/) et de confirmer qui pilote la session si nécessaire.
2. Tester le jeu en local avec `npm run dev`.
3. Claude peut répartir le travail sur plusieurs commits. À la fin de la demande, il vérifie l’ensemble et joint au dernier commit un seul rapport concis, avec une section par volet, dans le dossier du responsable, avec le prochain numéro de sa propre série, selon le [modèle commun](../CLAUDE.md#un-rapport-par-demande).
4. Si un volet touche au jeu, même légèrement, joindre au résumé Markdown un unique PDF détaillé de même nom et de même numéro, dans le même dossier et le même commit. Vérifier les pages et le lien relatif depuis le résumé. Pour une modification sans effet sur le jeu, conserver uniquement le Markdown. Toute correction de la même tâche met à jour ce rapport sans changer de numéro.
5. Claude pousse directement sur `main`, contrôle le résultat sur GitHub et donne les liens du commit, du Markdown et du PDF lorsque requis.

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
