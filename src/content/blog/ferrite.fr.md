Ferrite vise l'expérience de Vite (un serveur de dev avec HMR, compilation TypeScript, résolution npm, SSR et bundling de production) sous la forme d'un seul binaire Rust qui n'a pas besoin de Node.js. Le workspace compte 25 crates aux responsabilités séparées : resolver, graphe de modules, transform basé sur Oxc, serveur, HMR, CSS, assets, npm, bundler, SSR, cache et son propre runner E2E basé sur Chromium.

## Pour commencer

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

## « Sans Node », avec des réserves

Le projet définit le terme avec soin : *opérationnellement Rust-only* signifie que l'usage normal n'a pas besoin d'un exécutable Node, npm, bun ou pnpm. Cela ne signifie pas encore que tout est implémenté en Rust, ni que chaque profil de framework satisfait à l'exigence. L'état actuel par profil :

| Profil | Compilation | Node externe ? |
| --- | --- | --- |
| Apps Vanilla | Rust | Non |
| React (expérimental) | Transform natif | Non |
| Vue 3.5.22 | Compilateur officiel embarqué dans rquickjs | Pas par défaut (expérimental) |
| Svelte 5.39.6 | Compilateur officiel embarqué dans rquickjs | Pas par défaut (expérimental) |

Pour Vue et Svelte, le compilateur JavaScript officiel est compressé dans le binaire et exécuté par un moteur embarqué. Pour prouver qu'aucun compilateur côté projet n'est utilisé, les tests d'acceptation suppriment les fichiers du compilateur installé avant de compiler. Le runtime JavaScript dispose aussi d'un backend optionnel construit sur [napi-vm](?view=blog&post=napi-vm).

## Le tester vraiment

`ferrite e2e` démarre le serveur et lance des tests dans Chromium via son propre client CDP, et `ferrite compat` exécute des auto-vérifications en direct. Chaque affirmation du projet (« couvert par… ») renvoie à un document de preuve, et les runners d'acceptation rejettent les faux succès des exécutions sans aucun test.
