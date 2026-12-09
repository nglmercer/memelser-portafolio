napi-vm 在由 Rust 编写的引擎中运行 JavaScript。它拥有自己的解析器、解释器、字节码引擎、ECMAScript 内置对象、模块系统和语言服务，并可嵌入 Node.js、Rust 或 WebAssembly。在 `crates/` 和 `src/` 中合计超过 18 万行 Rust 代码。

## 从文本到结果

访客程序要经过四个阶段，每个阶段都在各自的模块中：

| 阶段 | 模块 | 职责 |
| --- | --- | --- |
| 词法分析器 | `lexer.rs` | Token 与源码位置 |
| 语法分析器 | `parser/` | AST 构建与校验 |
| 字节码 | `bytecode/` | 编译、校验与执行 |
| 解释器 | `interpreter/` | 调用、环境、模块与任务 |

字节码处理它所支持的形式；尚未覆盖的部分会回退到语义相同的 AST 解释器。对象共享描述其键布局的“shape”，内联缓存会在读取属性前检查 shape。

## 内存：引用计数与显式循环回收

对象图使用引用计数，外加在静止点运行的显式循环回收。这有代价：捕获访客值的原生代码必须用 `RootPin` 固定它们，因为回收器无法看到 Rust 闭包内部。这一点作为规则记录在仓库中，与所有权回归测试放在一起。

## 权限：默认什么都没有

内核不会自行安装文件系统或网络 API。集成被拆成三个步骤，在应用配置中值得分开对待：

1. 一个 Cargo feature 让某个实现可用。
2. Builder 调用或绑定方法决定安装哪些能力。
3. 权限授予（permission grants）授权具体操作。

安全指南主张使用参数经过校验的小操作，而不是任意宿主对象或不加限制的 `require`。它对局限也很坦率：循环上限不是操作系统的 CPU 配额，分配守卫也不是进程内存的硬上限。硬性限制需要进程级隔离。

## 使用方法

```js
const { Vm } = require('./index.js');
const vm = new Vm();
try {
  vm.setGlobal('price', 21);
  const result = vm.run('price * 2');
  console.log(result); // "42": run() returns formatted text
} finally {
  vm.dispose();
}
```

TikTools 用它来在沙箱中运行 JavaScript 自动化。
