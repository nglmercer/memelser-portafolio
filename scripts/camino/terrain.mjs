function fill(x1, y1, z1, x2, y2, z2, block) {
  return `fill ${x1} ${y1} ${z1} ${x2} ${y2} ${z2} minecraft:${block}`;
}

function set(x, y, z, block) {
  return `setblock ${x} ${y} ${z} minecraft:${block}`;
}

export function buildDay(day, index, next) {
  const { from, to, y, activity, terraces, prs } = day;
  const x = Math.floor(day.x);
  const z = Math.floor(day.z);
  const surface = y >= 124 ? 'snow_block' : 'grass_block';
  const width = 5 + terraces + (activity >= 4 ? 1 : 0);
  const band = (low, high, halfWidth, block) => fill(from, low, z - halfWidth, to, high, z + halfWidth, block);
  const stairs = [];
  const lines = [
    band(y - 22, y - 12, width + 1, 'stone'),
    band(y - 11, y - 7, width, 'tuff'),
    band(y - 6, y - 4, width, 'orange_terracotta'),
    band(y - 3, y - 2, width - 1, 'dirt'),
    band(y - 1, y - 1, width - 2, surface),
    band(y, y + 3, 4, 'air'),
    band(y - 1, y - 1, 1, 'smooth_stone'),
  ];

  if (next?.row === day.row && next.y !== y) {
    // A rising step sits just before the boundary. Descending steps sit just after it.
    const rise = next.y > y;
    const stairX = rise ? to : next.from;
    const towardEast = (day.yaw === -90) === rise;
    stairs.push(fill(stairX, Math.min(y, next.y), z - 1, stairX, Math.min(y, next.y), z + 1,
      `stone_brick_stairs[facing=${towardEast ? 'east' : 'west'}]`));
  }

  const sign = [day.date, `${day.count} ${day.count === 1 ? 'aporte' : 'aportes'}`, `Día ${index + 1}`,
    prs[0] ? `PR #${prs[0].number}` : ''].map((line) => JSON.stringify(line)).join(',');
  lines.push(set(x, y, z - 2, `oak_sign[rotation=0]{front_text:{messages:[${sign}]}}`));

  for (let lamp = 0; lamp < activity; lamp += 1) {
    lines.push(set(Math.min(from, to) + lamp, y, z + 2, 'ochre_froglight'));
  }

  if (prs.length) {
    lines.push(
      fill(x, y - 1, z + 2, x, y - 1, z + 5, 'cut_copper'),
      fill(x - 1, y - 2, z + 4, x + 1, y - 1, z + 6, 'cut_copper'),
      fill(x, y, z + 5, x, y + 4, z + 5, 'cut_copper'),
      set(x, y + 5, z + 5, 'ochre_froglight'),
      set(x, y + 6, z + 5, 'lightning_rod'),
    );
  }

  return { lines, stairs };
}

export function buildBridge(from, to) {
  const x = from.to;
  const start = Math.floor(from.z) + 1;
  const end = Math.floor(to.z) - 1;
  const y = from.y;
  const lines = [
    fill(x - 1, y, start, x + 1, y + 3, end, 'air'),
    fill(x - 1, y - 1, start, x + 1, y - 1, end, 'stone_bricks'),
    fill(x - 2, y, start + 3, x - 2, y, end - 3, 'spruce_fence'),
    fill(x + 2, y, start + 3, x + 2, y, end - 3, 'spruce_fence'),
  ];
  for (const z of [start + 5, end - 5]) {
    lines.push(fill(x - 1, y - 15, z, x + 1, y - 2, z + 1, 'stone_bricks'));
  }
  if (to.y > y) lines.push(fill(x - 1, y, end, x + 1, y, end, 'stone_brick_stairs[facing=south]'));
  if (to.y < y) {
    lines.push(fill(x - 1, to.y - 1, end, x + 1, to.y - 1, end, 'stone_bricks'));
    lines.push(fill(x - 1, to.y, end, x + 1, to.y, end, 'stone_brick_stairs[facing=north]'));
  }
  return lines;
}
