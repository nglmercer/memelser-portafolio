Já publiquei ou iniciei mais de quinze bindings de Rust para Node.js com [napi-rs](https://github.com/napi-rs/napi-rs): `webview-napi`, `tray-icon-node`, `rdev-node`, `miniaudio-node`, `cpal-napi`, `nokhwa-node`, `rfd-napi`, `rqbit-napi`, `napi_webrtc`, `sqlite-napi`, `stdio_napi`, `three-d-napi`, `napi-router` e o próprio `napi-vm`, entre outros. Vários estão no npm. Também tenho um modelo, `napi-template`, para não repetir a estrutura inicial.

## O padrão: uma camada fina e tipada

Um binding útil não reexpõe a biblioteca inteira: escolhe uma superfície pequena e a tipa bem. O `webview-napi` é um exemplo. Ele envolve dois componentes do Tauri, Tao (janelas) e Wry (webviews), em três camadas:

| Camada | Biblioteca | Como se acessa |
| --- | --- | --- |
| Laço de eventos | tao | `Application`, `EventLoop` |
| Janela | tao | `BrowserWindow`, `WindowBuilder` |
| Webview | wry | `Webview`, `WebViewBuilder` |

Oferece dois níveis de API sobre o mesmo núcleo: um de alto nível, em que `Application` cria as janelas e é dona do laço de eventos, e outro de baixo nível com *builders* para quem precisa de controle total. Funciona em Node.js, Bun e Deno.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## Quem é dono de quê

A parte difícil quase nunca é converter tipos; é a propriedade. No napi-vm, os valores do convidado vivem em um contexto dono, e as threads de trabalho devolvem dados do host ou registros de conclusão a esse dono, sem tocar em valores arbitrários do convidado. As exportações de buffers nativos são cópias próprias. No webview-napi, o laço de eventos do sistema pertence a uma única camada. Regras simples e escritas na documentação evitam as corridas que depois são quase impossíveis de depurar.

## Empurrar o ecossistema

Também contribuí com o napi-rs: uma mudança para indicar explicitamente o formato de módulo ao compilar bindings nativos ([#3463](https://github.com/napi-rs/napi-rs/pull/3463)), integrada ao projeto original.
