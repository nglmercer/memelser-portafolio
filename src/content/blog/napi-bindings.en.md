I've published or started more than fifteen Rust-to-Node.js bindings with [napi-rs](https://github.com/napi-rs/napi-rs): `webview-napi`, `tray-icon-node`, `rdev-node`, `miniaudio-node`, `cpal-napi`, `nokhwa-node`, `rfd-napi`, `rqbit-napi`, `napi_webrtc`, `sqlite-napi`, `stdio_napi`, `three-d-napi`, `napi-router` and `napi-vm` itself, among others. Several are on npm. I also keep a template, `napi-template`, so I don't repeat the scaffolding.

## The pattern: a thin, typed layer

A useful binding doesn't re-export a whole library: it picks a small surface and types it well. `webview-napi` is an example. It wraps two Tauri components, Tao (windows) and Wry (webviews), in three layers:

| Layer | Library | How you reach it |
| --- | --- | --- |
| Event loop | tao | `Application`, `EventLoop` |
| Window | tao | `BrowserWindow`, `WindowBuilder` |
| Webview | wry | `Webview`, `WebViewBuilder` |

It offers two API levels over the same core: a high-level one, where `Application` creates the windows and owns the event loop, and a low-level one with builders for anyone who needs full control. It works in Node.js, Bun and Deno.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## Who owns what

The hard part is rarely converting types; it's ownership. In napi-vm, guest values live in an owner context, and worker threads send host data or completion records back to that owner without touching arbitrary guest values. Native buffer exports are owned copies. In webview-napi, the system event loop belongs to a single layer. Simple rules, written down in the docs, prevent the kind of races that are nearly impossible to debug later.

## Pushing the ecosystem

I've also contributed to napi-rs: a change to state the module format explicitly when building native bindings ([#3463](https://github.com/napi-rs/napi-rs/pull/3463)), merged into the original project.
