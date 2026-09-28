# Safari Markdown Reader

Finder에서 `.md` 파일을 Safari 탭으로 드래그했을 때, Safari가 보여 주는 원문을 읽기 좋은 Markdown HTML로 바꾸는 무료 Safari Web Extension 프로토타입입니다.

현재 상태는 **원본 바이트 기반 viewer·strict decoder·회귀 테스트 구현 완료**입니다. Safari Web Extension은 `file://` 페이지에 content script를 주입할 수 없으므로 viewer가 기본 경로입니다.

## 빠른 테스트

1. Safari에서 `Safari > 설정 > 고급`으로 이동해 웹 개발자 기능을 켭니다.
2. `Safari > 설정 > 개발자 > 임시 확장 프로그램 추가…`를 선택합니다.
3. 이 프로젝트의 [`extension`](./extension) 폴더를 선택합니다.
4. 확장 프로그램 아이콘을 눌러 `Markdown viewer`를 엽니다.
5. [`extension/fixtures/sample.md`](./extension/fixtures/sample.md)를 viewer에 드롭합니다. 이 경로는 `File.arrayBuffer()`로 원본 바이트를 읽습니다.
6. 직접 `file://` 탭으로 드롭한 경우 Web Inspector Console에서 `Safari Markdown Reader injected`와 `source decoded` 로그를 확인합니다.

임시 확장 프로그램은 Safari 종료 또는 일정 시간이 지나면 제거될 수 있으므로, 이 단계는 기능 검증용입니다. Finder에서 Safari 새 창으로 직접 여는 경로는 Safari Web Extension의 `file://` 제한 때문에 지원되지 않습니다. 해당 UX가 필요하면 별도의 macOS 앱 wrapper가 필요합니다.

## 개발 명령

```bash
npm test
npm run validate
```

외부 라이브러리 없이 동작하는 초안이라 설치할 npm 의존성이 없습니다. 정식 Markdown 호환성을 높이는 단계에서 `marked` 또는 `markdown-it`을 로컬 번들하고, raw HTML은 sanitizer로 제한할 예정입니다.

## 문서

- [`RESEARCH.md`](./RESEARCH.md) — 무료 대안 조사 결과
- [`PLAN.md`](./PLAN.md) — 요구사항, 구조, 단계별 계획, 검증 기준
- [`extension/README.md`](./extension/README.md) — 임시 설치와 문제 기록 방법

