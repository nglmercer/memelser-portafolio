TikTools ist eine Desktop-App und ein Headless-Host für TikTok LIVE: Es verbindet sich mit Live-Räumen, zeigt Chat und Engagement, vergibt Zuschauerpunkte und führt lokale Automationen aus. Die Architekturentscheidung, auf der alles aufbaut, ist **ein Kern**, den jeder andere Baustein nutzt.

## Ein Eigentümer des Zustands

Die Desktop-Version baut einen einzigen `AppCore`. Winit besitzt die Event-Loop, Wry das Webview, und eine eigene Integration kümmert sich um das System-Tray. Die Vue-UI bekommt nie eine Datenbank oder ein natives Integrationsobjekt in die Hand: Sie spricht über eine JSON-RPC-Control-API mit dem Kern – dieselbe, die auch die CLI und Agenten nutzen.

## Eine Operation hinzufügen

Eine Operation von Anfang bis Ende zu verfolgen ist ein kurzer Weg:

1. Die Methode wird in `crates/tiktools-control-api/src/modules/` registriert, zusammen mit ihren Schemas, ihrer Policy und ihren Discovery-Metadaten.
2. Der Handler reicht bis nach `crates/tiktools-core/src/control/` und zu dem Service, der die Daten besitzt: Domänenvalidierung und persistente Änderungen liegen dort, nicht im Transport-Adapter.
3. Ein typisierter Wrapper kommt in `tiktools-client` hinzu; ein Paritätstest vergleicht die Abdeckung des SDK mit der registrierten Oberfläche.
4. Das Frontend konsumiert ihn aus `control-client.ts`.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

Diesen Paritätstest gibt es, damit eine registrierte Methode ohne ihren typisierten Wrapper nicht unbemerkt bleibt.

## Wirklich headless

`host --ipc`, `host --stdio` und `--standalone` erzeugen einen Headless-Host mit eigenem Eigentümer; gewöhnliche CLI-Befehle hängen sich an den Eigentümer, der bereits läuft. So beobachtet jeder Client dieselbe Operation und denselben Event-Pfad.

## Erweiterbar ohne Neukompilieren

JavaScript-Automationen laufen in einer Sandbox mit [napi-vm](?view=blog&post=napi-vm), und Plugins werden zur Laufzeit entdeckt (nativ, Prozess und optional WASM). Für die Persistenz wird SQLite verwendet, und das Repository erzwingt `cargo clippy -D warnings`, Vitest und Playwright-End-to-End-Tests.
