WebDeck convierte el navegador de un teléfono en un panel de control del PC. El problema de diseño es quién puede pulsar los botones: una URL en la red local no debería ser una llave.

## El flujo

1. En el PC abres **Connect Device**; el asistente activa el acceso por LAN y muestra un QR de invitación.
2. El teléfono lo escanea y envía automáticamente un nombre sugerido.
3. Ambos lados comparan un código de verificación de seis dígitos.
4. Un administrador **local** aprueba la solicitud y elige la duración: temporal (15 minutos), 30 días o hasta revocar.

Tener la invitación no concede ninguna acción. Solo quien posee el secreto de reclamación y llega desde la dirección de origen correcta puede recibir la credencial aprobada.

## Límites y credenciales

Todo está acotado: como máximo 32 invitaciones y 32 solicitudes pendientes, dos solicitudes por origen, una vida útil de dos minutos, límites de tasa y un único ganador cuando varias reclamaciones compiten por la misma invitación. Las credenciales se generan aleatoriamente, se guardan como hashes SHA-256 y se entregan solo por el endpoint de reclamación autenticado con el secreto. Los eventos en tiempo real no llevan secretos.

## Permisos por capacidad

Cada dispositivo recibe un perfil: *Solo ver*, *Controlar mi deck*, *Controlador completo* o *Personalizado*. Los permisos son por capacidad (lectura, entrada, audio, ventanas, energía, scripts, red y plugins) y se comprueban en cada comando, incluidas las acciones anidadas dentro de un flujo. Un perfil recomendado nunca modifica por su cuenta una concesión existente, y ampliar permisos solo suma lo solicitado sin tocar la caducidad.

## Revocar

Revocar bloquea el siguiente comando, HTTP o en tiempo real, aunque el socket siga abierto; además se cierran los sockets activos y un latido cada cinco segundos detecta expiraciones y cambios hechos por otros procesos. Nada se reintenta solo: tras recuperarse, el dispositivo debe repetir su acción.

## Probarlo

Desde el código fuente, y abre `http://127.0.0.1:5000`:

```sh
npm ci --prefix frontend
npm run build --prefix frontend
cargo run --locked --bin webdeck -- --no-tray
```

Para ver un deck de demostración de 8 × 4 con los efectos de escritorio simulados, `node tools/demo/run.mjs`.

## Lo que no promete

El transporte HTTP en LAN solo es adecuado para redes de confianza; si necesitas cifrado, hay que desplegar HTTPS por separado. No hay relé por internet ni redirección automática de puertos.
