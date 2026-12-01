import { describe, expect, it } from 'vitest';
import type { ActivityDay } from '../src/core/activityRange';
import type { GithubData } from '../src/types';
import {
  buildSnapshot,
  computeLanguages,
  computeStats,
  mapCommit,
  mapRepo,
  type ApiCommitItem,
  type ApiRepo,
} from '../scripts/lib/github';

const days: ActivityDay[] = [
  { date: '2026-09-29', count: 3, level: 2 },
  { date: '2026-09-30', count: 0, level: 0 },
];

const previous = {
  snapshot: '2026-09-30',
  profile: 'https://github.com/nglmercer',
  repos: [
    {
      id: 1,
      name: 'demo-app',
      fullName: 'nglmercer/demo-app',
      description: 'Old desc',
      url: 'https://github.com/nglmercer/demo-app',
      language: 'Rust',
      stars: 5,
      forks: 1,
      isFork: false,
      topics: [],
      updated: '2026-01-01T00:00:00Z',
      demo: 'https://demo.example/app',
      homepage: null,
      archived: false,
    },
  ],
  days,
  commits: [],
  stats: { publicRepos: 1, ownedRepos: 1, forkedRepos: 0, stars: 5, contributions: 3, activeDays: 1 },
  languages: { Rust: 1 },
  history: days,
} as unknown as GithubData;

const apiRepos: ApiRepo[] = [
  {
    id: 1,
    name: 'demo-app',
    full_name: 'nglmercer/demo-app',
    description: 'New desc',
    html_url: 'https://github.com/nglmercer/demo-app',
    language: 'Rust',
    stargazers_count: 7,
    forks_count: 2,
    fork: false,
    topics: ['cli'],
    updated_at: '2026-10-01T00:00:00Z',
    homepage: null,
    archived: false,
  },
  {
    id: 2,
    name: 'forked',
    full_name: 'other/forked',
    description: null,
    html_url: 'https://github.com/other/forked',
    language: 'TypeScript',
    stargazers_count: 100,
    forks_count: 0,
    fork: true,
    topics: [],
    updated_at: '2026-10-01T00:00:00Z',
    homepage: 'https://example.com',
    archived: false,
  },
];

const apiCommits: ApiCommitItem[] = [
  {
    sha: 'abc123',
    html_url: 'https://github.com/nglmercer/demo-app/commit/abc123',
    repository: { full_name: 'nglmercer/demo-app' },
    commit: { message: 'feat: thing\n\nbody', author: { date: '2026-10-01T10:00:00Z' } },
  },
];

describe('mapRepo', () => {
  const previousById = new Map(previous.repos.map((r) => [r.id, r]));

  it('preserves curated demo links while fresh fields win', () => {
    const mapped = mapRepo(apiRepos[0], previousById);
    expect(mapped.description).toBe('New desc');
    expect(mapped.stars).toBe(7);
    expect(mapped.demo).toBe('https://demo.example/app');
    expect(mapped.topics).toEqual(['cli']);
  });

  it('falls back to the GitHub homepage without curated data', () => {
    const mappedFork = mapRepo(apiRepos[1], previousById);
    expect(mappedFork.demo).toBe('https://example.com');
  });
});

describe('mapCommit', () => {
  it('uses the subject line only', () => {
    expect(mapCommit(apiCommits[0])).toEqual({
      sha: 'abc123',
      message: 'feat: thing',
      repo: 'nglmercer/demo-app',
      url: 'https://github.com/nglmercer/demo-app/commit/abc123',
      date: '2026-10-01T10:00:00Z',
    });
  });
});

describe('buildSnapshot', () => {
  const snapshot = buildSnapshot({
    user: 'nglmercer',
    apiRepos,
    apiCommits,
    profileUrl: 'https://github.com/nglmercer',
    previous,
    snapshotDate: '2026-10-01',
  });

  it('maps repos and commits', () => {
    expect(snapshot.repos.length).toBe(2);
    expect(snapshot.commits.length).toBe(1);
  });

  it('counts stars from owned repos only', () => {
    // Fork stars must not leak into the total.
    expect(snapshot.stats.stars).toBe(7);
    expect(snapshot.stats.publicRepos).toBe(2);
    expect(snapshot.stats.forkedRepos).toBe(1);
  });

  it('carries history forward untouched', () => {
    expect(snapshot.days).toEqual(days);
    expect(snapshot.history).toEqual(days);
    expect(snapshot.languages).toEqual({ Rust: 1 });
  });
});

describe('compute helpers', () => {
  it('computeLanguages returns an empty map for no repos', () => {
    expect(computeLanguages([])).toEqual({});
  });

  it('computeStats returns zeroed stats for empty input', () => {
    expect(computeStats([], [])).toEqual({
      publicRepos: 0,
      ownedRepos: 0,
      forkedRepos: 0,
      stars: 0,
      contributions: 0,
      activeDays: 0,
    });
  });
});
