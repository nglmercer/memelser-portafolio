O obs-rs começou como um motor de transmissão e gravação inspirado no OBS Studio, escrito em Rust do zero com uma regra rígida: nada de C ou C++ em nenhum lugar do repositório, e nenhum `unsafe` nos crates do núcleo. Hoje tem cerca de 130.000 linhas de Rust. Eu o considero um experimento fracassado, e este artigo explica por quê.

## O que funcionou

- **Um motor determinístico.** Cenas, fontes, filtros, transições, um mixer de áudio e sincronização de áudio/vídeo com correção de deriva, tudo com contratos delimitados e coberto por testes.
- **Otimizações medidas.** As primitivas de composição de vídeo têm caminhos rápidos com um relatório de tempo para medi-las de novo: uma transformação identidade é uma cópia, linhas sem escala se movem com um único `memmove`, e a divisão por 255 é um multiply-shift exato.
- **Uma fatia vertical Linux/X11**: captura de tela (X11 e o portal no Wayland), áudio PipeWire, uma interface Slint e uma superfície de controle acessível pelo navegador.

O próprio README resume com honestidade: uma fatia vertical utilizável, não uma pilha de codecs e protocolos de produção, e não paridade com o OBS Studio.

## O que não funcionou

**Desempenho.** O benchmark na linha de base de 20 de agosto de 2026 registrou 120 de 120 prazos de quadro perdidos com um único worker e 60 de 60 com vários. Esses números não podiam ser usados para alegar a meta de 60 FPS. O benchmark roda assim:

```bash
cargo run -p obs-rs-app --bin obs-rs-benchmark --release
```

**A regra "sem C" encontrou a realidade.** A saída RTMP/RTMPS de produção depende do GStreamer, e precisa de encoders H.264 e AAC aprovados. As próprias notas de risco do projeto admitem que implementações em Rust puro podem não cobrir todos os codecs, contêineres e protocolos.

**Não consegui verificar o que importava.** O log de bugs conhecidos observa que o ambiente de teste não tinha servidor X11, compositor Wayland, câmera nem grafo PipeWire: vários testes de GUI, captura e rede foram ignorados, e eu nunca comparei o OBS contra o obs-rs na mesma máquina com as mesmas cenas.

## O que tiro disso

Uma aplicação de transmissão completa é um projeto de sistemas de vários anos; o próprio documento de riscos do repositório diz isso desde o início. O erro foi tratar essa frase como um aviso em vez de uma restrição. Se eu fizesse de novo, começaria com um único caminho ponta a ponta (uma fonte, um codec, uma saída) com um critério de aceitação mensurável antes de escrever o resto, e não prometeria uma pureza ("sem C") que dependia de peças que ainda não existiam.
