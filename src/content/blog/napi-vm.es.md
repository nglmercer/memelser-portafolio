napi-vm ejecuta JavaScript dentro de un motor escrito en Rust. Tiene su propio parser, intérprete, motor de bytecode, funciones nativas de ECMAScript, sistema de módulos y servicio de lenguaje, y se puede embeber en Node.js, en Rust o en WebAssembly. Entre `crates/` y `src/` suma más de 180 000 líneas de Rust.

## Del texto al resultado

Un programa invitado pasa por cuatro etapas, y cada una vive en su propio módulo:

| Etapa | Módulo | Responsabilidad |
| --- | --- | --- |
| Lexer | `lexer.rs` | Tokens y posiciones de origen |
| Parser | `parser/` | AST y validación |
| Bytecode | `bytecode/` | Compilación, verificación y ejecución |
| Intérprete | `interpreter/` | Llamadas, entornos, módulos y trabajos |

El bytecode cubre las formas de código que soporta; lo que todavía no cubre cae en un intérprete sobre el AST con la misma semántica. Los objetos comparten «formas» que describen la disposición de sus claves, y las cachés en línea comprueban la forma antes de leer una propiedad.

## Memoria: referencias contadas y ciclos explícitos

Los grafos de objetos usan conteo de referencias más una recolección explícita de ciclos, que se ejecuta en un punto de reposo. Tiene un coste: el código nativo que captura valores del invitado debe fijarlos con `RootPin`, porque el recolector no ve dentro de una clausura de Rust. Está documentado como regla en el repositorio, junto con las pruebas de regresión de propiedad.

## Permisos: nada por defecto

El núcleo no instala por su cuenta APIs de sistema de archivos ni de red. La integración se separa en tres pasos que conviene mantener distintos en la configuración de una aplicación:

1. Una *feature* de Cargo hace que una implementación esté disponible.
2. Llamadas del builder o métodos del binding eligen qué capacidades se instalan.
3. Las concesiones de permisos autorizan operaciones concretas.

La guía de seguridad insiste en exponer operaciones pequeñas con argumentos validados, y no objetos arbitrarios del host ni un `require` sin restricciones. También es clara con los límites: un tope de iteraciones no es una cuota de CPU del sistema operativo, y una protección de asignaciones no es un tope de memoria del proceso. Para límites duros hace falta aislamiento a nivel de proceso.

## Usarlo

```js
const { Vm } = require('./index.js');
const vm = new Vm();
try {
  vm.setGlobal('price', 21);
  const result = vm.run('price * 2');
  console.log(result); // "42": run() devuelve texto formateado
} finally {
  vm.dispose();
}
```

TikTools lo usa para ejecutar automatizaciones de JavaScript en un entorno aislado.
