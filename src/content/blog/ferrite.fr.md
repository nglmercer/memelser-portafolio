Ferrite vise l'expérience de Vite (serveur de développement avec HMR, compilation TypeScript, résolution npm, SSR et empaquetage pour la production) avec un unique binaire Rust, sans avoir besoin de Node.js. Le workspace compte 25 crates aux responsabilités séparées : résolveur, graphe de modules, transformation avec Oxc, serveur, HMR, CSS, assets, npm, bundler, SSR, cache et un exécuteur E2E maison basé sur Chromium.

## Démarrer

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

Les dépendances sont installées dans `.ferrite/npm/` au lieu de `node_modules` :

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## « Sans Node », avec nuances

Le projet définit le terme avec soin : *Rust opérationnel* signifie que l'usage normal ne nécessite aucun exécutable Node, npm, bun ou pnpm. Cela ne veut pas encore dire que tout est implémenté en Rust, ni que tous les profils de framework y répondent. L'état actuel par profil :

| Profil | Compilation | Node externe ? |
| --- | --- | --- |
| Applications vanilla | Rust | Non |
| React (expérimental) | Transformation native | Non |
| Vue 3.5.22 | Compilateur officiel embarqué dans rquickjs | Non par défaut (expérimental) |
| Svelte 5.39.6 | Compilateur officiel embarqué dans rquickjs | Non par défaut (expérimental) |

Pour Vue et Svelte, le compilateur officiel en JavaScript est compressé dans le binaire et exécuté avec un moteur embarqué. Pour prouver qu'aucun compilateur du projet n'est utilisé, les tests d'acceptation suppriment les fichiers du compilateur installés avant de compiler. Le runtime JavaScript dispose aussi d'un backend optionnel basé sur [napi-vm](/blog/napi-vm).

## Tester pour de vrai

`ferrite e2e` lance le serveur et exécute des tests dans Chromium avec un client CDP maison, et `ferrite compat` exécute des auto-vérifications en direct. Chaque affirmation du projet (« couvert par… ») renvoie à un document de preuve, et les exécuteurs d'acceptation rejettent les faux succès à zéro test.
