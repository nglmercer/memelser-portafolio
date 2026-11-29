O napi-vm executa JavaScript dentro de um motor escrito em Rust. Tem seu próprio parser, interpretador, motor de bytecode, funções nativas do ECMAScript, sistema de módulos e serviço de linguagem, e pode ser embutido em Node.js, em Rust ou em WebAssembly. Entre `crates/` e `src/` soma mais de 180 000 linhas de Rust.

## Do texto ao resultado

Um programa convidado passa por quatro etapas, e cada uma vive em seu próprio módulo:

| Etapa | Módulo | Responsabilidade |
| --- | --- | --- |
| Lexer | `lexer.rs` | Tokens e posições de origem |
| Parser | `parser/` | AST e validação |
| Bytecode | `bytecode/` | Compilação, verificação e execução |
| Interpretador | `interpreter/` | Chamadas, ambientes, módulos e tarefas |

O bytecode cobre as formas de código que suporta; o que ainda não cobre cai em um interpretador sobre a AST com a mesma semântica. Os objetos compartilham «formas» que descrevem a disposição de suas chaves, e os caches em linha verificam a forma antes de ler uma propriedade.

## Memória: referências contadas e ciclos explícitos

Os grafos de objetos usam contagem de referências mais uma coleta explícita de ciclos, executada em um ponto de repouso. Isso tem um custo: o código nativo que captura valores do convidado precisa fixá-los com `RootPin`, porque o coletor não enxerga dentro de uma closure de Rust. Isso está documentado como regra no repositório, junto com os testes de regressão de propriedade.

## Permissões: nada por padrão

O núcleo não instala por conta própria APIs de sistema de arquivos nem de rede. A integração se divide em três passos que convém manter distintos na configuração de uma aplicação:

1. Uma *feature* do Cargo torna uma implementação disponível.
2. Chamadas do builder ou métodos do binding escolhem quais capacidades são instaladas.
3. As concessões de permissão autorizam operações concretas.

O guia de segurança insiste em expor operações pequenas com argumentos validados, e não objetos arbitrários do host nem um `require` sem restrições. Também é claro sobre os limites: um teto de iterações não é uma cota de CPU do sistema operacional, e uma proteção de alocações não é um teto de memória do processo. Para limites rígidos é preciso isolamento no nível do processo.

## Usando

```js
const { Vm } = require('./index.js');
const vm = new Vm();
try {
  vm.setGlobal('price', 21);
  const result = vm.run('price * 2');
  console.log(result); // "42": run() devolve texto formatado
} finally {
  vm.dispose();
}
```

O TikTools o usa para executar automações em JavaScript em um ambiente isolado.
