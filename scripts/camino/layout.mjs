export const WORLD_NAME = 'Camino365';
export const DAYS_PER_ROW = 35;
const STEP_LENGTH = 6;
const ROW_SPACING = 24;
const ROW_WIDTH = DAYS_PER_ROW * STEP_LENGTH - 1;
const DAY_MS = 86_400_000;

export function buildLayout(days, evidence) {
  if (days.length !== 365) throw new Error('Camino needs a snapshot with 365 days.');

  const verified = new Map();
  for (const entry of evidence) {
    if (!entry.public || !entry.merged || !entry.merge_commit_sha || entry.author !== 'nglmercer') continue;
    if (!entry.merged_at || entry.url !== `https://github.com/${entry.repo}/pull/${entry.pr}`) continue;
    const date = new Date(entry.merged_at).toISOString().slice(0, 10);
    const pr = { repo: entry.repo, number: entry.pr, title: entry.title, url: entry.url };
    verified.set(date, [...(verified.get(date) ?? []), pr]);
  }

  const firstDate = Date.parse(days[0].date);
  let streak = 0;
  let y = 90;
  return days.map((day, index) => {
    if (!Number.isSafeInteger(day.count) || day.count < 0 || Date.parse(day.date) !== firstDate + index * DAY_MS) {
      throw new Error(`Invalid Camino day at index ${index}: ${day.date}`);
    }
    const row = Math.floor(index / DAYS_PER_ROW);
    const column = index % DAYS_PER_ROW;
    const east = row % 2 === 0;
    const direction = east ? 1 : -1;
    const from = (east ? 0 : ROW_WIDTH) + column * STEP_LENGTH * direction;
    const to = from + (STEP_LENGTH - 1) * direction;
    streak = day.count > 0 ? streak + 1 : 0;
    const activity = Math.min(5, Math.floor(Math.log2(day.count + 1)));
    const terraces = Math.min(4, Math.floor(streak / 3));
    const slope = 90 + Math.floor(index / 10) + Math.round(5 * Math.sin(index / 17)) + terraces;
    if (index > 0) y += Math.sign(slope - y);
    return {
      date: day.date, count: day.count, streak, row, from, to, y, activity, terraces,
      x: from + 2 * direction + 0.5, z: row * ROW_SPACING + 0.5, yaw: east ? -90 : 90,
      prs: verified.get(day.date) ?? [],
    };
  });
}

export function publicStops(layout) {
  return layout.map(({ date, count, streak, x, y, z, yaw, prs }) => ({ date, count, streak, x, y, z, yaw, prs }));
}
