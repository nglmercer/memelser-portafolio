napi-vm runs JavaScript inside an engine written in Rust. It has its own parser, interpreter, bytecode engine, ECMAScript builtins, module system and language service, and it embeds in Node.js, Rust or WebAssembly. Across `crates/` and `src/` it adds up to more than 180,000 lines of Rust.

## From text to result

A guest program goes through four stages, each in its own module:

| Stage | Module | Responsibility |
| --- | --- | --- |
| Lexer | `lexer.rs` | Tokens and source positions |
| Parser | `parser/` | AST construction and validation |
| Bytecode | `bytecode/` | Compilation, verification and execution |
| Interpreter | `interpreter/` | Calls, environments, modules and jobs |

Bytecode handles the forms it supports; anything it doesn't cover yet falls back to an AST interpreter with the same semantics. Objects share "shapes" that describe their key layout, and inline caches check the shape before reading a property.

## Memory: reference counting and explicit cycles

Object graphs use reference counting plus an explicit cycle collection that runs at a quiescent point. It has a cost: native code that captures guest values must pin them with `RootPin`, because the collector can't see inside a Rust closure. It's documented as a rule in the repository, alongside the ownership regression tests.

## Permissions: nothing by default

The core doesn't install filesystem or network APIs on its own. Integration is split into three steps that are worth keeping separate in an application's configuration:

1. A Cargo feature makes an implementation available.
2. Builder calls or binding methods choose which capabilities get installed.
3. Permission grants authorize specific operations.

The security guide pushes for small operations with validated arguments, rather than arbitrary host objects or an unrestricted `require`. It's also clear about limits: a loop cap is not an OS CPU quota, and an allocation guard is not a hard process memory cap. Hard limits need process-level isolation.

## Using it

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

TikTools uses it to run JavaScript automations in a sandbox.
