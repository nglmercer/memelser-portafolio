O SonicBoom é um servidor de texto para voz escrito em Rust: executa o modelo Supertonic 3 no ONNX Runtime e devolve o áudio por HTTP, com uma API compatível com a da OpenAI.

## Por que existe

Eu queria voz sintética local para ferramentas de streaming sem depender de um serviço externo nem de Python. O servidor é um único binário: baixa o modelo na primeira execução, verifica-o contra um hash SHA-256 compilado no binário e fica pronto na porta 17842. A inferência tenta primeiro a GPU (WebGPU: Vulkan no Linux, D3D12 no Windows, Metal no macOS) e, se não houver uma utilizável, cai para a CPU sem intervenção.

## Uma API que os clientes já conhecem

Os clientes que falam com a OpenAI só trocam a URL base:

```bash
curl http://127.0.0.1:17842/v1/audio/speech \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"tts-1","input":"Olá, mundo","voice":"alloy","response_format":"wav"}' \
  -o ola.wav
```

Aceita `opus`, `mp3`, `wav` e `flac`. Os limites são explícitos: o parâmetro `speed` só aceita `1.0`, porque não implementei o ajuste de velocidade, e um valor desconhecido devolve `400` em vez de ser ignorado em silêncio.

## Normalização de texto

Antes de sintetizar, um normalizador escrito em Rust (sem rede nem dependências novas) converte datas, preços, horas e unidades em texto pronunciável. Pode ser desativado por requisição com `"normalization": "off"`. A documentação deixa claro seu alcance: corrige texto simbólico, não a pronúncia do modelo.

## Provedores e TikTools

O Supertonic é o provedor padrão. O Reverb-TTS, que clona vozes, fica desativado até ser habilitado na configuração. Ambos compartilham um contrato `TtsProvider` e erros tipados que viram códigos HTTP. O TikTools o usa para ler o chat ao vivo por meio de tarefas assíncronas em `/api/tts/jobs`.

Também traz um painel de administração, uma fila de reprodução no servidor, seleção de dispositivo de saída e transcrição de voz.
