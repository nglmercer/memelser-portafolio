Ferrite는 Vite 경험(HMR이 있는 개발 서버, TypeScript 컴파일, npm 해석, SSR, 프로덕션 번들링)을 Node.js가 필요 없는 단일 Rust 바이너리로 목표한다. 워크스페이스에는 역할이 나뉜 25개의 크레이트가 있다. 리졸버, 모듈 그래프, Oxc 기반 트랜스폼, 서버, HMR, CSS, 애셋, npm, 번들러, SSR, 캐시, 그리고 자체 Chromium 기반 E2E 러너다.

## 시작하기

```bash
cargo build --release -p ferrite-cli
ferrite create my-app
cd my-app
ferrite dev
```

의존성은 `node_modules` 대신 `.ferrite/npm/`에 설치된다:

```bash
ferrite add react react-dom three
ferrite build      # → dist/ + manifest.json
ferrite preview
```

## "Node 없이", 단 조건부로

프로젝트는 이 용어를 신중하게 정의한다. *operational Rust-only*는 일반적인 사용에 Node, npm, bun, pnpm 실행 파일이 필요 없다는 뜻이다. 모든 것이 Rust로 구현되었다거나 모든 프레임워크 프로필이 요구 사항을 충족한다는 뜻은 아니다. 프로필별 현재 상태:

| 프로필 | 컴파일 | 외부 Node? |
| --- | --- | --- |
| 바닐라 앱 | Rust | 없음 |
| React(실험적) | 네이티브 트랜스폼 | 없음 |
| Vue 3.5.22 | rquickjs에 내장된 공식 컴파일러 | 기본적으로 불필요(실험적) |
| Svelte 5.39.6 | rquickjs에 내장된 공식 컴파일러 | 기본적으로 불필요(실험적) |

Vue와 Svelte의 경우 공식 JavaScript 컴파일러가 바이너리에 압축되어 들어가고 내장 엔진이 실행한다. 프로젝트 쪽 컴파일러가 쓰이지 않았음을 증명하기 위해, 수용 테스트는 빌드 전에 설치된 컴파일러 파일을 삭제한다. JavaScript 런타임에는 [napi-vm](?view=blog&post=napi-vm)을 기반으로 한 선택적 백엔드도 있다.

## 실제로 테스트하기

`ferrite e2e`는 서버를 띄우고 자체 CDP 클라이언트를 통해 Chromium에서 테스트를 실행하며, `ferrite compat`는 라이브 자체 점검을 실행한다. 프로젝트의 모든 주장("…로 커버됨")은 증거 문서를 가리키고, 수용 러너는 테스트가 0건인 실행에서 나오는 거짓 성공을 거부한다.
