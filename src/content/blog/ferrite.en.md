Ferrite aims for the Vite experience (a dev server with HMR, TypeScript compilation, npm resolution, SSR and production bundling) as a single Rust binary that doesn't need Node.js. The workspace has 25 crates with separate responsibilities: resolver, module graph, Oxc-based transform, server, HMR, CSS, assets, npm, bundler, SSR, cache and its own Chromium-based E2E runner.

## Getting started

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

Dependencies are installed into `.ferrite/npm/` instead of `node_modules`:

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## "Without Node", with caveats

The project defines the term carefully: *operational Rust-only* means normal use doesn't need a Node, npm, bun or pnpm executable. It doesn't yet mean everything is implemented in Rust, or that every framework profile meets the requirement. The current state by profile:

| Profile | Compilation | External Node? |
| --- | --- | --- |
| Vanilla apps | Rust | No |
| React (experimental) | Native transform | No |
| Vue 3.5.22 | Official compiler embedded in rquickjs | Not by default (experimental) |
| Svelte 5.39.6 | Official compiler embedded in rquickjs | Not by default (experimental) |

For Vue and Svelte, the official JavaScript compiler is compressed into the binary and run by an embedded engine. To prove no project-side compiler is used, the acceptance tests delete the installed compiler files before building. The JavaScript runtime also has an optional backend built on [napi-vm](?view=blog&post=napi-vm).

## Actually testing it

`ferrite e2e` boots the server and runs tests in Chromium through its own CDP client, and `ferrite compat` runs live self-checks. Every claim in the project ("covered by…") points to an evidence document, and the acceptance runners reject false successes from zero-test runs.
