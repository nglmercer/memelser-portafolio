import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { gzipSync } from 'node:zlib';

const revision = 'cf7085fe1a5718ea7c00a04711cd08583f2e9407';
const assetLimit = 25 * 1024 * 1024;
const wasm = 'pkg/horizon-client_bg.wasm';
const compressedWasm = `${wasm}.gz`;

export function hash(value) {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

export function copyPublicRuntime(from, to, build) {
  const repo = dirname(dirname(from));
  const patch = new URL('./horizon-web.patch', import.meta.url);
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' });
  if (git('rev-parse', 'HEAD').trim() !== revision || git('diff', 'HEAD') !== readFileSync(patch, 'utf8')) {
    throw new Error('Use the pinned Horizon Web checkout with the Camino patch applied.');
  }

  mkdirSync(join(to, 'pkg'), { recursive: true });
  for (const file of ['audio.js', 'worker.js', 'sw.js', 'pkg/horizon-client.js']) {
    copyFileSync(join(from, file), join(to, file));
  }
  cpSync(join(from, 'pkg', 'snippets'), join(to, 'pkg', 'snippets'), {
    recursive: true,
    filter: (path) => statSync(path).isDirectory() || path.endsWith('.js'),
  });

  const binary = readFileSync(join(from, wasm));
  if (hash(binary) !== build[wasm] || !readFileSync(join(from, 'pkg', 'horizon-client.js'), 'utf8').includes('horizon_camino_jump')) {
    throw new Error('Camino WebAssembly is missing or stale. Rebuild Horizon before staging.');
  }
  const compressed = gzipSync(binary);
  if (compressed.length > assetLimit) throw new Error('The compressed Horizon runtime exceeds Cloudflare’s 25 MiB per-file limit.');
  writeFileSync(join(to, compressedWasm), compressed);

  writeFileSync(join(to, 'horizon-source.txt'), `Horizon Web is distributed under LGPL-3.0.\nExact upstream source: https://github.com/nobuildersnotools/horizon-web/tree/${revision}\nSource archive: https://github.com/nobuildersnotools/horizon-web/archive/${revision}.tar.gz\nApply horizon-web.patch to that source and run PROFILE=fast BUNDLE=0 web/build.sh.\n`);
  copyFileSync(patch, join(to, 'horizon-web.patch'));
  copyFileSync(join(repo, 'LICENSE'), join(to, 'horizon-license.txt'));
  copyFileSync(new URL('./pack-resources.py', import.meta.url), join(to, 'preparar-recursos.py'));

  return {
    [compressedWasm]: hash(compressed),
    'pkg/horizon-client.js': build['pkg/horizon-client.js'],
    'worker.js': build['worker.js'],
    'camino-public': true,
  };
}

export function useLocalResources(main, resourcesVersion) {
  const start = main.indexOf('    status.textContent = "Loading the game…";');
  const end = main.indexOf('\n}\n\nasync function main()', start);
  if (start < 0 || end < 0) throw new Error('Horizon Web’s resource loader has changed.');

  return `import { pickResources, showPanoramaOnly } from "./recursos.mjs?v=${resourcesVersion}";\n${main.slice(0, start)}    const tar = await pickResources(status);
    status.textContent = "Iniciando Horizon…";
    const response = await fetch(files.wasm);
    if (!response.ok) throw new Error("No se pudo cargar el motor Horizon.");
    const module = new Response(response.body.pipeThrough(new DecompressionStream("gzip")), {
        headers: { "Content-Type": "application/wasm" },
    });
    const glue = await import(files.glue);
    globalThis.horizon = glue;
    await glue.default({ module_or_path: module });
    return { glue, tar, manifest: "", base: "" };${main.slice(end)}`
    .replace('return { wasm: at("pkg/horizon-client_bg.wasm"), boot: at("fs/boot.tar.gz"), glue: `./${at("pkg/horizon-client.js")}`,\n        manifest: at("fs/manifest.txt") };',
      `return { wasm: at(${JSON.stringify(compressedWasm)}), glue: \`./\${at("pkg/horizon-client.js")}\` };`)
    .replace('if (!(await webgpu())) return;', 'if (!(await webgpu())) { showPanoramaOnly(); return; }')
    .replace('    status.textContent = `Horizon could not start:', '    status.textContent = `Horizon no pudo iniciar:');
}
