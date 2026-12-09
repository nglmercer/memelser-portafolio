Este mismo sitio es el proyecto. En vez de mostrar una foto de mi actividad de GitHub, la renderizo como un sistema orbital 3D: cada día de contribuciones es un nodo que orbita en cáscaras inclinadas alrededor de un núcleo compacto, y puedes girarlo, acercarlo y leer el conteo de cualquier día. Detrás hay tres piezas que quiero explicar: el modelo de datos puro, la escena de Three.js y la migración de scripts sueltos a una suite de tests real.

## Un modelo puro, testeable sin navegador

La escena no sabe nada de GitHub. Recibe un arreglo de días (`{ date, count }`) y un modelo transforma eso en posiciones orbitales: radio por intensidad, fase por fecha, inclinación por cáscara. Ese modelo es TypeScript puro, sin DOM, así que se testea en Node en milisegundos:

```ts
import { describe, expect, it } from 'vitest';
import { orbitPosition } from '../src/three/constellationModel';

describe('constellation', () => {
  it('places stronger days on outer shells', () => {
    const weak = orbitPosition({ date: '2026-12-01', count: 1 }, 0);
    const strong = orbitPosition({ date: '2026-12-01', count: 40 }, 0);
    expect(strong.radius).toBeGreaterThan(weak.radius);
  });
});
```

Separar el modelo de la escena paga dos veces: los tests de lógica corren sin WebGL, y la escena solo se preocupa de cámara, iluminación y animación.

## De scripts sueltos a Vitest

Antes había seis scripts de verificación (`verify-blog.mts`, `verify-terrain.mts`, …) que se ejecutaban a mano y nadie corría por accidente. Los migré a Vitest manteniendo las mismas aserciones: paridad de traducciones entre los 10 idiomas, consistencia del snapshot de GitHub (365 días consecutivos, suma de estrellas de repos propios), metadata de artículos y rutas del CV. Ahora un solo comando lo cubre todo:

```bash
npm test        # 7 suites, ~930 líneas de tests
npm run typecheck
npm run build
```

El test que más valor da es el de i18n: exige que los 10 diccionarios tengan exactamente las mismas claves y que ningún placeholder `{count}` se pierda al traducir. Cuando agrego una clave nueva en español, el test me obliga a agregarla en alemán, japonés y árabe antes de mergear.

## Datos frescos sin servidor propio

El snapshot de GitHub no se scrapea en el navegador. Un cron diario (06:00 UTC) corre en un Worker de Cloudflare vía Void, consulta la API REST, y guarda el resultado en KV con TTL de 7 días; el frontend lo lee de `/api/github` y cae a un JSON empaquetado si KV no responde. La API de GitHub no puede reconstruir el historial diario de contribuciones, así que cada sync arrastra el historial anterior y solo reemplaza repos, estrellas y commits recientes:

```ts
// routes/api/github.ts — KV primero, bundle como fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

El resultado es una página estática y rápida que igual muestra actividad de ayer, sin claves en el cliente gracias a un token guardado como secreto del Worker. Y como todo esto está en [el repositorio](https://github.com/nglmercer/memelser-portafolio), el portafolio mismo funciona como evidencia: Three.js/WebGL, Vue 3 con TypeScript, tooling con Vize y Biome, tests con Vitest y despliegue edge en Cloudflare.
