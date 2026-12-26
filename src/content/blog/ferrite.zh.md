Ferrite 的目标是带来 Vite 般的体验（带 HMR 的开发服务器、TypeScript 编译、npm 解析、SSR 和生产打包），但作为单个 Rust 二进制文件，不需要 Node.js。工作区包含 25 个职责各异的 crate：resolver、模块图、基于 Oxc 的转换、服务器、HMR、CSS、资源、npm、打包器、SSR、缓存，以及自己基于 Chromium 的 E2E 运行器。

## 快速上手

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

依赖会安装到 `.ferrite/npm/`，而不是 `node_modules`：

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## “不用 Node”，但有前提

项目对这个说法做了谨慎的界定：*operational Rust-only* 意味着日常使用不需要 Node、npm、bun 或 pnpm 可执行文件。它并不意味着一切都已用 Rust 实现，也不意味着每个框架配置都满足这一要求。各配置的当前状态：

| 配置 | 编译 | 需要外部 Node？ |
| --- | --- | --- |
| Vanilla 应用 | Rust | 否 |
| React（实验性） | 原生转换 | 否 |
| Vue 3.5.22 | 官方编译器嵌入 rquickjs | 默认不需要（实验性） |
| Svelte 5.39.6 | 官方编译器嵌入 rquickjs | 默认不需要（实验性） |

对于 Vue 和 Svelte，官方 JavaScript 编译器被压缩进二进制，并由嵌入式引擎运行。为了证明没有使用项目端的编译器，验收测试会在构建前删除已安装的编译器文件。JavaScript 运行时还有一个基于 [napi-vm](?view=blog&post=napi-vm) 的可选后端。

## 真正去测试它

`ferrite e2e` 会启动服务器，并通过自有的 CDP 客户端在 Chromium 中运行测试，`ferrite compat` 则执行实时自检。项目中的每一项断言（“由……覆盖”）都指向一份证据文档，而验收运行器会拒绝零测试运行带来的虚假成功。
