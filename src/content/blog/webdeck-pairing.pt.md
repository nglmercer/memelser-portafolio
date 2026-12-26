O WebDeck transforma o navegador de um celular em um painel de controle para o seu PC. O problema de design é quem pode apertar os botões: uma URL na rede local não deveria ser uma chave.

## O fluxo

1. No PC, você abre **Connect Device**; o assistente habilita o acesso à LAN e mostra um QR de convite.
2. O celular escaneia e envia automaticamente um nome sugerido.
3. Os dois lados comparam um código de verificação de seis dígitos.
4. Um administrador **local** aprova a solicitação e escolhe uma duração: temporária (15 minutos), 30 dias ou até ser revogada.

Ter o convite não concede nenhuma ação. Só quem tem o segredo do claim e chega do endereço de origem correspondente pode receber a credencial aprovada.

## Limites e credenciais

Tudo é limitado: no máximo 32 convites e 32 solicitações pendentes, duas solicitações por origem, tempo de vida de dois minutos, limites de taxa, e um único vencedor quando vários claims disputam o mesmo convite. As credenciais são geradas aleatoriamente, armazenadas como hashes SHA-256 e entregues apenas pelo endpoint de claim autenticado com o segredo. Eventos em tempo real não carregam segredos.

## Permissões baseadas em capacidades

Cada dispositivo recebe um perfil: *View Only*, *Control My Deck*, *Full Controller* ou *Custom*. As permissões são por capacidade (leitura, entrada, áudio, janelas, energia, scripts, rede e plugins) e são verificadas em cada comando, incluindo ações aninhadas dentro de um workflow. Um perfil recomendado nunca altera sozinho uma concessão existente, e ampliar permissões só adiciona o que foi pedido, sem mexer na expiração.

## Revogando

Revogar bloqueia o próximo comando, HTTP ou em tempo real, mesmo que o socket ainda esteja aberto; sockets ativos também são fechados, e um heartbeat de cinco segundos detecta expirações e mudanças feitas por outros processos. Nada é repetido automaticamente: depois de se recuperar, o dispositivo precisa repetir a ação.

## Experimente

A partir do código-fonte, depois abra `http://127.0.0.1:5000`:

```sh
npm ci --prefix frontend
npm run build --prefix frontend
cargo run --locked --bin webdeck -- --no-tray
```

Para um deck de demonstração 8 × 4 com efeitos de desktop simulados, rode `node tools/demo/run.mjs`.

## O que ele não promete

HTTP na LAN só é adequado para redes confiáveis; se você precisa de criptografia, o HTTPS deve ser implantado separadamente. Não há relay pela internet nem encaminhamento de porta automático.
