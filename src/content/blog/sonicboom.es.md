SonicBoom es un servidor de texto a voz escrito en Rust: ejecuta el modelo Supertonic 3 en ONNX Runtime y devuelve el audio por HTTP, con una API compatible con la de OpenAI.

## Por qué existe

Quería voz sintética local para herramientas de streaming sin depender de un servicio externo ni de Python. El servidor es un solo binario: descarga el modelo la primera vez, verifica su hash SHA-256 compilado en el binario y queda listo en el puerto 17842. La inferencia prueba primero la GPU (WebGPU: Vulkan en Linux, D3D12 en Windows, Metal en macOS) y, si no hay una utilizable, cae a CPU sin intervención.

## Una API que ya conocen los clientes

Los clientes que hablan con OpenAI cambian solo la URL base:

```bash
curl http://127.0.0.1:17842/v1/audio/speech \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"tts-1","input":"Hola, mundo","voice":"alloy","response_format":"wav"}' \
  -o hola.wav
```

Admite `opus`, `mp3`, `wav` y `flac`. Hay límites explícitos: el parámetro `speed` solo acepta `1.0`, porque no implementé el ajuste de velocidad, y un valor desconocido devuelve `400` en lugar de ignorarse en silencio.

## Normalización de texto

Antes de sintetizar, un normalizador escrito en Rust (sin red ni dependencias nuevas) convierte fechas, precios, horas y unidades en texto pronunciable. Se puede desactivar por petición con `"normalization": "off"`. La documentación aclara su alcance: arregla texto simbólico, no la pronunciación del modelo.

## Proveedores y TikTools

Supertonic es el proveedor por defecto. Reverb-TTS, que clona voces, está desactivado hasta habilitarlo en la configuración. Ambos comparten un contrato `TtsProvider` y errores tipados que se traducen a códigos HTTP. TikTools lo usa para leer el chat en vivo mediante trabajos asíncronos en `/api/tts/jobs`.

Tiene además un panel de administración, una cola de reproducción en el servidor, selección de dispositivo de salida y transcripción de voz.
