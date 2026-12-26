[napi-rs](https://github.com/napi-rs/napi-rs)로 열다섯 개가 넘는 Rust-to-Node.js 바인딩을 공개했거나 시작했다. `webview-napi`, `tray-icon-node`, `rdev-node`, `miniaudio-node`, `cpal-napi`, `nokhwa-node`, `rfd-napi`, `rqbit-napi`, `napi_webrtc`, `sqlite-napi`, `stdio_napi`, `three-d-napi`, `napi-router`, 그리고 `napi-vm` 자체 등이다. 여러 개가 npm에 있다. 스캐폴딩을 반복하지 않으려고 템플릿인 `napi-template`도 유지한다.

## 패턴: 얇고 타입이 있는 계층

쓸모 있는 바인딩은 라이브러리 전체를 다시 내보내지 않는다. 작은 표면을 고르고 잘 타입을 붙인다. `webview-napi`가 그 예로, Tauri의 두 컴포넌트 Tao(윈도우)와 Wry(웹뷰)를 세 계층으로 감싼다:

| 계층 | 라이브러리 | 접근 방법 |
| --- | --- | --- |
| 이벤트 루프 | tao | `Application`, `EventLoop` |
| 윈도우 | tao | `BrowserWindow`, `WindowBuilder` |
| 웹뷰 | wry | `Webview`, `WebViewBuilder` |

같은 코어 위에 두 가지 API 수준을 제공한다. `Application`이 윈도우를 만들고 이벤트 루프를 소유하는 고수준 API와, 완전한 제어가 필요한 사람을 위한 빌더가 있는 저수준 API다. Node.js, Bun, Deno에서 동작한다.

```ts
import { Application } from 'webview-napi';

const app = new Application();
const win = app.createBrowserWindow({ title: 'App' });
win.createWebview({ html: '<h1>Hi</h1>' });
app.run();
```

## 무엇을 누가 소유하는가

어려운 부분은 타입 변환이 아니라 거의 항상 소유권이다. napi-vm에서 게스트 값은 소유자 컨텍스트에 있고, 워커 스레드는 호스트 데이터나 완료 레코드를 그 소유자에게 돌려보내지만 임의의 게스트 값에는 손대지 않는다. 네이티브 버퍼 내보내기는 소유권이 있는 복사본이다. webview-napi에서 시스템 이벤트 루프는 단일 계층에 속한다. 문서에 적어 둔 단순한 규칙이 나중에 디버깅하기 거의 불가능한 종류의 경쟁을 막는다.

## 생태계 밀어붙이기

napi-rs에도 기여했다. 네이티브 바인딩을 빌드할 때 모듈 형식을 명시하는 변경([#3463](https://github.com/napi-rs/napi-rs/pull/3463))으로, 원래 프로젝트에 병합되었다.
