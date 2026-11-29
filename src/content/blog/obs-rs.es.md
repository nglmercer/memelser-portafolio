obs-rs nació como un motor de transmisión y grabación inspirado en OBS Studio, escrito en Rust desde cero y con una regla estricta: ni una línea de C o C++ en el repositorio, y nada de `unsafe` en los crates del núcleo. Hoy tiene unas 130 000 líneas de Rust. Lo considero un experimento fallido, y este artículo explica por qué.

## Lo que sí funcionó

- **Un motor determinista.** Escenas, fuentes, filtros, transiciones, mezclador de audio y sincronización de audio y vídeo con corrección de deriva, todo con contratos acotados y cubierto por pruebas.
- **Optimizaciones medidas.** Las primitivas de composición de vídeo tienen rutas rápidas con un informe de tiempos para volver a medirlas: una transformación identidad es una copia, las filas sin escalar se mueven con un único `memmove` y la división por 255 es una multiplicación con desplazamiento exacta.
- **Una rebanada vertical en Linux/X11**: captura de pantalla (X11 y portal en Wayland), audio con PipeWire, una interfaz con Slint y un panel de control accesible desde el navegador.

El propio README lo resume con honestidad: una rebanada vertical utilizable, no una pila de códecs y protocolos de producción ni paridad con OBS Studio.

## Lo que no

**El rendimiento.** El banco de pruebas de la línea base del 20 de agosto de 2026 registraba 120 de 120 plazos de fotograma incumplidos con un solo hilo y 60 de 60 con varios. Con esos números no se podía dar por cumplido el objetivo de 60 FPS. El banco de pruebas se ejecuta así:

```bash
cargo run -p obs-rs-app --bin obs-rs-benchmark --release
```

**La regla de «sin C» chocó con la realidad.** La salida de producción por RTMP/RTMPS se apoya en GStreamer, y necesita codificadores H.264 y AAC aprobados. Las propias notas de riesgo del proyecto reconocen que las implementaciones en Rust puro quizá no cubran todos los códecs, contenedores y protocolos.

**No pude verificar lo importante.** El registro de errores conocidos anota que el entorno de pruebas no tenía servidor X11, compositor Wayland, cámara ni grafo de PipeWire: varias pruebas de interfaz, captura y red quedaron ignoradas, y nunca llegué a comparar OBS contra obs-rs en la misma máquina y con las mismas escenas.

## Qué me llevo

Una aplicación de transmisión completa es un proyecto de sistemas de varios años; el documento de riesgos del propio repositorio lo dice desde el principio. El error fue tratar esa frase como una advertencia y no como una restricción. Si lo repitiera, empezaría por un único camino extremo a extremo (una fuente, un códec, una salida) con un criterio de aceptación medible antes de escribir el resto, y no prometería una pureza («sin C») que dependía de piezas que todavía no existían.
