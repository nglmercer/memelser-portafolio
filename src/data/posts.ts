import { boltIcon, chipIcon, codeIcon, gridIcon, playIcon, videoIcon, windowIcon } from './portfolio';
import type { PostSlug } from '../core/routing';
import { postCopy } from './postCopy';

/**
 * Article copy in every supported locale (es, en, pt, fr, de, zh, ja, ko, ar, hi).
 * Keys are locale codes; `localized()` falls back to English when a locale is absent.
 */
export type Localized = Record<string, string>;

export interface PostMeta {
  slug: PostSlug;
  /** Repository the article is about (links to GitHub). */
  repo: string;
  /** Translation key shown as the article category. */
  category: string;
  icon: string;
  minutes: number;
  /** Marks a post-mortem of an experiment that did not work out. */
  experiment?: boolean;
  title: Localized;
  excerpt: Localized;
}

const posts: PostMeta[] = [
  {
    slug: 'portfolio-orbit',
    repo: 'memelser-portafolio',
    category: 'toolchainCategory',
    icon: playIcon,
    minutes: 4,
    title: {
      es: 'Este portafolio como sistema orbital: Three.js, Vitest y Cloudflare',
      en: 'This portfolio as an orbital system: Three.js, Vitest and Cloudflare',
    },
    excerpt: {
      es: 'Cómo convertí mi actividad de GitHub en un átomo orbital 3D interactivo, migré los scripts de verificación a Vitest y lo despliego como un Worker de Cloudflare con sincronización diaria por KV.',
      en: 'How I turned my GitHub activity into an interactive 3D orbital atom, migrated my verification scripts to Vitest, and ship it as a Cloudflare Worker with a daily KV sync.',
    },
  },
  {
    slug: 'napi-vm',
    repo: 'napi-vm',
    category: 'runtimeCategory',
    icon: chipIcon,
    minutes: 2,
    title: { es: 'Un motor de JavaScript en Rust, desde cero', en: 'A JavaScript engine in Rust, from scratch' },
    excerpt: {
      es: 'Lexer, parser, bytecode y un modelo de permisos explícito: cómo está armado napi-vm y por qué el código invitado no recibe nada por defecto.',
      en: 'Lexer, parser, bytecode and an explicit permission model: how napi-vm is put together and why guest code gets nothing by default.',
    },
  },
  {
    slug: 'napi-bindings',
    repo: 'webview-napi',
    category: 'desktopPractice',
    icon: windowIcon,
    minutes: 2,
    title: {
      es: 'Más de 15 bindings nativos para Node con napi-rs',
      en: 'More than 15 native bindings for Node with napi-rs',
    },
    excerpt: {
      es: 'Ventanas, audio, cámara, torrents, WebRTC, SQLite: el patrón que repito para llevar una librería de Rust a Node.js, Bun y Deno.',
      en: 'Windows, audio, camera, torrents, WebRTC, SQLite: the pattern I repeat to bring a Rust library to Node.js, Bun and Deno.',
    },
  },
  {
    slug: 'obs-rs',
    repo: 'obs-rs',
    category: 'experimentTag',
    icon: videoIcon,
    minutes: 2,
    experiment: true,
    title: { es: 'obs-rs: un experimento demasiado ambicioso', en: 'obs-rs: an experiment that was too ambitious' },
    excerpt: {
      es: 'Intenté reconstruir un motor de transmisión tipo OBS en Rust, sin una línea de C. Lo doy por fallido: esto es lo que salió bien y lo que no.',
      en: 'I tried to rebuild an OBS-style broadcasting engine in Rust with no C at all. I count it as a failure: here is what worked and what did not.',
    },
  },
  {
    slug: 'ferrite',
    repo: 'ferrite-fw',
    category: 'toolchainCategory',
    icon: boltIcon,
    minutes: 2,
    title: {
      es: 'Un Vite sin Node: qué funciona y qué todavía no',
      en: 'A Vite without Node: what works and what does not yet',
    },
    excerpt: {
      es: 'Ferrite es un servidor de desarrollo, compilador y empaquetador escrito en Rust. Qué ya funciona sin Node.js y qué sigue siendo transitorio.',
      en: 'Ferrite is a dev server, compiler and bundler written in Rust. What already works without Node.js and what is still transitional.',
    },
  },
  {
    slug: 'webdeck-pairing',
    repo: 'WebDeck',
    category: 'desktopPractice',
    icon: gridIcon,
    minutes: 2,
    title: { es: 'Emparejar un teléfono sin escribir una IP', en: 'Pairing a phone without typing an IP' },
    excerpt: {
      es: 'Cómo WebDeck autoriza un dispositivo con un QR, un código de verificación y la aprobación del administrador local.',
      en: 'How WebDeck authorizes a device with a QR code, a verification code and approval from the local administrator.',
    },
  },
  {
    slug: 'tiktools-core',
    repo: 'TikTools-app',
    category: 'streamCategory',
    icon: codeIcon,
    minutes: 2,
    title: { es: 'Un núcleo, varias interfaces', en: 'One core, several interfaces' },
    excerpt: {
      es: 'Cómo TikTools comparte un único núcleo entre la ventana de escritorio, la CLI y los agentes mediante una API de control con esquemas.',
      en: 'How TikTools shares a single core between the desktop window, the CLI and agents through a schema-driven control API.',
    },
  },
];

/** Metadata plus the per-locale title/excerpt copy from `postCopy`. */
export const postList: PostMeta[] = posts.map((post) => ({
  ...post,
  title: { ...post.title, ...postCopy[post.slug]?.title },
  excerpt: { ...post.excerpt, ...postCopy[post.slug]?.excerpt },
}));

export function localized(text: Localized, locale: string): string {
  return text[locale] ?? text.en ?? text.es ?? '';
}

export function postMeta(slug: PostSlug): PostMeta {
  return postList.find((post) => post.slug === slug)!;
}
