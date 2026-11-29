Ferrite busca la experiencia de Vite (servidor de desarrollo con HMR, compilación de TypeScript, resolución de npm, SSR y empaquetado para producción) con un único binario de Rust y sin necesitar Node.js. El workspace tiene 25 crates con responsabilidades separadas: resolutor, grafo de módulos, transformación con Oxc, servidor, HMR, CSS, assets, npm, bundler, SSR, caché y un ejecutor E2E propio basado en Chromium.

## Empezar

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

Las dependencias se instalan en `.ferrite/npm/` en lugar de `node_modules`:

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## «Sin Node», con matices

El proyecto define el término con cuidado: *Rust operativo* significa que el uso normal no necesita un ejecutable de Node, npm, bun o pnpm. Todavía no significa que todo esté implementado en Rust ni que todos los perfiles de framework lo cumplan. El estado actual por perfil:

| Perfil | Compilación | ¿Node externo? |
| --- | --- | --- |
| Aplicaciones vanilla | Rust | No |
| React (experimental) | Transformación nativa | No |
| Vue 3.5.22 | Compilador oficial embebido en rquickjs | No por defecto (experimental) |
| Svelte 5.39.6 | Compilador oficial embebido en rquickjs | No por defecto (experimental) |

Para Vue y Svelte, el compilador oficial en JavaScript va comprimido dentro del binario y se ejecuta con un motor embebido. Para demostrar que no se usa uno del proyecto, las pruebas de aceptación borran los archivos del compilador instalados antes de compilar. El runtime de JavaScript tiene además un backend opcional basado en [napi-vm](?view=blog&post=napi-vm).

## Probar de verdad

`ferrite e2e` levanta el servidor y ejecuta pruebas en Chromium con un cliente de CDP propio, y `ferrite compat` lanza autocomprobaciones en vivo. Cada afirmación del proyecto («cubierto por…») apunta a un documento de evidencia, y los ejecutores de aceptación rechazan los falsos éxitos de cero pruebas.
