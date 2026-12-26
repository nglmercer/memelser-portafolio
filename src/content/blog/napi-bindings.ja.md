[napi-rs](https://github.com/napi-rs/napi-rs) を使って、十五以上の Rust から Node.js へのバインディングを公開または着手してきた。`webview-napi`、`tray-icon-node`、`rdev-node`、`miniaudio-node`、`cpal-napi`、`nokhwa-node`、`rfd-napi`、`rqbit-napi`、`napi_webrtc`、`sqlite-napi`、`stdio_napi`、`three-d-napi`、`napi-router`、そして `napi-vm` 自体などだ。いくつかは npm にある。足場を繰り返さないようにテンプレートの `napi-template` も維持している。

## パターン: 薄く、型付けされた層

役に立つバインディングはライブラリ全体を再エクスポートしない。小さなサーフェスを選び、きちんと型を付ける。`webview-napi` はその例だ。Tauri の二つのコンポーネント、Tao（ウィンドウ）と Wry（ウェブビュー）を三つの層で包んでいる:

| 層 | ライブラリ | 到達方法 |
| --- | --- | --- |
| イベントループ | tao | `Application`、`EventLoop` |
| ウィンドウ | tao | `BrowserWindow`、`WindowBuilder` |
| ウェブビュー | wry | `Webview`、`WebViewBuilder` |

同じコアに対して二つの API レベルを提供する。`Application` がウィンドウを生成してイベントループを所有する高レベルなものと、完全な制御を必要とする人のためのビルダーを備えた低レベルなものだ。Node.js、Bun、Deno で動作する。

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## 何を誰が所有するか

難しいのは型の変換であることはほとんどなく、所有権だ。napi-vm ではゲストの値がオーナーコンテキストに存在し、ワーカースレッドはホストのデータや完了レコードをそのオーナーに送り返すが、任意のゲストの値には触れない。ネイティブバッファのエクスポートは所有権を持つコピーだ。webview-napi では、システムのイベントループは単一の層に属する。ドキュメントに書き留められた単純なルールが、後からデバッグするのがほぼ不可能な種類の競合を防ぐ。

## エコシステムを押し進める

napi-rs にも貢献した。ネイティブバインディングをビルドするときにモジュール形式を明示する変更（[#3463](https://github.com/napi-rs/napi-rs/pull/3463)）で、元のプロジェクトにマージされた。
