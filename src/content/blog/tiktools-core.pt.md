O TikTools é um app desktop e um host headless para o TikTok LIVE: ele se conecta a salas ao vivo, mostra o chat e o engajamento, distribui pontos aos espectadores e roda automações locais. A decisão arquitetural na qual tudo se apoia é ter **um único núcleo** que todas as outras peças consomem.

## Um único dono do estado

O desktop constrói um único `AppCore`. O Winit é dono do event loop, o Wry da webview, e uma integração dedicada cuida da bandeja do sistema. A UI em Vue nunca recebe um banco de dados ou um objeto de integração nativa: ela conversa com o núcleo por uma API de controle JSON-RPC, a mesma usada pela CLI e por agentes.

## Adicionando uma operação

Rastrear uma operação de ponta a ponta é um caminho curto:

1. O método é registrado em `crates/tiktools-control-api/src/modules/`, com seus schemas, política e metadados de descoberta.
2. O handler chega a `crates/tiktools-core/src/control/` e ao serviço que é dono dos dados: validação de domínio e mutações persistentes ficam ali, não no adaptador de transporte.
3. Um wrapper tipado é adicionado em `tiktools-client`; um teste de paridade compara a cobertura do SDK com a superfície registrada.
4. O frontend o consome em `control-client.ts`.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

Esse teste de paridade existe para que um método registrado sem o seu wrapper tipado não passe despercebido.

## Genuinamente headless

`host --ipc`, `host --stdio` e `--standalone` criam um host headless com seu próprio dono; comandos comuns da CLI se conectam ao dono que já está rodando. Assim todo cliente observa a mesma operação e o mesmo caminho de eventos.

## Extensível sem recompilar

As automações em JavaScript rodam em um sandbox com [napi-vm](?view=blog&post=napi-vm), e os plugins são descobertos em tempo de execução (nativos, de processo e, opcionalmente, WASM). A persistência usa SQLite, e o repositório exige `cargo clippy -D warnings`, Vitest e testes ponta a ponta com Playwright.
