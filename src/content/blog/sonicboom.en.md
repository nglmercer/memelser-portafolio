SonicBoom is a text-to-speech server written in Rust: it runs the Supertonic 3 model on ONNX Runtime and returns audio over HTTP, with an OpenAI-compatible API.

## Why it exists

I wanted local synthetic voice for streaming tools without depending on an external service or on Python. The server is a single binary: it downloads the model on first run, checks it against a SHA-256 hash compiled into the binary, and listens on port 17842. Inference tries the GPU first (WebGPU: Vulkan on Linux, D3D12 on Windows, Metal on macOS) and falls back to CPU on its own when no usable GPU is found.

## An API clients already know

Clients that talk to OpenAI only change the base URL:

```bash
curl http://127.0.0.1:17842/v1/audio/speech \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"tts-1","input":"Hello, world","voice":"alloy","response_format":"wav"}' \
  -o hello.wav
```

It supports `opus`, `mp3`, `wav` and `flac`. The limits are explicit: `speed` only accepts `1.0` because I haven't implemented speed adjustment, and an unknown value returns `400` instead of being silently ignored.

## Text normalization

Before synthesis, a normalizer written in Rust (no network, no new dependencies) turns dates, prices, times and units into speakable text. A request can turn it off with `"normalization": "off"`. The docs state its scope plainly: it fixes symbolic text, not the model's pronunciation.

## Providers and TikTools

Supertonic is the default provider. Reverb-TTS, which clones voices, is disabled until you enable it in the configuration. Both share a `TtsProvider` contract and typed errors that map to HTTP status codes. TikTools uses it to read live chat through asynchronous jobs on `/api/tts/jobs`.

It also ships an admin panel, a server-side playback queue, output device selection and speech transcription.
