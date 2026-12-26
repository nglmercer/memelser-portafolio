TikTools est une application de bureau et un hôte headless pour TikTok LIVE : il se connecte aux salons en direct, affiche le chat et l'engagement, attribue des points aux spectateurs et exécute des automatisations locales. La décision d'architecture sur laquelle tout repose est d'avoir **un seul cœur** que toutes les autres pièces consomment.

## Un seul propriétaire de l'état

Le bureau construit un unique `AppCore`. Winit possède la boucle d'événements, Wry la webview, et une intégration dédiée gère la zone de notification système. L'interface Vue ne reçoit jamais une base de données ou un objet d'intégration native : elle parle au cœur via une API de contrôle JSON-RPC, la même utilisée par la CLI et par les agents.

## Ajouter une opération

Retracer une opération de bout en bout est un parcours court :

1. La méthode est enregistrée dans `crates/tiktools-control-api/src/modules/`, avec ses schémas, sa politique et ses métadonnées de découverte.
2. Le handler aboutit dans `crates/tiktools-core/src/control/` et au service propriétaire des données : la validation de domaine et les mutations persistantes vivent là, pas dans l'adaptateur de transport.
3. Un wrapper typé est ajouté dans `tiktools-client` ; un test de parité compare la couverture du SDK à la surface enregistrée.
4. Le frontend le consomme depuis `control-client.ts`.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

Ce test de parité existe pour qu'une méthode enregistrée sans son wrapper typé ne passe pas inaperçue.

## Réellement headless

`host --ipc`, `host --stdio` et `--standalone` créent un hôte headless avec son propre propriétaire ; les commandes CLI ordinaires se rattachent au propriétaire déjà en cours d'exécution. Ainsi, chaque client observe la même opération et le même chemin d'événements.

## Extensible sans recompiler

Les automatisations JavaScript tournent dans un bac à sable avec [napi-vm](?view=blog&post=napi-vm), et les plugins sont découverts à l'exécution (natifs, processus et, en option, WASM). La persistance utilise SQLite, et le dépôt impose `cargo clippy -D warnings`, Vitest et des tests de bout en bout Playwright.
