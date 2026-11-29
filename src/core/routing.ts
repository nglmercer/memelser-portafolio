export const views = ['home', 'projects', 'blog', 'about'] as const;
export type View = (typeof views)[number];

export const postSlugs = [
  'napi-vm',
  'napi-bindings',
  'obs-rs',
  'ferrite',
  'webdeck-pairing',
  'tiktools-core',
  'sonicboom',
  'sonora-cli',
] as const;
export type PostSlug = (typeof postSlugs)[number];

export interface Route {
  view: View;
  post: PostSlug | null;
}

export function hasPost(value: string | null): value is PostSlug {
  return value !== null && (postSlugs as readonly string[]).includes(value);
}

/** Canonical path of a view or article: /, /projects, /blog, /blog/<slug>, /about. */
export function pathFor(view: View, post: PostSlug | null = null): string {
  if (view === 'home') return '/';
  return view === 'blog' && post ? `/blog/${post}` : `/${view}`;
}

/** Reads a canonical path. Returns null for `/` and anything unknown so legacy URLs can still be parsed. */
export function routeFromPath(pathname: string): Route | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 1 && (views as readonly string[]).includes(parts[0]) && parts[0] !== 'home') {
    return { view: parts[0] as View, post: null };
  }
  if (parts.length === 2 && parts[0] === 'blog' && hasPost(parts[1])) return { view: 'blog', post: parts[1] };
  return null;
}

export function routeFromUrl(value: string): Route {
  const url = new URL(value);
  const byPath = routeFromPath(url.pathname);
  if (byPath) return byPath;
  let view = url.searchParams.get('view');
  if (view === 'portfolio') view = 'home';
  if (!(views as readonly string[]).includes(view ?? '')) {
    const postParam = url.searchParams.get('post');
    if (url.hash === '#blog' || url.hash.startsWith('#blog-') || (postParam !== null && hasPost(postParam))) {
      view = 'blog';
    } else if (url.hash === '#proyectos') {
      view = 'projects';
    } else if (['#sobre', '#contacto'].includes(url.hash)) {
      view = 'about';
    } else {
      view = 'home';
    }
  }
  const candidate = url.searchParams.get('post');
  return {
    view: view as View,
    post: view === 'blog' && hasPost(candidate) ? candidate : null,
  };
}

export function viewFromUrl(value: string): View {
  return routeFromUrl(value).view;
}
