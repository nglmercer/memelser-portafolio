Ich habe mit [napi-rs](https://github.com/napi-rs/napi-rs) mehr als fünfzehn Rust-zu-Node.js-Bindings veröffentlicht oder begonnen: unter anderem `webview-napi`, `tray-icon-node`, `rdev-node`, `miniaudio-node`, `cpal-napi`, `nokhwa-node`, `rfd-napi`, `rqbit-napi`, `napi_webrtc`, `sqlite-napi`, `stdio_napi`, `three-d-napi`, `napi-router` und `napi-vm` selbst. Mehrere davon sind auf npm. Außerdem pflege ich eine Vorlage, `napi-template`, damit ich das Gerüst nicht immer wieder neu aufsetze.

## Das Muster: eine dünne, typisierte Schicht

Ein nützliches Binding re-exportiert nicht einfach eine ganze Bibliothek: Es wählt eine kleine Oberfläche und typisiert sie sauber. `webview-napi` ist ein Beispiel. Es umhüllt zwei Tauri-Komponenten, Tao (Fenster) und Wry (Webviews), in drei Schichten:

| Schicht | Bibliothek | Zugang |
| --- | --- | --- |
| Event-Loop | tao | `Application`, `EventLoop` |
| Fenster | tao | `BrowserWindow`, `WindowBuilder` |
| Webview | wry | `Webview`, `WebViewBuilder` |

Es bietet zwei API-Ebenen über demselben Kern: eine High-Level-Ebene, in der `Application` die Fenster erzeugt und die Event-Loop besitzt, und eine Low-Level-Ebene mit Buildern für alle, die volle Kontrolle brauchen. Es funktioniert in Node.js, Bun und Deno.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## Wem gehört was

Das Schwierige ist selten die Typkonvertierung, sondern Ownership. In napi-vm leben Gastwerte in einem Owner-Kontext, und Worker-Threads schicken Host-Daten oder Abschlussdatensätze an diesen Owner zurück, ohne beliebige Gastwerte anzufassen. Exportierte native Buffer sind Kopien, die dem Owner gehören. In webview-napi gehört die Event-Loop des Systems zu genau einer Schicht. Einfache Regeln, in der Dokumentation festgehalten, verhindern Race Conditions, die später kaum noch zu debuggen sind.

## Das Ökosystem voranbringen

Ich habe auch zu napi-rs beigetragen: eine Änderung, die das Modulformat beim Bauen nativer Bindings explizit angibt ([#3463](https://github.com/napi-rs/napi-rs/pull/3463)), gemerged im ursprünglichen Projekt.
