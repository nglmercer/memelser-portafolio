export interface ActivityDay {
  date: string;
  count: number;
  level: number;
}

export function selectActivity(history: ActivityDay[], start: string, end: string): ActivityDay[] {
  const valid = (s: string): boolean =>
    /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s;
  if (!valid(start) || !valid(end) || start > end || start < history[0].date || end > history.at(-1)!.date) {
    throw new Error('invalidDateRange');
  }
  return history.filter((d) => d.date >= start && d.date <= end);
}

export interface ActivityTotals {
  contributions: number;
  activeDays: number;
}

export function activityTotals(days: ActivityDay[]): ActivityTotals {
  return {
    contributions: days.reduce((s, d) => s + d.count, 0),
    activeDays: days.filter((d) => d.count > 0).length,
  };
}

/** 'recent' followed by the years present in the history, newest first. */
export function activityPeriods(data: { history: ActivityDay[] }): string[] {
  const years = [...new Set(data.history.map((day) => day.date.slice(0, 4)))].sort().reverse();
  return ['recent', ...years];
}

/** Days for a period: 'recent' (last 365) or a 'YYYY' year slice. */
export function periodDays(data: { days: ActivityDay[]; history: ActivityDay[] }, period: string): ActivityDay[] {
  if (period === 'recent') return data.days;
  if (/^\d{4}$/.test(period)) return data.history.filter((day) => day.date.startsWith(period));
  return [];
}
