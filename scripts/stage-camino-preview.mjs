import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORLD_NAME } from './camino/layout.mjs';
import { copyPublicRuntime, hash, useLocalResources } from './camino/public-build.mjs';

const publicMode = process.argv[2] === '--public';
const [distPath, worldPath, panorama, ...extra] = process.argv.slice(publicMode ? 3 : 2);
if (!distPath || !worldPath || extra.length || (publicMode ? !panorama : panorama)) {
  console.error(`Usage: node scripts/stage-camino-preview.mjs <horizon-web build directory> <${WORLD_NAME} save>\nAdd --public before the paths and a panorama JPEG after them to stage the web demo.`);
  process.exit(1);
}

const source = resolve(distPath);
const world = resolve(worldPath);
const build = JSON.parse(readFileSync(join(source, 'build.json'), 'utf8'));
const original = readFileSync(join(source, '..', 'main.js'), 'utf8');
const originalPage = readFileSync(join(source, '..', 'index.html'), 'utf8');
const savedRoot = '    const root = await savedRoot();';
const cliDefault = 'new URLSearchParams(location.search).get("args") ?? ""';
if (original.split(savedRoot).length !== 2 || original.split(cliDefault).length !== 2) {
  throw new Error('This Horizon Web build has a different bootstrap. Check web/main.js before staging.');
}

const regionDir = 'dimensions/minecraft/overworld/region';
const dataDir = 'data/minecraft';
const chunks = readdirSync(join(world, regionDir)).filter((name) => /^r\.-?\d+\.-?\d+\.mca$/.test(name));
if (chunks.length === 0) throw new Error(`${WORLD_NAME} has no saved terrain.`);

const stopsPath = join(world, 'camino-stops.json');
const stops = readFileSync(stopsPath);
const locations = JSON.parse(stops);
if (!Array.isArray(locations) || locations.length !== 365) {
  throw new Error('Build the complete 365-day route before staging the preview.');
}

const output = fileURLToPath(new URL('../public/camino', import.meta.url));
const staging = fileURLToPath(new URL('../.void', import.meta.url));
if (publicMode) mkdirSync(staging, { recursive: true });
const dist = publicMode ? mkdtempSync(join(staging, 'camino-')) : source;
const manifest = publicMode ? copyPublicRuntime(source, dist, build) : build;
const assetDir = join(dist, 'camino-world');
for (const folder of [regionDir, dataDir]) mkdirSync(join(assetDir, folder), { recursive: true });
const files = [
  'level.dat',
  ...chunks.sort().map((name) => `${regionDir}/${name}`),
  ...readdirSync(join(world, dataDir)).filter((name) => /^[a-z_]+\.dat$/.test(name)).sort().map((name) => `${dataDir}/${name}`),
];
const assets = files.map((file) => {
  copyFileSync(join(world, file), join(assetDir, file));
  return { file, version: hash(readFileSync(join(assetDir, file))) };
});

// A regenerated world gets its own browser save. Changes in another version cannot cover up the new route.
const worldId = `${WORLD_NAME}-${hash(JSON.stringify(assets) + hash(stops))}`;
const savedWorld = `/saves/${worldId}`;
const defaultArgs = `--world ${worldId} --creative --render-distance 6`;

const stageWorld = `    // Install the bundled world before the browser's saves, so local edits win.
    const caminoFiles = ${JSON.stringify(assets)};
    glue.horizon_install_saved_dir("${savedWorld}/${regionDir}");
    glue.horizon_install_saved_dir("${savedWorld}/${dataDir}");
    await Promise.all(caminoFiles.map(async ({ file, version }) => {
        const response = await fetch("camino-world/" + file + "?v=" + version);
        if (!response.ok) throw new Error(file + " returned HTTP " + response.status);
        const data = new Uint8Array(await response.arrayBuffer());
        glue.horizon_install_saved_file("${savedWorld}/" + file, data, Date.now());
    }));

`;
const staged = original
  .replace(savedRoot, stageWorld + savedRoot)
  .replace(cliDefault, publicMode ? JSON.stringify(defaultArgs) :
    `new URLSearchParams(location.search).get("args") ?? ${JSON.stringify(defaultArgs)}`);
const resources = publicMode ? readFileSync(new URL('./camino/recursos.mjs', import.meta.url)) : null;
const main = resources ? useLocalResources(staged, hash(resources)) : staged;
if (publicMode && /fs\/(?:boot\.tar\.gz|manifest\.txt)/.test(main)) {
  throw new Error('The public loader still refers to the private resource bundle.');
}

const panelCss = readFileSync(new URL('./camino/panel.css', import.meta.url));
const panelJs = readFileSync(new URL('./camino/panel.mjs', import.meta.url));
const panelHtml = readFileSync(new URL('./camino/panel.html', import.meta.url), 'utf8');
const entry = publicMode ? readFileSync(new URL('./camino/recursos.html', import.meta.url), 'utf8') : '';
const panelVersion = hash(hash(panelJs) + hash(stops));
const page = originalPage
  .replace('lang="en"', 'lang="es"')
  .replace('width=device-width, initial-scale=1', 'width=device-width, initial-scale=1, viewport-fit=cover')
  .replace('<title>Horizon</title>', '<title>Camino del Año · Horizon</title>')
  .replace('</head>', `<link rel="stylesheet" href="camino-panel.css?v=${hash(panelCss)}">\n</head>`)
  .replace('</body>', `${entry}${panelHtml}<script type="module" src="camino-panel.mjs?v=${panelVersion}"></script>\n</body>`);

writeFileSync(join(dist, 'index.html'), page);
writeFileSync(join(dist, 'camino-stops.json'), stops);
writeFileSync(join(dist, 'camino-panel.css'), panelCss);
writeFileSync(join(dist, 'camino-panel.mjs'), panelJs);

writeFileSync(join(dist, 'main.js'), main);
manifest['main.js'] = hash(main);
writeFileSync(join(dist, 'build.json'), `${JSON.stringify(manifest)}\n`);
if (publicMode) {
  writeFileSync(join(dist, 'recursos.mjs'), resources);
  copyFileSync(new URL('./camino/panorama.mjs', import.meta.url), join(dist, 'panorama.mjs'));
  copyFileSync(resolve(panorama), join(dist, 'panorama.jpg'));
  if (existsSync(output)) {
    const previous = JSON.parse(readFileSync(join(output, 'build.json'), 'utf8'));
    if (!previous['camino-public']) throw new Error(`Refusing to replace an unrelated folder: ${output}`);
    const backup = mkdtempSync(join(staging, 'camino-previous-'));
    renameSync(output, join(backup, 'build'));
  }
  renameSync(dist, output);
}
console.log(`${worldId} staged in ${publicMode ? output : dist} (${chunks.length} regions, ${locations.length} stops).`);
