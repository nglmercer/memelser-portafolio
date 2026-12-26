TikTools 是面向 TikTok LIVE 的桌面应用和无头宿主：它连接直播间，展示聊天和互动数据，发放观众积分，并运行本地自动化。所有其他部分都依赖的架构决策是：只有**一个内核**，由其余每个部件共享。

## 唯一的状态所有者

桌面端只构建一个 `AppCore`。Winit 拥有事件循环，Wry 拥有 webview，而一个专门的集成模块处理系统托盘。Vue UI 从不会拿到数据库或原生集成对象：它通过 JSON-RPC 控制 API 与内核通信，CLI 和 agent 使用的也是同一套 API。

## 新增一个操作

端到端追踪一个操作，路径很短：

1. 方法注册在 `crates/tiktools-control-api/src/modules/` 中，连同它的 schema、策略（policy）和发现元数据。
2. 处理函数一路到达 `crates/tiktools-core/src/control/` 以及拥有数据的服务：领域校验和持久化变更都在那里，而不是在传输适配层。
3. 在 `tiktools-client` 中添加带类型的封装；一个一致性测试会比对 SDK 的覆盖范围与已注册的接口。
4. 前端从 `control-client.ts` 中调用它。

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

这个一致性测试的存在，是为了让“已注册但没有类型化封装”的方法不会悄无声息地漏掉。

## 真正的无头运行

`host --ipc`、`host --stdio` 和 `--standalone` 会创建一个拥有自己 owner 的无头宿主；普通的 CLI 命令则连接到已在运行的 owner。这样每个客户端观察到的都是同一个操作和同一条事件路径。

## 无需重新编译即可扩展

JavaScript 自动化在沙箱中运行，使用的是 [napi-vm](?view=blog&post=napi-vm)，插件则在运行时被发现（原生、进程，以及可选的 WASM）。持久化使用 SQLite，仓库还强制执行 `cargo clippy -D warnings`、Vitest 和 Playwright 端到端测试。
