TikTools is a desktop app and headless host for TikTok LIVE: it connects to live rooms, shows chat and engagement, awards viewer points and runs local automations. The architectural decision everything leans on is having **one core** that every other piece consumes.

## One owner of state

The desktop builds a single `AppCore`. Winit owns the event loop, Wry the webview, and a dedicated integration handles the system tray. The Vue UI is never handed a database or a native integration object: it talks to the core through a JSON-RPC control API, the same one used by the CLI and by agents.

## Adding an operation

Tracing an operation end to end is a short walk:

1. The method is registered in `crates/tiktools-control-api/src/modules/`, with its schemas, policy and discovery metadata.
2. The handler reaches `crates/tiktools-core/src/control/` and the service that owns the data: domain validation and persistent mutations live there, not in the transport adapter.
3. A typed wrapper is added in `tiktools-client`; a parity test compares the SDK's coverage with the registered surface.
4. The frontend consumes it from `control-client.ts`.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

That parity test exists so a registered method without its typed wrapper doesn't go unnoticed.

## Genuinely headless

`host --ipc`, `host --stdio` and `--standalone` create a headless host with its own owner; ordinary CLI commands attach to the owner that's already running. That way every client observes the same operation and the same event path.

## Extensible without recompiling

JavaScript automations run in a sandbox with [napi-vm](?view=blog&post=napi-vm), and plugins are discovered at runtime (native, process and, optionally, WASM). Persistence uses SQLite, and the repository enforces `cargo clippy -D warnings`, Vitest and Playwright end-to-end tests.
