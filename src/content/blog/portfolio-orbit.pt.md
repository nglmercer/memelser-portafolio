Este site é o próprio projeto. Em vez de mostrar uma captura de tela da minha atividade no GitHub, eu a renderizo como um sistema orbital 3D: cada dia de contribuição é um nó orbitando em camadas inclinadas ao redor de um núcleo compacto, e você pode girar, aproximar e ler a contagem de qualquer dia. Por trás disso há três peças que vale a pena explicar: o modelo de dados puro, a cena Three.js e a migração de scripts soltos para uma suíte de testes de verdade.

## Um modelo puro, testável sem navegador

A cena não sabe nada sobre o GitHub. Ela recebe um array de dias (`{ date, count }`) e um modelo transforma isso em posições orbitais: raio pela intensidade, fase pela data, inclinação pela camada. Esse modelo é TypeScript puro, sem DOM, então é testado no Node em milissegundos:

```ts
import { describe, expect, it } from 'vitest';
import { orbitPosition } from '../src/three/constellationModel';

describe('constellation', () => {
  it('places stronger days on outer shells', () => {
    const weak = orbitPosition({ date: '2026-12-01', count: 1 }, 0);
    const strong = orbitPosition({ date: '2026-12-01', count: 40 }, 0);
    expect(strong.radius).toBeGreaterThan(weak.radius);
  });
});
```

Separar o modelo da cena rende duas vezes: os testes de lógica rodam sem WebGL, e a cena só se preocupa com câmera, iluminação e animação.

## De scripts soltos para o Vitest

Antes, havia seis scripts de verificação (`verify-blog.mts`, `verify-terrain.mts`, …) que precisavam ser executados à mão e que ninguém executava por acidente. Migrei-os para o Vitest mantendo as mesmas asserções: paridade de tradução entre 10 locales, consistência do snapshot do GitHub (365 dias consecutivos, soma de estrelas dos repositórios próprios), metadados dos artigos e rotas do CV. Um comando agora cobre tudo:

```bash
npm test        # 7 suites, ~930 lines of tests
npm run typecheck
npm run build
```

O teste de i18n é o que mais se paga: ele exige que os 10 dicionários tenham exatamente as mesmas chaves e que nenhum placeholder `{count}` se perca na tradução. Quando adiciono uma nova chave em espanhol, o teste me obriga a adicioná-la em alemão, japonês e árabe antes do merge.

## Dados frescos sem servidor próprio

O snapshot do GitHub não é raspado no navegador. Um cron diário (06:00 UTC) roda em um Cloudflare Worker via Void, consulta a REST API e guarda o resultado no KV com TTL de 7 dias; o frontend o lê em `/api/github` e recorre a um JSON empacotado se o KV não responder. A API do GitHub não consegue reconstruir o histórico diário de contribuições, então cada sincronização carrega o histórico anterior adiante e só substitui repositórios, estrelas e commits recentes:

```ts
// routes/api/github.ts — KV first, bundle as fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

O resultado é uma página estática rápida que ainda mostra a atividade de ontem, sem chaves no cliente graças a um token guardado como segredo do Worker. E como tudo isso vive em [o repositório](https://github.com/nglmercer/memelser-portafolio), o próprio portfólio funciona como evidência: Three.js/WebGL, Vue 3 com TypeScript, ferramental Vize e Biome, testes com Vitest e deploy de borda na Cloudflare.
