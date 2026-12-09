O Ferrite mira na experiência do Vite (um dev server com HMR, compilação de TypeScript, resolução de npm, SSR e bundling de produção) como um único binário Rust que não precisa de Node.js. O workspace tem 25 crates com responsabilidades separadas: resolver, grafo de módulos, transform baseado no Oxc, servidor, HMR, CSS, assets, npm, bundler, SSR, cache e seu próprio runner E2E baseado em Chromium.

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

## "Sem Node", com ressalvas

O projeto define o termo com cuidado: *operacionalmente só Rust* significa que o uso normal não precisa de um executável Node, npm, bun ou pnpm. Ainda não significa que tudo esteja implementado em Rust, nem que todo perfil de framework cumpra o requisito. O estado atual por perfil:

| Perfil | Compilação | Node externo? |
| --- | --- | --- |
| Apps Vanilla | Rust | Não |
| React (experimental) | Transform nativo | Não |
| Vue 3.5.22 | Compilador oficial embutido no rquickjs | Não por padrão (experimental) |
| Svelte 5.39.6 | Compilador oficial embutido no rquickjs | Não por padrão (experimental) |

Para Vue e Svelte, o compilador JavaScript oficial é comprimido dentro do binário e executado por um motor embutido. Para provar que nenhum compilador do lado do projeto é usado, os testes de aceitação apagam os arquivos do compilador instalado antes de compilar. O runtime de JavaScript também tem um backend opcional construído sobre o [napi-vm](?view=blog&post=napi-vm).

## Testando de verdade

`ferrite e2e` sobe o servidor e roda testes no Chromium através do seu próprio cliente CDP, e `ferrite compat` executa autoverificações ao vivo. Toda afirmação no projeto ("coberto por…") aponta para um documento de evidência, e os runners de aceitação rejeitam falsos sucessos de execuções com zero testes.
