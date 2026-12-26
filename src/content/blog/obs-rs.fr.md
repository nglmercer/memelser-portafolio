obs-rs a commencé comme un moteur de diffusion et d'enregistrement inspiré d'OBS Studio, écrit en Rust de zéro avec une règle stricte : aucun C ni C++ nulle part dans le dépôt, et aucun `unsafe` dans les crates du cœur. Il compte aujourd'hui environ 130 000 lignes de Rust. Je le considère comme une expérience ratée, et cet article explique pourquoi.

## Ce qui a marché

- **Un moteur déterministe.** Scènes, sources, filtres, transitions, un mixeur audio et une synchronisation audio/vidéo avec correction de dérive, le tout avec des contrats bornés et couvert par des tests.
- **Des optimisations mesurées.** Les primitives de composition vidéo ont des chemins rapides avec un rapport de chronométrage pour les remesurer : une transformation identité est une copie, les lignes non mises à l'échelle se déplacent avec un seul `memmove`, et la division par 255 est un multiply-shift exact.
- **Une tranche verticale Linux/X11** : capture d'écran (X11, et le portail sur Wayland), audio PipeWire, une interface Slint et une surface de contrôle accessible depuis le navigateur.

Le README lui-même le résume honnêtement : une tranche verticale utilisable, pas une pile de codecs et de protocoles de production, et pas la parité avec OBS Studio.

## Ce qui n'a pas marché

**Les performances.** Le benchmark de la baseline du 20 août 2026 a enregistré 120 échéances de frame manquées sur 120 avec un seul worker et 60 sur 60 avec plusieurs. Ces chiffres ne pouvaient pas servir à revendiquer l'objectif de 60 FPS. Le benchmark se lance ainsi :

```bash
cargo run -p obs-rs-app --bin obs-rs-benchmark --release
```

**La règle « pas de C » s'est heurtée au réel.** La sortie RTMP/RTMPS de production repose sur GStreamer, et elle a besoin d'encodeurs H.264 et AAC approuvés. Les propres notes de risque du projet admettent que des implémentations en Rust pur peuvent ne pas couvrir tous les codecs, conteneurs et protocoles.

**Je n'ai pas pu vérifier ce qui comptait.** Le journal des bugs connus note que l'environnement de test n'avait ni serveur X11, ni compositeur Wayland, ni caméra, ni graphe PipeWire : plusieurs tests d'interface, de capture et de réseau ont été ignorés, et je n'ai jamais comparé OBS à obs-rs sur la même machine avec les mêmes scènes.

## Ce que j'en retiens

Une application de diffusion complète, c'est un projet systèmes de plusieurs années ; le document de risques du dépôt le dit dès le départ. L'erreur a été de traiter cette phrase comme un avertissement plutôt que comme une contrainte. Si je devais recommencer, je partirais d'un seul chemin de bout en bout (une source, un codec, une sortie) avec un critère d'acceptation mesurable avant d'écrire le reste, et je ne promettrais pas une pureté (« pas de C ») qui dépendait de pièces qui n'existaient pas encore.
