Ferrite は Vite の体験（HMR 付きの開発サーバー、TypeScript のコンパイル、npm の解決、SSR、本番バンドリング）を、Node.js を必要としない単一の Rust バイナリで目指している。ワークスペースには役割の分かれた 25 のクレートがある。リゾルバー、モジュールグラフ、Oxc ベースのトランスフォーム、サーバー、HMR、CSS、アセット、npm、バンドラー、SSR、キャッシュ、そして独自の Chromium ベースの E2E ランナーだ。

## はじめに

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

依存関係は `node_modules` ではなく `.ferrite/npm/` にインストールされる:

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## 「Node なし」、ただし但し書き付き

プロジェクトはこの言葉を慎重に定義している。*operational Rust-only* とは、通常の利用に Node、npm、bun、pnpm の実行ファイルが必要ないという意味だ。すべてが Rust で実装されているという意味でも、あらゆるフレームワークのプロファイルが要件を満たすという意味でもない。プロファイルごとの現状は次のとおり:

| プロファイル | コンパイル | 外部 Node? |
| --- | --- | --- |
| バニラアプリ | Rust | なし |
| React（実験的） | ネイティブトランスフォーム | なし |
| Vue 3.5.22 | rquickjs に組み込まれた公式コンパイラー | 既定では不要（実験的） |
| Svelte 5.39.6 | rquickjs に組み込まれた公式コンパイラー | 既定では不要（実験的） |

Vue と Svelte では、公式の JavaScript コンパイラーがバイナリに圧縮して同梱され、組み込みエンジンで実行される。プロジェクト側のコンパイラーが使われていないことを証明するため、受け入れテストはビルド前にインストール済みのコンパイラーファイルを削除する。JavaScript ランタイムには、[napi-vm](?view=blog&post=napi-vm) を土台にしたオプションのバックエンドもある。

## 実際にテストする

`ferrite e2e` はサーバーを起動し、独自の CDP クライアントを通じて Chromium でテストを実行する。`ferrite compat` はライブの自己チェックを実行する。プロジェクト内のあらゆる主張（「…でカバー済み」）は証拠文書を指しており、受け入れランナーはテストがゼロ件の実行による偽の成功を拒否する。
