export interface ShowcaseProject {
  repo: string;
  /** Translation key for the category label. */
  category: string;
  /** Last known star count; replaced by the live GitHub snapshot when available. */
  stars: number;
  icon: string;
  /** Translation key for the one-line description. */
  description: string;
  tags: string[];
  featured: boolean;
  /** Optional screenshot, for example `/assets/projects/TikTools-app.webp` (16:9). Cards without one keep the icon only. */
  image?: string;
}

export interface ContributionItem {
  number: string;
  date: string;
  /** Commit title as merged upstream (kept in English, like a changelog). */
  title?: string;
  /** Area of the upstream project the change touches. */
  scope?: string;
}

export interface ShowcaseContribution {
  repo: string;
  stars: number;
  /** Translation key for the summary. */
  text: string;
  items: ContributionItem[];
  highlight?: boolean;
}

export const codeIcon = '<path d="m8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16"/>';
export const videoIcon =
  '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3M8 9v6l4-3z"/>';
export const audioIcon = '<path d="M3 10v4M7 6v12M12 3v18M17 6v12M21 10v4"/>';
export const hookIcon =
  '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M7 5h10M6 7l5 10M18 7l-5 10"/>';
export const chipIcon =
  '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>';
export const boltIcon = '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>';
export const gridIcon =
  '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>';
export const playIcon = '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>';
export const windowIcon = '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5M7 21h10"/>';

/** Curated order: the six featured projects first, then the second row. */
export const showcaseProjects: ShowcaseProject[] = [
  {
    repo: 'TikTools-app',
    category: 'streamCategory',
    stars: 28,
    icon: videoIcon,
    description: 'projectTik',
    tags: ['Rust', 'Vue', 'JSON-RPC'],
    featured: true,
  },
  {
    repo: 'napi-vm',
    category: 'runtimeCategory',
    stars: 0,
    icon: chipIcon,
    description: 'projectVm',
    tags: ['Rust', 'WASM', 'Node.js'],
    featured: true,
  },
  {
    repo: 'SonicBoom',
    category: 'audioCategory',
    stars: 3,
    icon: audioIcon,
    description: 'projectSonic',
    tags: ['Rust', 'ONNX', 'TTS'],
    featured: true,
  },
  {
    repo: 'ferrite-fw',
    category: 'toolchainCategory',
    stars: 0,
    icon: boltIcon,
    description: 'projectFerrite',
    tags: ['Rust', 'SSR', 'Vite'],
    featured: true,
  },
  {
    repo: 'WebDeck',
    category: 'desktopPractice',
    stars: 3,
    icon: gridIcon,
    description: 'projectWebDeck',
    tags: ['Rust', 'Svelte'],
    featured: true,
  },
  {
    repo: 'freellmapiV2',
    category: 'aiCategory',
    stars: 18,
    icon: codeIcon,
    description: 'projectAI',
    tags: ['Rust', 'React', 'API'],
    featured: true,
  },
  {
    repo: 'qpwgraph-rs',
    category: 'audioCategory',
    stars: 3,
    icon: audioIcon,
    description: 'projectAudio',
    tags: ['Rust', 'PipeWire'],
    featured: false,
  },
  {
    repo: 'ssassplayer',
    category: 'webPractice',
    stars: 3,
    icon: playIcon,
    description: 'projectPlayer',
    tags: ['TypeScript', 'HLS'],
    featured: false,
  },
  {
    repo: 'wshook-extension',
    category: 'realtimeCategory',
    stars: 4,
    icon: hookIcon,
    description: 'projectHook',
    tags: ['TypeScript', 'WebSockets'],
    featured: false,
  },
  {
    repo: 'webview-napi',
    category: 'desktopPractice',
    stars: 3,
    icon: windowIcon,
    description: 'projectWebview',
    tags: ['Rust', 'napi-rs'],
    featured: false,
  },
  {
    repo: 'trigger_system',
    category: 'realtimeCategory',
    stars: 2,
    icon: hookIcon,
    description: 'projectTrigger',
    tags: ['TypeScript', 'Bun'],
    featured: false,
  },
  {
    repo: 'kick-wss',
    category: 'realtimeCategory',
    stars: 3,
    icon: hookIcon,
    description: 'projectKick',
    tags: ['TypeScript', 'WebSockets'],
    featured: false,
  },
];

/** Merged upstream changes, verified against the upstream git history. */
export const showcaseContributions: ShowcaseContribution[] = [
  {
    repo: 'sonorahq/sonora',
    stars: 1645,
    text: 'sonoraContribution',
    highlight: true,
    items: [
      { number: '1677', date: '2026-11-25', scope: 'CLI', title: 'manage playlists from the command line' },
      { number: '1673', date: '2026-11-25', scope: 'CLI', title: 'edit the queue from the command line' },
      { number: '1671', date: '2026-11-24', scope: 'CLI', title: 'queue items at a chosen position' },
      { number: '1446', date: '2026-11-15', scope: 'CLI', title: 'add mute control' },
      { number: '1445', date: '2026-11-15', scope: 'CLI', title: 'add like command for the current track' },
      { number: '1395', date: '2026-11-14', scope: 'CLI', title: 'expose synchronized lyrics' },
      { number: '1241', date: '2026-11-14', scope: 'CLI', title: 'expose read-only queue snapshots' },
      { number: '555', date: '2026-09-11', scope: 'UI', title: 'system reduced-motion support' },
    ],
  },
  {
    repo: 'napi-rs/napi-rs',
    stars: 7956,
    text: 'napiContribution',
    items: [{ number: '3463', date: '2026-08-30' }],
  },
  {
    repo: 'PerryTS/perry',
    stars: 4916,
    text: 'perryContribution',
    items: [{ number: '5409', date: '2026-06-19' }],
  },
];
