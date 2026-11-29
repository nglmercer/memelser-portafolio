Sonora est un client de musique natif et open source qui lit des services de streaming et des fichiers locaux. J'ai huit contributions intégrées ; presque toutes étendent sa ligne de commande pour contrôler l'application depuis un terminal ou un script.

## Un binaire, une application en cours d'exécution

La CLI est le même exécutable `sonora` et parle à l'instance déjà ouverte. Mes changements la rendent utilisable dans des pipelines :

```bash
sonora lyrics --json | jq .current
sonora add --at 1 ~/musique/titre.flac
sonora queue move 42 0
sonora playlist create "Pour coder" --tracks 101 102 103
```

## Ce que j'ai ajouté

| Commande | Ce qu'elle fait |
| --- | --- |
| `sonora queue` | Instantané en lecture seule de la file |
| `sonora lyrics` | Paroles synchronisées du titre en cours |
| `sonora like` / `mute` | Aimer le titre et couper le son |
| `sonora add --at N` | Mettre en file à une position |
| `sonora queue remove/move/clear` | Modifier la suite |
| `sonora playlist …` | Lister, créer, renommer, ajouter et supprimer |

## Comment une commande est organisée

Chaque commande traverse les mêmes couches : la définition des arguments avec clap, le type de commande, son exécution et la façon dont elle circule sur le socket de contrôle. Chaque changement ajoute aussi sa ligne dans le README et une entrée dans le CHANGELOG, ce qui compte le plus pour les mainteneurs.

## Mouvement réduit

L'autre contribution touchait l'interface : Sonora détecte la préférence système de réduction des animations sous Linux, macOS et Windows, et la relit quand l'application repasse au premier plan. Sur les anciens portails Linux qui n'exposent pas ce réglage, les animations normales restent actives. Un compteur de génération empêche une lecture tardive d'écraser une plus récente.
