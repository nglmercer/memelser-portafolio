TikTools는 TikTok LIVE를 위한 데스크톱 앱이자 헤드리스 호스트다. 라이브 룸에 연결하고, 채팅과 참여도를 보여 주고, 시청자에게 포인트를 지급하고, 로컬 자동화를 실행한다. 모든 것이 기대고 있는 아키텍처 결정은 다른 모든 조각이 소비하는 **하나의 코어**를 두는 것이다.

## 상태의 단일 소유자

데스크톱은 단일 `AppCore`를 만든다. Winit이 이벤트 루프를, Wry가 웹뷰를 소유하고, 전용 통합이 시스템 트레이를 처리한다. Vue UI에는 데이터베이스나 네이티브 통합 객체가 절대 전달되지 않는다. UI는 JSON-RPC 제어 API를 통해 코어와 대화하며, CLI와 에이전트가 쓰는 것과 같은 API다.

## 동작 추가하기

하나의 동작을 끝에서 끝까지 추적하는 것은 짧은 여정이다:

1. 메서드가 스키마, 정책, 디스커버리 메타데이터와 함께 `crates/tiktools-control-api/src/modules/`에 등록된다.
2. 핸들러가 `crates/tiktools-core/src/control/`과 데이터를 소유한 서비스에 도달한다. 도메인 검증과 영속적 변경은 거기에 있고 전송 어댑터에는 없다.
3. 타입이 있는 래퍼가 `tiktools-client`에 추가되고, 패리티 테스트가 SDK의 커버리지와 등록된 표면을 비교한다.
4. 프런트엔드가 `control-client.ts`에서 그것을 사용한다.

```bash
bun scripts/task.ts rust test -p tiktools-client --test parity --locked
```

이 패리티 테스트가 있는 덕분에 타입 래퍼가 없는 등록 메서드가 그냥 지나쳐지지 않는다.

## 진짜로 헤드리스

`host --ipc`, `host --stdio`, `--standalone`은 자체 소유자를 가진 헤드리스 호스트를 만든다. 일반 CLI 명령은 이미 실행 중인 소유자에 붙는다. 이렇게 해서 모든 클라이언트가 같은 동작과 같은 이벤트 경로를 관측한다.

## 재컴파일 없이 확장

JavaScript 자동화는 [napi-vm](?view=blog&post=napi-vm)을 사용한 샌드박스에서 실행되고, 플러그인은 런타임에 발견된다(네이티브, 프로세스, 선택적으로 WASM). 영속화에는 SQLite를 쓰고, 저장소는 `cargo clippy -D warnings`, Vitest, Playwright 엔드투엔드 테스트를 강제한다.
