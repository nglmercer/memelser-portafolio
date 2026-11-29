O Ferrite busca a experiência do Vite (servidor de desenvolvimento com HMR, compilação de TypeScript, resolução de npm, SSR e empacotamento para produção) com um único binário de Rust e sem precisar de Node.js. O workspace tem 25 crates com responsabilidades separadas: resolvedor, grafo de módulos, transformação com Oxc, servidor, HMR, CSS, assets, npm, bundler, SSR, cache e um executor E2E próprio baseado em Chromium.

## Começando

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

As dependências são instaladas em `.ferrite/npm/` em vez de `node_modules`:

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## «Sem Node», com ressalvas

O projeto define o termo com cuidado: *Rust operacional* significa que o uso normal não precisa de um executável de Node, npm, bun ou pnpm. Ainda não significa que tudo esteja implementado em Rust nem que todos os perfis de framework cumpram isso. O estado atual por perfil:

| Perfil | Compilação | Node externo? |
| --- | --- | --- |
| Aplicações vanilla | Rust | Não |
| React (experimental) | Transformação nativa | Não |
| Vue 3.5.22 | Compilador oficial embutido no rquickjs | Não por padrão (experimental) |
| Svelte 5.39.6 | Compilador oficial embutido no rquickjs | Não por padrão (experimental) |

Para Vue e Svelte, o compilador oficial em JavaScript vai comprimido dentro do binário e é executado com um motor embutido. Para demonstrar que nenhum do projeto é usado, os testes de aceitação apagam os arquivos do compilador instalados antes de compilar. O runtime de JavaScript tem ainda um backend opcional baseado no [napi-vm](/blog/napi-vm).

## Testar de verdade

O `ferrite e2e` sobe o servidor e executa testes no Chromium com um cliente de CDP próprio, e o `ferrite compat` roda autoverificações ao vivo. Cada afirmação do projeto («coberto por…») aponta para um documento de evidência, e os executores de aceitação rejeitam falsos sucessos de zero testes.
