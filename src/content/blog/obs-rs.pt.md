O obs-rs nasceu como um motor de transmissão e gravação inspirado no OBS Studio, escrito em Rust do zero e com uma regra estrita: nenhuma linha de C ou C++ no repositório, e nada de `unsafe` nos crates do núcleo. Hoje tem cerca de 130 000 linhas de Rust. Considero-o um experimento fracassado, e este artigo explica por quê.

## O que funcionou

- **Um motor determinístico.** Cenas, fontes, filtros, transições, mixer de áudio e sincronização de áudio e vídeo com correção de deriva, tudo com contratos limitados e coberto por testes.
- **Otimizações medidas.** As primitivas de composição de vídeo têm caminhos rápidos com um relatório de tempos para medi-las de novo: uma transformação identidade é uma cópia, as linhas sem escala se movem com um único `memmove` e a divisão por 255 é uma multiplicação com deslocamento exata.
- **Uma fatia vertical em Linux/X11**: captura de tela (X11 e portal no Wayland), áudio com PipeWire, uma interface com Slint e um painel de controle acessível pelo navegador.

O próprio README resume com honestidade: uma fatia vertical utilizável, não uma pilha de codecs e protocolos de produção nem paridade com o OBS Studio.

## O que não

**O desempenho.** O benchmark da linha de base de 20 de agosto de 2026 registrou 120 de 120 prazos de quadro perdidos com uma única thread e 60 de 60 com várias. Com esses números não dava para dar a meta de 60 FPS por cumprida. O benchmark roda assim:

```bash
cargo run -p obs-rs-app --bin obs-rs-benchmark --release
```

**A regra «sem C» bateu na realidade.** A saída de produção por RTMP/RTMPS se apoia no GStreamer e precisa de codificadores H.264 e AAC aprovados. As próprias notas de risco do projeto admitem que implementações em Rust puro talvez não cubram todos os codecs, contêineres e protocolos.

**Não consegui verificar o que importava.** O registro de bugs conhecidos anota que o ambiente de testes não tinha servidor X11, compositor Wayland, câmera nem grafo do PipeWire: vários testes de interface, captura e rede foram ignorados, e nunca cheguei a comparar o OBS com o obs-rs na mesma máquina e com as mesmas cenas.

## O que levo disso

Um aplicativo de transmissão completo é um projeto de sistemas de vários anos; o documento de riscos do próprio repositório diz isso desde o início. O erro foi tratar essa frase como um aviso e não como uma restrição. Se eu repetisse, começaria por um único caminho de ponta a ponta (uma fonte, um codec, uma saída) com um critério de aceitação mensurável antes de escrever o resto, e não prometeria uma pureza («sem C») que dependia de peças que ainda não existiam.
