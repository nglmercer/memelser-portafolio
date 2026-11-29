SonicBoom est un serveur de synthèse vocale écrit en Rust : il exécute le modèle Supertonic 3 sur ONNX Runtime et renvoie l'audio en HTTP, avec une API compatible avec celle d'OpenAI.

## Pourquoi il existe

Je voulais une voix synthétique locale pour des outils de streaming, sans dépendre d'un service externe ni de Python. Le serveur est un seul binaire : il télécharge le modèle au premier lancement, le vérifie avec un hachage SHA-256 compilé dans le binaire et écoute sur le port 17842. L'inférence essaie d'abord le GPU (WebGPU : Vulkan sous Linux, D3D12 sous Windows, Metal sous macOS) et, s'il n'y en a pas d'utilisable, bascule sur le CPU sans intervention.

## Une API que les clients connaissent déjà

Les clients qui parlent à OpenAI changent seulement l'URL de base :

```bash
curl http://127.0.0.1:17842/v1/audio/speech \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"tts-1","input":"Bonjour le monde","voice":"alloy","response_format":"wav"}' \
  -o bonjour.wav
```

Il gère `opus`, `mp3`, `wav` et `flac`. Les limites sont explicites : le paramètre `speed` n'accepte que `1.0`, car je n'ai pas implémenté le réglage de vitesse, et une valeur inconnue renvoie `400` au lieu d'être ignorée en silence.

## Normalisation du texte

Avant la synthèse, un normaliseur écrit en Rust (sans réseau ni nouvelle dépendance) convertit dates, prix, heures et unités en texte prononçable. Une requête peut le désactiver avec `"normalization": "off"`. La documentation est claire sur sa portée : il corrige le texte symbolique, pas la prononciation du modèle.

## Fournisseurs et TikTools

Supertonic est le fournisseur par défaut. Reverb-TTS, qui clone des voix, est désactivé tant qu'on ne l'active pas dans la configuration. Les deux partagent un contrat `TtsProvider` et des erreurs typées traduites en codes HTTP. TikTools l'utilise pour lire le chat en direct via des tâches asynchrones sur `/api/tts/jobs`.

Il fournit aussi un panneau d'administration, une file de lecture côté serveur, le choix du périphérique de sortie et la transcription vocale.
