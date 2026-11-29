O TikTools é um aplicativo de desktop e um host sem interface para o TikTok LIVE: conecta-se a salas ao vivo, mostra o chat e a atividade, distribui pontos aos espectadores e executa automações locais. A decisão de arquitetura da qual tudo mais depende é ter **um único núcleo** que todas as outras peças consomem.

## Um dono do estado

O desktop constrói um único `AppCore`. O Winit é dono do laço de eventos, o Wry da webview e uma integração própria da bandeja do sistema. A interface em Vue não recebe um banco de dados nem um objeto de integração nativa: fala com o núcleo por meio de uma API de controle JSON-RPC, a mesma que a CLI e os agentes usam.

## Adicionar uma operação

Seguir uma operação de ponta a ponta é um percurso curto:

1. O método é registrado em `crates/tiktools-control-api/src/modules/`, com seus esquemas, política e metadados de descoberta.
2. O manipulador chega a `crates/tiktools-core/src/control/` e ao serviço dono do dado: a validação de domínio e as mutações persistentes vivem ali, não no adaptador de transporte.
3. Adiciona-se o wrapper tipado em `tiktools-client`; um teste de paridade compara a cobertura do SDK com a superfície registrada.
4. O frontend o consome a partir de `control-client.ts`.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

Esse teste de paridade existe para que um método registrado sem seu wrapper tipado não passe despercebido.

## Headless de verdade

`host --ipc`, `host --stdio` e `--standalone` criam um host sem interface com seu próprio dono; os comandos normais da CLI se conectam ao dono que já está em execução. Assim todos os clientes observam a mesma operação e o mesmo caminho de eventos.

## Extensível sem recompilar

As automações em JavaScript rodam em um ambiente isolado com [napi-vm](/blog/napi-vm), e os plugins são descobertos em tempo de execução (nativos, de processo e, opcionalmente, WASM). A persistência usa SQLite e o repositório exige `cargo clippy -D warnings`, Vitest e testes de ponta a ponta com Playwright.
