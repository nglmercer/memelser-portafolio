napi-vm führt JavaScript in einer in Rust geschriebenen Engine aus. Sie hat eigenen Parser, Interpreter, Bytecode-Engine, ECMAScript-Builtins, Modulsystem und Language Service und lässt sich in Node.js, Rust oder WebAssembly einbetten. Über `crates/` und `src/` hinweg kommt sie auf mehr als 180.000 Zeilen Rust.

## Vom Text zum Ergebnis

Ein Gastprogramm durchläuft vier Stufen, jede in einem eigenen Modul:

| Stufe | Modul | Aufgabe |
| --- | --- | --- |
| Lexer | `lexer.rs` | Tokens und Quelltextpositionen |
| Parser | `parser/` | Aufbau und Validierung des AST |
| Bytecode | `bytecode/` | Kompilierung, Verifikation und Ausführung |
| Interpreter | `interpreter/` | Aufrufe, Environments, Module und Jobs |

Bytecode deckt die Formen ab, die er unterstützt; alles, was er noch nicht abdeckt, fällt auf einen AST-Interpreter mit derselben Semantik zurück. Objekte teilen sich „Shapes", die ihr Schlüssellayout beschreiben, und Inline-Caches prüfen das Shape, bevor sie eine Property lesen.

## Speicher: Referenzzählung und explizite Zyklen

Objektgraphen nutzen Referenzzählung plus eine explizite Zyklusbereinigung, die an einem Ruhepunkt läuft. Das hat einen Preis: Nativer Code, der Gastwerte festhält, muss sie mit `RootPin` pinnen, weil der Collector nicht in eine Rust-Closure hineinsehen kann. Das ist im Repository als Regel dokumentiert, zusammen mit den Ownership-Regressionstests.

## Berechtigungen: standardmäßig nichts

Der Kern installiert von sich aus keine Dateisystem- oder Netzwerk-APIs. Die Integration ist in drei Schritte aufgeteilt, die man in der Konfiguration einer Anwendung getrennt halten sollte:

1. Ein Cargo-Feature stellt eine Implementierung bereit.
2. Builder-Aufrufe oder Binding-Methoden wählen aus, welche Fähigkeiten installiert werden.
3. Permission-Grants autorisieren konkrete Operationen.

Der Security-Leitfaden plädiert für kleine Operationen mit validierten Argumenten statt beliebiger Host-Objekte oder eines uneingeschränkten `require`. Er benennt auch die Grenzen klar: Ein Loop-Cap ist kein CPU-Kontingent des Betriebssystems, und ein Allocation-Guard ist keine harte Speichergrenze für den Prozess. Harte Grenzen brauchen Isolation auf Prozessebene.

## Verwendung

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

TikTools nutzt sie, um JavaScript-Automationen in einer Sandbox auszuführen.
