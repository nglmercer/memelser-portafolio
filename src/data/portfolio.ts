export interface ShowcaseProject {
  repo: string;
  owner?: string;
  name?: string;
  demo?: string;
  image?: string;
  video?: string;
  illustration?: 'gift' | 'deck' | 'noise' | 'player';
  example?: string[];
  /** Translation key for the category label. */
  category: string;
  /** Last known star count; replaced by the live GitHub snapshot when available. */
  stars: number;
  icon: string;
  /** Translation key for the one-line description. */
  description: string;
  tags: string[];
  featured: boolean;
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
export const videoIcon = '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3M8 9v6l4-3z"/>';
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

/** Projects are matched by owner as names can be shared by forks. */
export const showcaseProjects: ShowcaseProject[] = [
  {
    repo: 'TikTools-app',
    owner: 'RemakeLive',
    name: 'TikTools',
    demo: 'https://remakelive.github.io/TikTools-app/demo/',
    illustration: 'gift',
    image: 'tik.jpg',
    category: 'streamCategory',
    stars: 29,
    icon: videoIcon,
    description: 'projectTik',
    tags: ['Rust', 'Vue', 'JSON-RPC'],
    featured: true,
  },
  {
    repo: 'subtitle-overlay',
    name: 'Subtitle Overlay',
    image: 'captions.png',
    category: 'livePractice',
    stars: 2,
    icon: windowIcon,
    description: 'projectCaptions',
    tags: ['Rust', 'ONNX', 'Linux'],
    featured: true,
  },
  {
    repo: 'WebDeck',
    illustration: 'deck',
    image: 'deck.png',
    category: 'desktopPractice',
    stars: 3,
    icon: gridIcon,
    description: 'projectWebDeck',
    tags: ['Rust', 'Svelte'],
    featured: true,
  },
  {
    repo: 'nnnoiseless',
    owner: 'RemakeLive',
    demo: 'https://remakelive.github.io/nnnoiseless/',
    illustration: 'noise',
    category: 'audioCategory',
    stars: 5,
    icon: audioIcon,
    description: 'projectNoise',
    tags: ['Rust', 'FastEnhancer', 'WASM'],
    featured: true,
  },
  {
    repo: 'cooling-lab',
    name: 'BC-250 Cooling Lab',
    demo: 'https://nglmercer.github.io/cooling-lab/',
    image: 'cooling.png',
    category: 'webPractice',
    stars: 0,
    icon: chipIcon,
    description: 'projectCooling',
    tags: ['Vue', 'Three.js', 'CadQuery'],
    featured: false,
  },
  {
    repo: 'vizepress',
    owner: 'RemakeLive',
    name: 'VizePress',
    demo: 'https://remakelive.github.io/vizepress/',
    image: 'docs.jpg',
    category: 'toolchainCategory',
    stars: 0,
    icon: codeIcon,
    description: 'projectDocs',
    tags: ['TypeScript', 'Vue', 'Vite'],
    featured: false,
  },
  {
    repo: 'napi-vm',
    example: ['const vm = new Vm()', 'vm.run("40 + 2")', '42'],
    category: 'runtimeCategory',
    stars: 0,
    icon: chipIcon,
    description: 'projectVm',
    tags: ['Rust', 'WASM', 'Node.js'],
    featured: true,
  },
  {
    repo: 'SonicBoom',
    image: 'speech.png',
    category: 'audioCategory',
    stars: 4,
    icon: audioIcon,
    description: 'projectSonic',
    tags: ['Rust', 'ONNX', 'TTS'],
    featured: true,
  },
  {
    repo: 'ferrite-fw',
    example: ['index.ts + app.vue', 'Ferrite · SSR', 'HTML'],
    category: 'toolchainCategory',
    stars: 0,
    icon: boltIcon,
    description: 'projectFerrite',
    tags: ['Rust', 'SSR', 'Vite'],
    featured: false,
  },
  {
    repo: 'freellmapiV2',
    image: 'api.png',
    category: 'aiCategory',
    stars: 28,
    icon: codeIcon,
    description: 'projectAI',
    tags: ['Rust', 'React', 'API'],
    featured: true,
  },
  {
    repo: 'qpwgraph-rs',
    video: 'routing.webm',
    category: 'audioCategory',
    stars: 3,
    icon: audioIcon,
    description: 'projectAudio',
    tags: ['Rust', 'PipeWire'],
    featured: false,
  },
  {
    repo: 'ssassplayer',
    illustration: 'player',
    demo: 'https://nglmercer.github.io/ssassplayer/',
    category: 'webPractice',
    stars: 3,
    icon: playIcon,
    description: 'projectPlayer',
    tags: ['TypeScript', 'HLS'],
    featured: false,
  },
  {
    repo: 'windrust',
    owner: 'RemakeLive',
    name: 'WindRust',
    demo: 'https://remakelive.github.io/windrust/PLAYGROUND.html',
    example: ['class="flex"', 'WindRust', '.flex { display: flex }'],
    category: 'toolchainCategory',
    stars: 0,
    icon: codeIcon,
    description: 'projectWind',
    tags: ['Rust', 'CSS', 'CLI'],
    featured: false,
  },
  {
    repo: 'termux-personal',
    name: 'Termux Personal',
    example: ['Android', '$ echo "Hola, Perú"', 'Hola, Perú'],
    category: 'toolchainCategory',
    stars: 4,
    icon: windowIcon,
    description: 'projectTerm',
    tags: ['Android', 'Java', 'Termux'],
    featured: false,
  },
  {
    repo: 'wshook-extension',
    example: ['Twitch · TikTok · Kick', 'WebSocket', 'POST /webhook'],
    category: 'realtimeCategory',
    stars: 4,
    icon: hookIcon,
    description: 'projectHook',
    tags: ['TypeScript', 'WebSockets'],
    featured: false,
  },
  {
    repo: 'webview-napi',
    example: ['Node.js / Bun / Deno', 'Rust · Tao + Wry', 'WebView'],
    category: 'desktopPractice',
    stars: 3,
    icon: windowIcon,
    description: 'projectWebview',
    tags: ['Rust', 'napi-rs'],
    featured: false,
  },
  {
    repo: 'trigger_system',
    example: ['event: like', 'count ≥ 100', 'action: 🎉'],
    category: 'realtimeCategory',
    stars: 2,
    icon: hookIcon,
    description: 'projectTrigger',
    tags: ['TypeScript', 'Bun'],
    featured: false,
  },
  {
    repo: 'kick-wss',
    example: ['Kick.com', 'WebSocket', 'ChatMessageEvent'],
    category: 'realtimeCategory',
    stars: 3,
    icon: hookIcon,
    description: 'projectKick',
    tags: ['TypeScript', 'WebSockets'],
    featured: false,
  },
  {
    repo: 'tiktok-signer',
    owner: 'RemakeLive',
    example: ['TikTok LIVE', 'Rust · WebSocket', 'TypeScript / Java / Android'],
    category: 'streamCategory',
    stars: 9,
    icon: hookIcon,
    description: 'projectSigner',
    tags: ['Rust', 'TikTok', 'WebSockets'],
    featured: false,
  },
  {
    repo: 'tray-icon-node',
    example: ['Node.js', 'napi-rs', 'Windows · Linux · macOS'],
    category: 'desktopPractice',
    stars: 2,
    icon: windowIcon,
    description: 'projectTray',
    tags: ['Rust', 'Node.js', 'napi-rs'],
    featured: false,
  },
];

export function fullName(project: ShowcaseProject): string {
  return `${project.owner ?? 'nglmercer'}/${project.repo}`;
}

export function repoUrl(name: string): string {
  const project = showcaseProjects.find((entry) => entry.repo === name);
  return 'https://github.com/' + (project ? fullName(project) : 'nglmercer/' + name);
}

export function siteLabel(url: string): string {
  const host = new URL(url).hostname;
  if (host.endsWith('npmjs.com') || host === 'npm.im') return 'npm';
  if (host === 'addons.mozilla.org') return 'Firefox';
  if (host.endsWith('.github.io')) return 'GitHub Pages';
  return host.replace(/^www\./, '');
}

/**
 * Merged upstream changes, verified against the upstream git history.
 * Dates are the upstream merge dates reported by the GitHub API.
 */
export const showcaseContributions: ShowcaseContribution[] = [
  {
    repo: 'sonorahq/sonora',
    stars: 3321,
    text: 'sonoraContribution',
    highlight: true,
    items: [
      { number: '1677', date: '2026-11-26', scope: 'CLI', title: 'manage playlists from the command line' },
      { number: '1673', date: '2026-11-26', scope: 'CLI', title: 'edit the queue from the command line' },
      { number: '1671', date: '2026-11-24', scope: 'CLI', title: 'queue items at a chosen position' },
      { number: '1446', date: '2026-11-15', scope: 'CLI', title: 'add mute control' },
      { number: '1445', date: '2026-11-15', scope: 'CLI', title: 'add like command for the current track' },
      { number: '1395', date: '2026-11-15', scope: 'CLI', title: 'expose synchronized lyrics' },
      { number: '1241', date: '2026-11-14', scope: 'CLI', title: 'expose read-only queue snapshots' },
      { number: '555', date: '2026-09-11', scope: 'UI', title: 'system reduced-motion support' },
    ],
  },
  {
    repo: 'napi-rs/napi-rs',
    stars: 8202,
    text: 'napiContribution',
    items: [
      { number: '3463', date: '2026-08-30', scope: 'CLI', title: 'add explicit build module format' },
      { number: '3461', date: '2026-08-22', scope: 'loader', title: 'drop non-portable __dirname from the ESM loader' },
    ],
  },
  {
    repo: 'PerryTS/perry',
    stars: 5177,
    text: 'perryContribution',
    items: [
      { number: '5480', date: '2026-06-23', scope: 'plugin', title: 'plugin ABI shims and Windows link/export fixes' },
      { number: '5409', date: '2026-06-19', scope: 'plugin', title: 'enable Windows plugin support' },
      { number: '5279', date: '2026-06-17', scope: 'plugin', title: 'unregister/off methods for hooks, tools, services, routes, events' },
      { number: '4930', date: '2026-06-10', scope: 'runtime', title: 'implement regex d flag (hasIndices)' },
      { number: '4869', date: '2026-06-10', scope: 'install', title: 'download/extraction progress in install.sh' },
    ],
  },
  {
    repo: 'ubugeeei-prod/vize',
    stars: 961,
    text: 'vizeContribution',
    highlight: true,
    items: [
      { number: '14609', date: '2026-12-09', scope: 'SFC', title: 'direct embedding compilation API' },
      { number: '14608', date: '2026-12-09', scope: 'SFC', title: 'lower tsx through automatic JSX runtimes' },
      { number: '14540', date: '2026-12-08', scope: 'CI', title: 'hydrate ordinary lanes from manifests' },
      { number: '14528', date: '2026-12-06', scope: 'tests', title: 'manifest-driven fixture hydration' },
      { number: '14519', date: '2026-12-06', scope: 'build', title: 'relax exact version pins to semver ranges' },
    ],
  },
  {
    repo: 'simpmix/bc250-encoding-decoding-fix',
    stars: 73,
    text: 'bcContribution',
    items: [
      { number: '69', date: '2026-12-09', scope: 'decode', title: 'reassemble partial VA slice delivery' },
      { number: '68', date: '2026-12-09', scope: 'va', title: 'size coded buffers for worst-case frames' },
      { number: '65', date: '2026-12-07', scope: 'va', title: "don't fail vaSyncSurface on GPU fence timeout" },
    ],
  },
  {
    repo: 'thoser666/Vivid',
    stars: 29,
    text: 'vividContribution',
    items: [{ number: '473', date: '2026-12-03', scope: 'UI', title: 'Easy/Studio modes and conditional UVC source' }],
  },
  {
    repo: 'hernan-lc/desktop-rust',
    stars: 0,
    text: 'desktopContribution',
    items: [
      { number: '54', date: '2026-12-07', scope: 'web', title: 'React 19 migration' },
      { number: '53', date: '2026-12-07', scope: 'git', title: 'guide recovery when pulls replace submodules with files' },
      { number: '4', date: '2026-12-04', scope: 'core', title: 'refactor foundation' },
      { number: '3', date: '2026-12-04', scope: 'CI', title: 'optimize and repair Linux CI workflows' },
      { number: '2', date: '2026-12-04', scope: 'core', title: 'Rust migration' },
    ],
  },
];
