Já publiquei ou comecei mais de quinze bindings de Rust para Node.js com o [napi-rs](https://github.com/napi-rs/napi-rs): `webview-napi`, `tray-icon-node`, `rdev-node`, `miniaudio-node`, `cpal-napi`, `nokhwa-node`, `rfd-napi`, `rqbit-napi`, `napi_webrtc`, `sqlite-napi`, `stdio_napi`, `three-d-napi`, `napi-router` e o próprio `napi-vm`, entre outros. Vários estão no npm. Também mantenho um template, `napi-template`, para não repetir o scaffolding.

## O padrão: uma camada fina e tipada

Um binding útil não reexporta uma biblioteca inteira: ele escolhe uma superfície pequena e a tipa bem. `webview-napi` é um exemplo. Ele envolve dois componentes do Tauri, Tao (janelas) e Wry (webviews), em três camadas:

| Camada | Biblioteca | Como você acessa |
| --- | --- | --- |
| Event loop | tao | `Application`, `EventLoop` |
| Janela | tao | `BrowserWindow`, `WindowBuilder` |
| Webview | wry | `Webview`, `WebViewBuilder` |

Ele oferece dois níveis de API sobre o mesmo núcleo: um de alto nível, em que `Application` cria as janelas e é dono do event loop, e um de baixo nível com builders para quem precisa de controle total. Funciona no Node.js, no Bun e no Deno.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## Quem é dono do quê

A parte difícil raramente é converter tipos; é a propriedade (ownership). No napi-vm, os valores convidados vivem em um contexto dono, e as worker threads enviam dados do host ou registros de conclusão de volta a esse dono sem tocar em valores convidados arbitrários. As exportações de buffers nativos são cópias com dono. No webview-napi, o event loop do sistema pertence a uma única camada. Regras simples, escritas na documentação, evitam o tipo de corrida que é quase impossível de depurar depois.

## Empurrando o ecossistema

Também contribuí com o napi-rs: uma mudança para declarar explicitamente o formato do módulo ao compilar bindings nativos ([#3463](https://github.com/napi-rs/napi-rs/pull/3463)), mesclada no projeto original.
