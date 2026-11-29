import { boltIcon, chipIcon, codeIcon, gridIcon, playIcon, videoIcon, windowIcon } from './portfolio';
import type { PostSlug } from '../core/routing';
import { postTranslations } from './postTranslations';

/** Articles are written in Spanish, English, Portuguese and French; other locales read the English version. */
export interface Localized {
  es: string;
  en: string;
  pt?: string;
  fr?: string;
}

/** Languages that have their own article text; every other locale reads English. */
export const articleLanguages = ['es', 'en', 'pt', 'fr'] as const;
export type ArticleLanguage = (typeof articleLanguages)[number];

export function articleLanguage(locale: string): ArticleLanguage {
  return (articleLanguages as readonly string[]).includes(locale) ? (locale as ArticleLanguage) : 'en';
}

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

const baseList: PostMeta[] = [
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
  {
    slug: 'sonicboom',
    repo: 'SonicBoom',
    category: 'toolchainCategory',
    icon: boltIcon,
    minutes: 2,
    title: { es: 'SonicBoom: un servidor de voz local en Rust', en: 'SonicBoom: a local speech server in Rust' },
    excerpt: {
      es: 'Supertonic 3 sobre ONNX Runtime, GPU con respaldo en CPU y una API compatible con OpenAI en un solo binario.',
      en: 'Supertonic 3 on ONNX Runtime, GPU with CPU fallback and an OpenAI-compatible API in a single binary.',
    },
  },
  {
    slug: 'sonora-cli',
    repo: 'sonorahq/sonora',
    category: 'toolchainCategory',
    icon: playIcon,
    minutes: 2,
    title: {
      es: 'Mis aportes a Sonora: controlar un reproductor desde la terminal',
      en: 'My contributions to Sonora: controlling a player from the terminal',
    },
    excerpt: {
      es: 'Cola, letras, listas de reproducción y movimiento reducido: ocho aportes integrados en un cliente de música nativo.',
      en: 'Queue, lyrics, playlists and reduced motion: eight merged contributions to a native music client.',
    },
  },
];

export function localized(text: Localized, locale: string): string {
  return text[articleLanguage(locale)] ?? text.en;
}

export const postList: PostMeta[] = baseList.map((post) => ({
  ...post,
  title: { ...post.title, pt: postTranslations[post.slug].pt.title, fr: postTranslations[post.slug].fr.title },
  excerpt: { ...post.excerpt, pt: postTranslations[post.slug].pt.excerpt, fr: postTranslations[post.slug].fr.excerpt },
}));

export function postMeta(slug: PostSlug): PostMeta {
  return postList.find((post) => post.slug === slug)!;
}
