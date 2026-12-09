이 사이트 자체가 프로젝트다. GitHub 활동을 스크린샷으로 보여 주는 대신, 3D 궤도 시스템으로 렌더링한다. 각 기여일은 기울어진 껍질 안에서 작은 핵 주위를 도는 노드가 되고, 회전하고 확대하고 어떤 날의 기여 수든 읽을 수 있다. 그 뒤에는 설명할 만한 세 가지가 있다. 순수한 데이터 모델, Three.js 장면, 그리고 흩어진 스크립트에서 제대로 된 테스트 스위트로의 이전이다.

## 브라우저 없이 테스트할 수 있는 순수 모델

장면은 GitHub에 대해 아무것도 모른다. 날짜 배열(`{ date, count }`)을 받고, 모델이 그것을 궤도 위치로 바꾼다. 강도에 따라 반지름, 날짜에 따라 위상, 껍질에 따라 기울기. 이 모델은 DOM이 없는 순수 TypeScript이므로 Node에서 밀리초 단위로 테스트된다:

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

모델을 장면에서 분리하면 두 번 이득을 본다. 로직 테스트는 WebGL 없이 돌아가고, 장면은 카메라, 조명, 애니메이션만 신경 쓰면 된다.

## 흩어진 스크립트에서 Vitest로

이전에는 손으로 실행해야 하고 아무도 우연히 실행하지 않는 여섯 개의 검증 스크립트(`verify-blog.mts`, `verify-terrain.mts`, …)가 있었다. 같은 단언을 유지한 채 Vitest로 옮겼다. 10개 로케일 간 번역 일치, GitHub 스냅샷 일관성(365일 연속, 소유 저장소의 스타 합계), 글 메타데이터, CV 라우트. 이제 한 명령이 모든 것을 담당한다:

```bash
npm test        # 7 suites, ~930 lines of tests
npm run typecheck
npm run build
```

i18n 테스트가 가장 값을 한다. 10개의 사전이 모두 정확히 같은 키를 가져야 하고 `{count}` 플레이스홀더가 번역 과정에서 사라지지 않아야 한다. 스페인어 키를 새로 추가하면, 병합 전에 독일어, 일본어, 아랍어에도 추가하도록 테스트가 강제한다.

## 내 서버 없이 최신 데이터

GitHub 스냅샷은 브라우저에서 긁어오지 않는다. 매일 도는 cron(06:00 UTC)이 Void를 통해 Cloudflare Worker에서 실행되어 REST API를 조회하고, 결과를 7일 TTL로 KV에 저장한다. 프런트엔드는 이를 `/api/github`에서 읽고, KV가 응답하지 않으면 번들된 JSON으로 폴백한다. GitHub API는 일별 기여 이력을 재구성할 수 없으므로, 각 동기화는 이전 이력을 그대로 이어받고 저장소, 스타, 최근 커밋만 교체한다:

```ts
// routes/api/github.ts — KV first, bundle as fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

결과는 어제의 활동까지 보여 주는 빠른 정적 페이지이며, 토큰이 Worker 시크릿으로 저장되어 있으므로 클라이언트에는 키가 없다. 그리고 이 모든 것이 [저장소](https://github.com/nglmercer/memelser-portafolio)에 있으므로, 포트폴리오 자체가 증거로 기능한다. Three.js/WebGL, TypeScript를 쓰는 Vue 3, Vize와 Biome 툴링, Vitest 테스트, Cloudflare에서의 엣지 배포다.
