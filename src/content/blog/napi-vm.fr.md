napi-vm exécute du JavaScript dans un moteur écrit en Rust. Il possède son propre parseur, interpréteur, moteur de bytecode, builtins ECMAScript, système de modules et service de langage, et il s'intègre dans Node.js, Rust ou WebAssembly. Entre `crates/` et `src/`, cela représente plus de 180 000 lignes de Rust.

## Du texte au résultat

Un programme invité passe par quatre étapes, chacune dans son propre module :

| Étape | Module | Responsabilité |
| --- | --- | --- |
| Lexer | `lexer.rs` | Tokens et positions dans la source |
| Parser | `parser/` | Construction et validation de l'AST |
| Bytecode | `bytecode/` | Compilation, vérification et exécution |
| Interpréteur | `interpreter/` | Appels, environnements, modules et jobs |

Le bytecode couvre les formes qu'il prend en charge ; tout ce qu'il ne couvre pas encore retombe sur un interpréteur AST avec la même sémantique. Les objets partagent des « shapes » qui décrivent la disposition de leurs clés, et les caches inline vérifient la shape avant de lire une propriété.

## Mémoire : comptage de références et cycles explicites

Les graphes d'objets utilisent le comptage de références plus une collecte explicite des cycles, exécutée à un point de repos. Cela a un coût : le code natif qui capture des valeurs invitées doit les épingler avec `RootPin`, car le collecteur ne voit pas à l'intérieur d'une closure Rust. C'est documenté comme une règle dans le dépôt, aux côtés des tests de régression de propriété (ownership).

## Permissions : rien par défaut

Le cœur n'installe pas d'API de système de fichiers ou de réseau de lui-même. L'intégration se découpe en trois étapes qu'il vaut la peine de garder séparées dans la configuration d'une application :

1. Une feature Cargo rend une implémentation disponible.
2. Des appels de builder ou des méthodes de binding choisissent quelles capacités sont installées.
3. Des autorisations de permission donnent le droit à des opérations précises.

Le guide de sécurité insiste sur des opérations petites avec des arguments validés, plutôt que des objets hôte arbitraires ou un `require` sans restrictions. Il est aussi clair sur les limites : un plafond de boucles n'est pas un quota CPU du système d'exploitation, et une garde d'allocation n'est pas un plafond mémoire dur du processus. Les limites dures exigent une isolation au niveau du processus.

## L'utiliser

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

TikTools s'en sert pour exécuter des automatisations JavaScript dans un bac à sable.
