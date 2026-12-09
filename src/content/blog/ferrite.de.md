Ferrite zielt auf das Vite-Erlebnis (ein Dev-Server mit HMR, TypeScript-Kompilierung, npm-Auflösung, SSR und Production-Bundling) als einzelnes Rust-Binary, das kein Node.js braucht. Der Workspace hat 25 Crates mit getrennten Zuständigkeiten: Resolver, Modulgraph, Oxc-basierte Transformation, Server, HMR, CSS, Assets, npm, Bundler, SSR, Cache und ein eigener Chromium-basierter E2E-Runner.

## Erste Schritte

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

Abhängigkeiten werden in `.ferrite/npm/` statt in `node_modules` installiert:

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## „Ohne Node", mit Einschränkungen

Das Projekt definiert den Begriff sorgfältig: *operational Rust-only* bedeutet, dass die normale Nutzung kein Node-, npm-, bun- oder pnpm-Executable braucht. Es bedeutet noch nicht, dass alles in Rust implementiert ist oder dass jedes Framework-Profil die Anforderung erfüllt. Der aktuelle Stand nach Profil:

| Profil | Kompilierung | Externes Node? |
| --- | --- | --- |
| Vanilla-Apps | Rust | Nein |
| React (experimentell) | Nativer Transform | Nein |
| Vue 3.5.22 | Offizieller Compiler eingebettet in rquickjs | Standardmäßig nicht (experimentell) |
| Svelte 5.39.6 | Offizieller Compiler eingebettet in rquickjs | Standardmäßig nicht (experimentell) |

Für Vue und Svelte wird der offizielle JavaScript-Compiler in das Binary gepackt und von einer eingebetteten Engine ausgeführt. Um zu belegen, dass kein projektseitiger Compiler verwendet wird, löschen die Abnahmetests die installierten Compilerdateien vor dem Build. Die JavaScript-Laufzeit hat außerdem ein optionales Backend auf Basis von [napi-vm](?view=blog&post=napi-vm).

## Es tatsächlich testen

`ferrite e2e` startet den Server und führt Tests in Chromium über einen eigenen CDP-Client aus, und `ferrite compat` führt Live-Selbstchecks durch. Jede Behauptung im Projekt („abgedeckt durch…") verweist auf ein Evidenzdokument, und die Abnahme-Runner weisen falsche Erfolge aus Läufen mit null Tests zurück.
