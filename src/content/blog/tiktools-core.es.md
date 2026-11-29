TikTools es una aplicación de escritorio y un host sin interfaz para TikTok LIVE: se conecta a salas en vivo, muestra el chat y la actividad, reparte puntos a los espectadores y ejecuta automatizaciones locales. La decisión de arquitectura de la que más depende todo es tener **un solo núcleo** que consumen todas las demás piezas.

## Un dueño del estado

El escritorio construye un único `AppCore`. Winit es dueño del bucle de eventos, Wry de la webview y una integración propia de la bandeja del sistema. La interfaz en Vue no recibe una base de datos ni un objeto de integración nativa: habla con el núcleo a través de una API de control JSON-RPC, la misma que usan la CLI y los agentes.

## Añadir una operación

Seguir una operación de punta a punta es un recorrido corto:

1. Se registra el método en `crates/tiktools-control-api/src/modules/`, con sus esquemas, política y metadatos de descubrimiento.
2. El manejador llega a `crates/tiktools-core/src/control/` y al servicio dueño del dato: la validación de dominio y las mutaciones persistentes viven ahí, no en el adaptador de transporte.
3. Se añade el envoltorio tipado en `tiktools-client`; una prueba de paridad compara la cobertura del SDK con la superficie registrada.
4. El frontend lo consume desde `control-client.ts`.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

Esa prueba de paridad existe para que un método registrado sin su envoltorio tipado no pase desapercibido.

## Headless de verdad

`host --ipc`, `host --stdio` y `--standalone` crean un host sin interfaz con su propio dueño; los comandos normales de la CLI se conectan al dueño que ya está en marcha. Así todos los clientes observan la misma operación y la misma ruta de eventos.

## Extensible sin recompilar

Las automatizaciones en JavaScript corren en un entorno aislado con [napi-vm](?view=blog&post=napi-vm), y los plugins se descubren en tiempo de ejecución (nativos, de proceso y, opcionalmente, WASM). La persistencia usa SQLite y el repositorio exige `cargo clippy -D warnings`, Vitest y pruebas de extremo a extremo con Playwright.
