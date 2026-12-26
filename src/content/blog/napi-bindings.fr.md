J'ai publié ou commencé plus de quinze bindings Rust vers Node.js avec [napi-rs](https://github.com/napi-rs/napi-rs) : `webview-napi`, `tray-icon-node`, `rdev-node`, `miniaudio-node`, `cpal-napi`, `nokhwa-node`, `rfd-napi`, `rqbit-napi`, `napi_webrtc`, `sqlite-napi`, `stdio_napi`, `three-d-napi`, `napi-router` et `napi-vm` lui-même, entre autres. Plusieurs sont sur npm. Je maintiens aussi un template, `napi-template`, pour ne pas répéter le scaffolding.

## Le schéma : une couche fine et typée

Un binding utile ne réexporte pas toute une bibliothèque : il choisit une petite surface et la type bien. `webview-napi` en est un exemple. Il enveloppe deux composants de Tauri, Tao (fenêtres) et Wry (webviews), en trois couches :

| Couche | Bibliothèque | Comment y accéder |
| --- | --- | --- |
| Boucle d'événements | tao | `Application`, `EventLoop` |
| Fenêtre | tao | `BrowserWindow`, `WindowBuilder` |
| Webview | wry | `Webview`, `WebViewBuilder` |

Il propose deux niveaux d'API sur le même cœur : un niveau haut, où `Application` crée les fenêtres et possède la boucle d'événements, et un niveau bas avec des builders pour qui a besoin d'un contrôle total. Il fonctionne dans Node.js, Bun et Deno.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## Qui possède quoi

La partie difficile est rarement la conversion de types ; c'est la propriété (ownership). Dans napi-vm, les valeurs invitées vivent dans un contexte propriétaire, et les worker threads renvoient des données hôte ou des enregistrements de fin à ce propriétaire sans toucher à des valeurs invitées arbitraires. Les exports de buffers natifs sont des copies possédées. Dans webview-napi, la boucle d'événements système appartient à une seule couche. Des règles simples, écrites dans la documentation, évitent le genre de courses qu'il est presque impossible de déboguer ensuite.

## Faire avancer l'écosystème

J'ai aussi contribué à napi-rs : un changement pour déclarer explicitement le format du module lors de la compilation de bindings natifs ([#3463](https://github.com/napi-rs/napi-rs/pull/3463)), fusionné dans le projet d'origine.
