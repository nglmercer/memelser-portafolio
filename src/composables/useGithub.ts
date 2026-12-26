import { computed, ref } from 'vue';
import { activityTotals, selectActivity, type ActivityDay } from '../core/activityRange';
import type { GithubData, GithubRepo } from '../types';

export type Period = string; // 'recent' | year | 'custom'

async function fetchGithub(): Promise<GithubData> {
  for (const path of ['/api/github', '/github-data.json']) {
    try {
      const response = await fetch(path);
      if (!response.ok) continue;
      const snapshot = (await response.json()) as GithubData;
      if (snapshot.repos?.length && snapshot.history?.length && snapshot.days?.length) return snapshot;
    } catch {
      // Static hosts may serve index.html for API routes.
    }
  }
  throw new Error('githubError');
}

export function useGithub() {
  const data = ref<GithubData | null>(null);
  const loading = ref(true);
  const error = ref(false);
  const rangeDays = ref<ActivityDay[]>([]);
  const activePeriod = ref<Period>('recent');
  const rangeError = ref(false);

  // Project explorer state
  const search = ref('');
  const filtered = computed<GithubRepo[]>(() => {
    if (!data.value) return [];
    const query = search.value.trim().toLowerCase();
    if (!query) return data.value.repos;
    return data.value.repos.filter((r) =>
      [r.fullName, r.description ?? '', r.language ?? '', ...r.topics].join(' ').toLowerCase().includes(query),
    );
  });

  const totals = computed(() =>
    rangeDays.value.length ? activityTotals(rangeDays.value) : { contributions: 0, activeDays: 0 },
  );

  const years = computed<string[]>(() => {
    if (!data.value) return [];
    return [...new Set(data.value.history.map((d) => d.date.slice(0, 4)))].sort().reverse();
  });

  function refreshRange(start: string, end: string): boolean {
    if (!data.value) return false;
    try {
      const chosen = selectActivity(data.value.history, start, end);
      if (!chosen.length) throw new Error('invalidDateRange');
      rangeDays.value = chosen;
      rangeError.value = false;
      return true;
    } catch {
      rangeError.value = true;
      return false;
    }
  }

  function selectPeriod(value: string): void {
    if (!data.value) return;
    const start = value === 'recent' ? data.value.days[0].date : `${value}-01-01`;
    const end =
      value === 'recent'
        ? data.value.days.at(-1)!.date
        : value === data.value.history.at(-1)!.date.slice(0, 4)
          ? data.value.history.at(-1)!.date
          : `${value}-12-31`;
    if (refreshRange(start, end)) activePeriod.value = value;
  }

  function applyCustomRange(start: string, end: string): boolean {
    const ok = refreshRange(start, end);
    if (ok) activePeriod.value = 'custom';
    return ok;
  }

  async function load(): Promise<void> {
    loading.value = true;
    error.value = false;
    try {
      data.value = await fetchGithub();
      rangeDays.value = data.value.days;
      activePeriod.value = 'recent';
    } catch {
      error.value = true;
    } finally {
      loading.value = false;
    }
  }

  return {
    data,
    loading,
    error,
    rangeDays,
    activePeriod,
    rangeError,
    search,
    filtered,
    totals,
    years,
    refreshRange,
    selectPeriod,
    applyCustomRange,
    load,
  };
}

export type GithubStore = ReturnType<typeof useGithub>;
