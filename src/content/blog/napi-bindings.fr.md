J'ai publié ou démarré plus de quinze bindings de Rust vers Node.js avec [napi-rs](https://github.com/napi-rs/napi-rs) : `webview-napi`, `tray-icon-node`, `rdev-node`, `miniaudio-node`, `cpal-napi`, `nokhwa-node`, `rfd-napi`, `rqbit-napi`, `napi_webrtc`, `sqlite-napi`, `stdio_napi`, `three-d-napi`, `napi-router` et `napi-vm` lui-même, entre autres. Plusieurs sont sur npm. J'ai aussi un modèle, `napi-template`, pour ne pas refaire l'échafaudage à chaque fois.

## Le schéma : une couche fine et typée

Un binding utile ne réexpose pas toute la bibliothèque : il choisit une petite surface et la type bien. `webview-napi` en est un exemple. Il enveloppe deux composants de Tauri, Tao (fenêtres) et Wry (webviews), en trois couches :

| Couche | Bibliothèque | Accès |
| --- | --- | --- |
| Boucle d'événements | tao | `Application`, `EventLoop` |
| Fenêtre | tao | `BrowserWindow`, `WindowBuilder` |
| Webview | wry | `Webview`, `WebViewBuilder` |

Il propose deux niveaux d'API sur le même cœur : un niveau haut, où `Application` crée les fenêtres et possède la boucle d'événements, et un niveau bas avec des *builders* pour qui veut un contrôle total. Il fonctionne sur Node.js, Bun et Deno.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## Qui possède quoi

Le plus dur n'est presque jamais de convertir les types ; c'est la propriété. Dans napi-vm, les valeurs de l'invité vivent dans un contexte propriétaire, et les threads de travail lui renvoient des données de l'hôte ou des enregistrements de fin, sans toucher à des valeurs arbitraires de l'invité. Les exports de buffers natifs sont des copies à part entière. Dans webview-napi, la boucle d'événements du système appartient à une seule couche. Des règles simples, écrites dans la documentation, évitent les courses qu'il est ensuite presque impossible de déboguer.

## Pousser l'écosystème

J'ai aussi contribué à napi-rs : un changement pour indiquer explicitement le format de module lors de la compilation de bindings natifs ([#3463](https://github.com/napi-rs/napi-rs/pull/3463)), intégré au projet d'origine.
