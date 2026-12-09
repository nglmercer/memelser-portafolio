O napi-vm executa JavaScript dentro de um motor escrito em Rust. Ele tem seu próprio parser, interpretador, motor de bytecode, builtins de ECMAScript, sistema de módulos e serviço de linguagem, e se embute no Node.js, no Rust ou no WebAssembly. Entre `crates/` e `src/` soma mais de 180.000 linhas de Rust.

## Do texto ao resultado

Um programa convidado passa por quatro estágios, cada um no seu próprio módulo:

| Estágio | Módulo | Responsabilidade |
| --- | --- | --- |
| Lexer | `lexer.rs` | Tokens e posições no código-fonte |
| Parser | `parser/` | Construção e validação da AST |
| Bytecode | `bytecode/` | Compilação, verificação e execução |
| Interpretador | `interpreter/` | Chamadas, ambientes, módulos e jobs |

O bytecode cobre as formas que suporta; o que ele ainda não cobre cai em um interpretador de AST com a mesma semântica. Os objetos compartilham "shapes" que descrevem o layout das suas chaves, e as caches inline verificam o shape antes de ler uma propriedade.

## Memória: contagem de referências e ciclos explícitos

Os grafos de objetos usam contagem de referências mais uma coleta explícita de ciclos que roda em um ponto de quiescência. Isso tem um custo: código nativo que captura valores convidados precisa fixá-los com `RootPin`, porque o coletor não enxerga dentro de uma closure Rust. Está documentado como regra no repositório, junto com os testes de regressão de propriedade (ownership).

## Permissões: nada por padrão

O núcleo não instala APIs de sistema de arquivos ou de rede por conta própria. A integração se divide em três etapas que vale a pena manter separadas na configuração de uma aplicação:

1. Uma feature do Cargo disponibiliza uma implementação.
2. Chamadas do builder ou métodos do binding escolhem quais capacidades são instaladas.
3. Concessões de permissão autorizam operações específicas.

O guia de segurança insiste em operações pequenas com argumentos validados, em vez de objetos arbitrários do host ou um `require` sem restrições. Ele também é claro sobre os limites: um teto de laço não é uma cota de CPU do sistema operacional, e uma proteção de alocação não é um teto rígido de memória do processo. Limites rígidos exigem isolamento em nível de processo.

## Usando

```js
const { Vm } = require('./index.js');
const vm = new Vm();
try {
  vm.setGlobal('price', 21);
  const result = vm.run('price * 2');
  console.log(result); // "42": run() returns formatted text
} finally {
  vm.dispose();
}
```

O TikTools o usa para executar automações em JavaScript dentro de um sandbox.
