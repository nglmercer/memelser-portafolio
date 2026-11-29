import type { PostSlug } from '../core/routing';

/** Portuguese and French copy for the article list; Spanish and English live in posts.ts. */
export const postTranslations: Record<PostSlug, Record<'pt' | 'fr', { title: string; excerpt: string }>> = {
  'napi-vm': {
    pt: {
      title: 'Um motor de JavaScript em Rust, do zero',
      excerpt: 'Lexer, parser, bytecode e um modelo de permissões explícito: como o napi-vm é montado e por que o código convidado não recebe nada por padrão.',
    },
    fr: {
      title: 'Un moteur JavaScript en Rust, from scratch',
      excerpt: "Lexer, parseur, bytecode et modèle de permissions explicite : comment napi-vm est construit et pourquoi le code invité ne reçoit rien par défaut.",
    },
  },
  'napi-bindings': {
    pt: {
      title: 'Mais de 15 bindings nativos para Node com napi-rs',
      excerpt: 'Janelas, áudio, câmera, torrents, WebRTC, SQLite: o padrão que repito para levar uma biblioteca de Rust ao Node.js, Bun e Deno.',
    },
    fr: {
      title: 'Plus de 15 bindings natifs pour Node avec napi-rs',
      excerpt: "Fenêtres, audio, caméra, torrents, WebRTC, SQLite : le schéma que je répète pour amener une bibliothèque Rust vers Node.js, Bun et Deno.",
    },
  },
  'obs-rs': {
    pt: {
      title: 'obs-rs: um experimento ambicioso demais',
      excerpt: 'Tentei reconstruir um motor de transmissão estilo OBS em Rust, sem uma linha de C. Considero-o um fracasso: aqui está o que deu certo e o que não deu.',
    },
    fr: {
      title: 'obs-rs : une expérience trop ambitieuse',
      excerpt: "J'ai tenté de reconstruire un moteur de diffusion de type OBS en Rust, sans une ligne de C. Je le considère comme un échec : voici ce qui a marché et ce qui n'a pas marché.",
    },
  },
  ferrite: {
    pt: {
      title: 'Um Vite sem Node: o que funciona e o que ainda não',
      excerpt: 'O Ferrite é um servidor de desenvolvimento, compilador e empacotador escrito em Rust. O que já funciona sem Node.js e o que ainda é transitório.',
    },
    fr: {
      title: "Un Vite sans Node : ce qui marche et ce qui ne marche pas encore",
      excerpt: "Ferrite est un serveur de développement, compilateur et bundler écrit en Rust. Ce qui fonctionne déjà sans Node.js et ce qui reste transitoire.",
    },
  },
  'webdeck-pairing': {
    pt: {
      title: 'Parear um celular sem digitar um IP',
      excerpt: 'Como o WebDeck autoriza um dispositivo com um QR, um código de verificação e a aprovação do administrador local.',
    },
    fr: {
      title: 'Appairer un téléphone sans taper d\'IP',
      excerpt: "Comment WebDeck autorise un appareil avec un QR, un code de vérification et l'approbation de l'administrateur local.",
    },
  },
  'tiktools-core': {
    pt: {
      title: 'Um núcleo, várias interfaces',
      excerpt: 'Como o TikTools compartilha um único núcleo entre a janela de desktop, a CLI e os agentes por meio de uma API de controle com esquemas.',
    },
    fr: {
      title: 'Un cœur, plusieurs interfaces',
      excerpt: "Comment TikTools partage un seul cœur entre la fenêtre de bureau, la CLI et les agents grâce à une API de contrôle à schémas.",
    },
  },
  sonicboom: {
    pt: {
      title: 'SonicBoom: um servidor de voz local em Rust',
      excerpt: 'Supertonic 3 sobre ONNX Runtime, GPU com reserva em CPU e uma API compatível com a OpenAI em um único binário.',
    },
    fr: {
      title: 'SonicBoom : un serveur vocal local en Rust',
      excerpt: "Supertonic 3 sur ONNX Runtime, GPU avec repli sur le CPU et une API compatible OpenAI dans un seul binaire.",
    },
  },
  'sonora-cli': {
    pt: {
      title: 'Minhas contribuições ao Sonora: controlar um player pelo terminal',
      excerpt: 'Fila, letras, playlists e movimento reduzido: oito contribuições integradas a um cliente de música nativo.',
    },
    fr: {
      title: 'Mes contributions à Sonora : piloter un lecteur depuis le terminal',
      excerpt: "File d'attente, paroles, playlists et mouvement réduit : huit contributions intégrées à un client de musique natif.",
    },
  },
};
