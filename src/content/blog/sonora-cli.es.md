Sonora es un cliente de música nativo, de código abierto, que reproduce servicios de streaming y archivos locales. Tengo ocho aportes integrados; casi todos amplían su línea de comandos para controlar la app desde un terminal o un script.

## Un binario, una app en marcha

El CLI es el mismo ejecutable `sonora` y habla con la instancia que ya está abierta. Mis cambios la dejan usarse en pipelines:

```bash
sonora lyrics --json | jq .current
sonora add --at 1 ~/musica/tema.flac
sonora queue move 42 0
sonora playlist create "Para programar" --tracks 101 102 103
```

## Qué añadí

| Comando | Qué hace |
| --- | --- |
| `sonora queue` | Instantánea de la cola en solo lectura |
| `sonora lyrics` | Letra sincronizada de la pista actual |
| `sonora like` / `mute` | Marcar la pista y silenciar |
| `sonora add --at N` | Encolar en una posición |
| `sonora queue remove/move/clear` | Editar lo que sigue |
| `sonora playlist …` | Listar, crear, renombrar, añadir y borrar |

## Cómo se organiza un comando

Cada comando recorre las mismas capas: la definición de argumentos con clap, el tipo de comando, su ejecución y la forma en que viaja por el socket de control. Cada cambio incluye además su fila en el README y una entrada en el CHANGELOG, que es lo que más cuidan los mantenedores.

## Movimiento reducido

El otro aporte fue de interfaz: Sonora detecta la preferencia de reducir animaciones del sistema en Linux, macOS y Windows, y la vuelve a leer cuando la app regresa a primer plano. En portales Linux antiguos que no exponen ese ajuste se mantienen las animaciones normales. Un contador de generación evita que una lectura tardía pise una más reciente.
