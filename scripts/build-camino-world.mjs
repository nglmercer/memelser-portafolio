import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { buildLayout, DAYS_PER_ROW, publicStops, WORLD_NAME } from './camino/layout.mjs';
import { buildBridge, buildDay } from './camino/terrain.mjs';

const [control, socket, savePath] = process.argv.slice(2);
if (!control || !socket || !savePath || process.argv.length !== 5) {
  console.error(`Usage: node scripts/build-camino-world.mjs <horizon-ctl> <socket> <${WORLD_NAME} save>`);
  process.exit(1);
}

const save = resolve(savePath);
if (basename(save) !== WORLD_NAME || !existsSync(join(save, 'level.dat'))) {
  throw new Error(`Open a fresh creative world named ${WORLD_NAME} in Horizon first.`);
}

const snapshot = JSON.parse(readFileSync(new URL('../public/github-data.json', import.meta.url), 'utf8'));
const evidence = JSON.parse(readFileSync(new URL('../public/contribution-evidence.json', import.meta.url), 'utf8'));
const layout = buildLayout(snapshot.days, evidence.contributions);

function call(...args) {
  const reply = JSON.parse(execFileSync(control, ['--socket', socket, ...args], { encoding: 'utf8' }));
  if (reply.ok === false || reply.error) throw new Error(JSON.stringify(reply));
  return reply;
}

function command(value) {
  return call('command', value);
}

const status = call('status');
if (status.server?.address !== 'local' || !status.creative || status.dimension !== 'minecraft:overworld') {
  throw new Error('Point the generator at a local creative overworld.');
}

const packName = 'camino-build';
const pack = join(save, 'datapacks', packName);
const functions = join(pack, 'data', 'camino', 'function');
mkdirSync(functions, { recursive: true });
writeFileSync(join(pack, 'pack.mcmeta'), JSON.stringify({
  pack: { description: 'Camino del Año terrain construction', min_format: 121, max_format: 121 },
}));

const rows = [];
for (let start = 0; start < layout.length; start += DAYS_PER_ROW) {
  const days = layout.slice(start, start + DAYS_PER_ROW);
  const row = days[0].row;
  const previous = layout[start - 1];
  const sections = days.map((day, index) => buildDay(day, start + index, days[index + 1]));
  const lines = sections.flatMap((section) => section.lines);
  lines.push(...sections.flatMap((section) => section.stairs));
  if (previous) lines.push(...buildBridge(previous, days[0]));
  writeFileSync(join(functions, `row_${row}.mcfunction`), `${lines.join('\n')}\n`);
  const checks = [];
  for (const day of days) {
    const x = Math.floor(day.x);
    const z = Math.floor(day.z);
    checks.push(`execute unless block ${x} ${day.y - 1} ${z} minecraft:smooth_stone run say Camino missing trail ${day.date}`);
    checks.push(`execute unless data block ${x} ${day.y} ${z - 2} front_text.messages[0] run say Camino missing sign ${day.date}`);
    if (day.prs.length) {
      checks.push(`execute unless block ${x} ${day.y + 5} ${z + 5} minecraft:ochre_froglight run say Camino missing beacon ${day.date}`);
    }
  }
  if (previous) {
    checks.push(`execute unless block ${previous.to} ${previous.y - 1} ${Math.floor(days[0].z) - 12} minecraft:stone_bricks run say Camino missing bridge ${row + 1}`);
  }
  checks.push(`say Camino checked row ${row}`);
  writeFileSync(join(functions, `verify_${row}.mcfunction`), `${checks.join('\n')}\n`);
  rows.push({ start, days, previous });
}

const ready = 'Camino365 construction ready';
writeFileSync(join(functions, 'ready.mcfunction'), `say ${ready}\n`);
command('reload');
call('wait', '25');
if (!JSON.stringify(command('function camino:ready').chat).includes(ready)) {
  command(`datapack enable "file/${packName}"`);
  call('wait', '25');
  if (!JSON.stringify(command('function camino:ready').chat).includes(ready)) {
    throw new Error(`Horizon could not load the Camino construction data pack from ${pack}.`);
  }
}

command('gamerule minecraft:respawn_radius 0');
command('gamerule minecraft:advance_time false');
command('gamerule minecraft:spawn_mobs false');
command('time set 850');
command('weather clear');

for (const { start, days, previous } of rows) {
  const first = days[0];
  const last = days.at(-1);
  const z = Math.floor(first.z);
  const lowX = Math.min(first.from, last.to) - 3;
  const highX = Math.max(first.from, last.to) + 3;
  const lowZ = previous ? Math.floor(previous.z) - 1 : z - 12;
  const area = `${lowX} ${lowZ} ${highX} ${z + 12}`;
  command(`forceload add ${area}`);
  try {
    const probe = `execute if loaded ${lowX} ${first.y} ${lowZ} if loaded ${highX} ${last.y} ${z + 12} run say Camino chunks ready`;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      if (JSON.stringify(command(probe).chat).includes('Camino chunks ready')) break;
      if (attempt === 5) throw new Error(`The terrain for row ${first.row + 1} did not load.`);
      call('wait', '30');
    }
    command(`function camino:row_${first.row}`);
    const checked = JSON.stringify(command(`function camino:verify_${first.row}`).chat);
    if (!checked.includes(`Camino checked row ${first.row}`) || checked.includes('Camino missing')) {
      throw new Error(`Could not verify row ${first.row + 1}: ${checked}`);
    }
  } finally {
    command(`forceload remove ${area}`);
  }
  console.log(`Camino: verified days ${start + 1}–${start + days.length}.`);
}

const first = layout[0];
command(`setworldspawn ${Math.floor(first.x)} ${first.y} ${Math.floor(first.z)} ${first.yaw} 8`);
command(`tp @s ${first.x} ${first.y} ${first.z} ${first.yaw} 8`);
call('wait', '10');
call('save');
writeFileSync(join(save, 'camino-stops.json'), `${JSON.stringify(publicStops(layout))}\n`);
console.log(`${WORLD_NAME}: ${layout.length} days and ${layout.flatMap((day) => day.prs).length} verified PR beacons.`);
