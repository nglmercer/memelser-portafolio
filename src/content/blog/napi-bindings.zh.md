我用 [napi-rs](https://github.com/napi-rs/napi-rs) 发布或启动了超过十五个 Rust 到 Node.js 的绑定：其中包含 `webview-napi`、`tray-icon-node`、`rdev-node`、`miniaudio-node`、`cpal-napi`、`nokhwa-node`、`rfd-napi`、`rqbit-napi`、`napi_webrtc`、`sqlite-napi`、`stdio_napi`、`three-d-napi`、`napi-router` 以及 `napi-vm` 本身。其中有几个已经发布在 npm 上。我还维护一个模板 `napi-template`，这样就不必反复重搭脚手架。

## 模式：薄而带类型的封装层

一个有用的绑定不会把整个库原样再导出：它挑选一小块接口，并把它类型化好。`webview-napi` 就是一个例子。它把两个 Tauri 组件，Tao（窗口）和 Wry（webview），包在三层里：

| 层 | 库 | 访问方式 |
| --- | --- | --- |
| 事件循环 | tao | `Application`、`EventLoop` |
| 窗口 | tao | `BrowserWindow`、`WindowBuilder` |
| Webview | wry | `Webview`、`WebViewBuilder` |

它在同一个内核之上提供两个 API 层级：高层 API 中，`Application` 创建窗口并拥有事件循环；低层 API 则提供 builder，供需要完全控制的人使用。它可在 Node.js、Bun 和 Deno 中运行。

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## 谁拥有什么

困难的部分很少是类型转换，而是所有权（ownership）。在 napi-vm 中，访客值存放在一个 owner 上下文中，工作线程把宿主数据或完成记录发回该 owner，而不触碰任意访客值。导出的原生缓冲区是归 owner 所有的副本。在 webview-napi 中，系统事件循环只属于一个层。写在文档里的简单规则，可以避免那种事后几乎无法调试的竞态。

## 推动生态发展

我也向 napi-rs 提交了贡献：一项在构建原生绑定时显式声明模块格式的改动（[#3463](https://github.com/napi-rs/napi-rs/pull/3463)），已合并到原项目中。
