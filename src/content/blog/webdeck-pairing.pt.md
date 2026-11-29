O WebDeck transforma o navegador de um celular em um painel de controle do PC. O problema de design é quem pode apertar os botões: uma URL na rede local não deveria ser uma chave.

## O fluxo

1. No PC você abre **Connect Device**; o assistente ativa o acesso por LAN e mostra um QR de convite.
2. O celular o escaneia e envia automaticamente um nome sugerido.
3. Os dois lados comparam um código de verificação de seis dígitos.
4. Um administrador **local** aprova a solicitação e escolhe a duração: temporária (15 minutos), 30 dias ou até revogar.

Ter o convite não concede nenhuma ação. Só quem possui o segredo de reivindicação e chega do endereço de origem correto pode receber a credencial aprovada.

## Limites e credenciais

Tudo é limitado: no máximo 32 convites e 32 solicitações pendentes, duas solicitações por origem, vida útil de dois minutos, limites de taxa e um único vencedor quando várias reivindicações disputam o mesmo convite. As credenciais são geradas aleatoriamente, guardadas como hashes SHA-256 e entregues somente pelo endpoint de reivindicação autenticado com o segredo. Os eventos em tempo real não carregam segredos.

## Permissões por capacidade

Cada dispositivo recebe um perfil: *Somente ver*, *Controlar meu deck*, *Controlador completo* ou *Personalizado*. As permissões são por capacidade (leitura, entrada, áudio, janelas, energia, scripts, rede e plugins) e são verificadas em cada comando, inclusive nas ações aninhadas dentro de um fluxo. Um perfil recomendado nunca modifica por conta própria uma concessão existente, e ampliar permissões só soma o que foi solicitado sem tocar na expiração.

## Revogar

Revogar bloqueia o próximo comando, HTTP ou em tempo real, mesmo que o socket continue aberto; além disso, os sockets ativos são fechados e um batimento a cada cinco segundos detecta expirações e mudanças feitas por outros processos. Nada é repetido sozinho: depois de se recuperar, o dispositivo deve refazer sua ação.

## Testando

A partir do código-fonte, e abra `http://127.0.0.1:5000`:

```sh
npm ci --prefix frontend
npm run build --prefix frontend
cargo run --locked --bin webdeck -- --no-tray
```

Para ver um deck de demonstração de 8 × 4 com os efeitos de desktop simulados, `node tools/demo/run.mjs`.

## O que não promete

O transporte HTTP em LAN só é adequado para redes confiáveis; se você precisa de criptografia, é preciso implantar HTTPS separadamente. Não há relé pela internet nem redirecionamento automático de portas.
