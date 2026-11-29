Sonora is an open-source native music client that plays streaming services and local files. I have eight merged contributions; most extend its command line so you can control the app from a terminal or a script.

## One binary, one running app

The CLI is the same `sonora` executable and talks to the instance that is already open. My changes make it usable in pipelines:

```bash
sonora lyrics --json | jq .current
sonora add --at 1 ~/music/track.flac
sonora queue move 42 0
sonora playlist create "Coding" --tracks 101 102 103
```

## What I added

| Command | What it does |
| --- | --- |
| `sonora queue` | Read-only snapshot of the queue |
| `sonora lyrics` | Synchronized lyrics of the current track |
| `sonora like` / `mute` | Like the track and mute |
| `sonora add --at N` | Queue at a position |
| `sonora queue remove/move/clear` | Edit what comes next |
| `sonora playlist …` | List, create, rename, add and delete |

## How a command is laid out

Each command goes through the same layers: the clap argument definition, the command type, its execution, and the way it travels over the control socket. Every change also adds its row to the README and an entry in the CHANGELOG, which is what the maintainers care about most.

## Reduced motion

The other contribution was on the interface side: Sonora detects the system preference to reduce animations on Linux, macOS and Windows, and reads it again when the app returns to the foreground. On older Linux portals that don't expose the setting, normal animations stay on. A generation counter keeps a late probe from overwriting a newer one.
