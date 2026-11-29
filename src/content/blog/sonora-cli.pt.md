O Sonora é um cliente de música nativo e de código aberto que toca serviços de streaming e arquivos locais. Tenho oito contribuições integradas; quase todas ampliam sua linha de comando para controlar o app a partir de um terminal ou de um script.

## Um binário, um app em execução

A CLI é o mesmo executável `sonora` e fala com a instância que já está aberta. Minhas mudanças a deixam utilizável em pipelines:

```bash
sonora lyrics --json | jq .current
sonora add --at 1 ~/musica/faixa.flac
sonora queue move 42 0
sonora playlist create "Para programar" --tracks 101 102 103
```

## O que adicionei

| Comando | O que faz |
| --- | --- |
| `sonora queue` | Instantâneo da fila somente leitura |
| `sonora lyrics` | Letra sincronizada da faixa atual |
| `sonora like` / `mute` | Curtir a faixa e silenciar |
| `sonora add --at N` | Enfileirar em uma posição |
| `sonora queue remove/move/clear` | Editar o que vem a seguir |
| `sonora playlist …` | Listar, criar, renomear, adicionar e apagar |

## Como um comando é organizado

Cada comando percorre as mesmas camadas: a definição de argumentos com clap, o tipo de comando, sua execução e a forma como viaja pelo socket de controle. Cada mudança também inclui sua linha no README e uma entrada no CHANGELOG, que é o que os mantenedores mais cuidam.

## Movimento reduzido

A outra contribuição foi de interface: o Sonora detecta a preferência do sistema de reduzir animações no Linux, macOS e Windows, e a lê de novo quando o app volta ao primeiro plano. Em portais Linux antigos que não expõem essa configuração, as animações normais continuam ligadas. Um contador de geração evita que uma leitura tardia sobrescreva uma mais recente.
