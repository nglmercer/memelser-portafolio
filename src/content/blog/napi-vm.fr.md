napi-vm exécute du JavaScript dans un moteur écrit en Rust. Il a son propre parseur, son interpréteur, son moteur de bytecode, des fonctions natives d'ECMAScript, un système de modules et un service de langage, et peut être embarqué dans Node.js, en Rust ou en WebAssembly. Entre `crates/` et `src/`, il dépasse les 180 000 lignes de Rust.

## Du texte au résultat

Un programme invité passe par quatre étapes, chacune dans son propre module :

| Étape | Module | Responsabilité |
| --- | --- | --- |
| Lexer | `lexer.rs` | Jetons et positions d'origine |
| Parseur | `parser/` | AST et validation |
| Bytecode | `bytecode/` | Compilation, vérification et exécution |
| Interpréteur | `interpreter/` | Appels, environnements, modules et tâches |

Le bytecode couvre les formes de code qu'il prend en charge ; ce qu'il ne couvre pas encore retombe sur un interpréteur d'AST à la sémantique identique. Les objets partagent des « formes » qui décrivent la disposition de leurs clés, et les caches en ligne vérifient la forme avant de lire une propriété.

## Mémoire : références comptées et cycles explicites

Les graphes d'objets utilisent le comptage de références plus une collecte explicite des cycles, lancée à un point de repos. Cela a un coût : le code natif qui capture des valeurs de l'invité doit les épingler avec `RootPin`, car le collecteur ne voit pas à l'intérieur d'une fermeture Rust. C'est documenté comme règle dans le dépôt, avec des tests de régression sur la propriété.

## Permissions : rien par défaut

Le cœur n'installe pas de lui-même d'API de système de fichiers ni de réseau. L'intégration se fait en trois étapes qu'il vaut mieux garder distinctes dans la configuration d'une application :

1. Une *feature* Cargo rend une implémentation disponible.
2. Des appels du builder ou des méthodes du binding choisissent les capacités installées.
3. Les octrois de permissions autorisent des opérations précises.

Le guide de sécurité insiste pour exposer de petites opérations aux arguments validés, et non des objets arbitraires de l'hôte ni un `require` sans restriction. Il est aussi clair sur les limites : un plafond d'itérations n'est pas un quota de CPU du système, et une protection des allocations n'est pas un plafond de mémoire du processus. Pour des limites strictes, il faut une isolation au niveau du processus.

## L'utiliser

```js
const { Vm } = require('./index.js');
const vm = new Vm();
try {
  vm.setGlobal('price', 21);
  const result = vm.run('price * 2');
  console.log(result); // "42" : run() renvoie du texte formaté
} finally {
  vm.dispose();
}
```

TikTools s'en sert pour exécuter des automatisations JavaScript dans un environnement isolé.
