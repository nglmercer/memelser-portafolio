TikTools est une application de bureau et un hôte sans interface pour TikTok LIVE : elle se connecte aux salles en direct, affiche le chat et l'activité, distribue des points aux spectateurs et exécute des automatisations locales. La décision d'architecture dont tout dépend le plus est d'avoir **un seul cœur** que consomment toutes les autres pièces.

## Un seul propriétaire de l'état

Le bureau construit un unique `AppCore`. Winit possède la boucle d'événements, Wry la webview, et une intégration maison la zone de notification. L'interface Vue ne reçoit ni base de données ni objet d'intégration native : elle parle au cœur via une API de contrôle JSON-RPC, la même que celle utilisée par la CLI et les agents.

## Ajouter une opération

Suivre une opération de bout en bout est un parcours court :

1. La méthode est enregistrée dans `crates/tiktools-control-api/src/modules/`, avec ses schémas, sa politique et ses métadonnées de découverte.
2. Le gestionnaire arrive dans `crates/tiktools-core/src/control/` et au service propriétaire de la donnée : la validation du domaine et les mutations persistantes vivent là, pas dans l'adaptateur de transport.
3. On ajoute l'enveloppe typée dans `tiktools-client` ; un test de parité compare la couverture du SDK à la surface enregistrée.
4. Le frontend la consomme depuis `control-client.ts`.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

Ce test de parité existe pour qu'une méthode enregistrée sans son enveloppe typée ne passe pas inaperçue.

## Vraiment sans interface

`host --ipc`, `host --stdio` et `--standalone` créent un hôte sans interface avec son propre propriétaire ; les commandes normales de la CLI se connectent au propriétaire déjà en cours d'exécution. Ainsi, tous les clients observent la même opération et le même chemin d'événements.

## Extensible sans recompiler

Les automatisations JavaScript s'exécutent dans un environnement isolé avec [napi-vm](/blog/napi-vm), et les plugins sont découverts à l'exécution (natifs, de processus et, en option, WASM). La persistance utilise SQLite et le dépôt exige `cargo clippy -D warnings`, Vitest et des tests de bout en bout avec Playwright.
