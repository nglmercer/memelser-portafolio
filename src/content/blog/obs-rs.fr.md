obs-rs est né comme un moteur de diffusion et d'enregistrement inspiré d'OBS Studio, écrit en Rust à partir de zéro avec une règle stricte : pas une ligne de C ou de C++ dans le dépôt, et aucun `unsafe` dans les crates du cœur. Il compte aujourd'hui environ 130 000 lignes de Rust. Je le considère comme une expérience ratée, et cet article explique pourquoi.

## Ce qui a fonctionné

- **Un moteur déterministe.** Scènes, sources, filtres, transitions, mixeur audio et synchronisation audio/vidéo avec correction de dérive, le tout avec des contrats bornés et couvert par des tests.
- **Des optimisations mesurées.** Les primitives de composition vidéo ont des chemins rapides, avec un rapport de temps pour les remesurer : une transformation identité est une copie, les lignes sans mise à l'échelle se déplacent avec un seul `memmove`, et la division par 255 est une multiplication avec décalage exacte.
- **Une tranche verticale sous Linux/X11** : capture d'écran (X11 et portail Wayland), audio PipeWire, une interface Slint et un panneau de contrôle accessible depuis le navigateur.

Le README lui-même le résume honnêtement : une tranche verticale utilisable, pas une pile de codecs et de protocoles de production, ni une parité avec OBS Studio.

## Ce qui n'a pas fonctionné

**Les performances.** Le banc d'essai de la base de référence du 20 août 2026 enregistrait 120 échéances d'image manquées sur 120 avec un seul thread, et 60 sur 60 avec plusieurs. Avec ces chiffres, impossible de déclarer l'objectif de 60 FPS atteint. Le banc d'essai se lance ainsi :

```bash
cargo run -p obs-rs-app --bin obs-rs-benchmark --release
```

**La règle « sans C » a heurté la réalité.** La sortie de production en RTMP/RTMPS s'appuie sur GStreamer et nécessite des encodeurs H.264 et AAC approuvés. Les notes de risque du projet reconnaissent elles-mêmes que des implémentations en Rust pur pourraient ne pas couvrir tous les codecs, conteneurs et protocoles.

**Je n'ai pas pu vérifier l'essentiel.** Le registre des bogues connus note que l'environnement de test n'avait ni serveur X11, ni compositeur Wayland, ni caméra, ni graphe PipeWire : plusieurs tests d'interface, de capture et de réseau ont été ignorés, et je n'ai jamais comparé OBS et obs-rs sur la même machine avec les mêmes scènes.

## Ce que j'en retiens

Une application de diffusion complète est un projet de systèmes qui prend plusieurs années ; le document de risques du dépôt le dit dès le départ. L'erreur a été de traiter cette phrase comme un avertissement plutôt que comme une contrainte. Si c'était à refaire, je commencerais par un seul chemin de bout en bout (une source, un codec, une sortie) avec un critère d'acceptation mesurable avant d'écrire le reste, et je ne promettrais pas une pureté (« sans C ») qui dépendait de pièces qui n'existaient pas encore.
