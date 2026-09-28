# 현재 상태

업데이트: 2026-08-03

## 완료

- 무료 대안 조사
- 기존 closest match와 무료 native 대안 분리
- Safari Web Extension 기반 구조 결정
- 임시 설치 가능한 extension 리소스 초안
- 로컬 Markdown renderer·fixture·Node 테스트 초안
- content script 첫 줄 주입 진단 로그 추가
- Finder drop·viewer의 `File.arrayBuffer()` 원본 바이트 경로 구현
- UTF-8 strict decoder, UTF-8/UTF-16 BOM 처리, 잘못된 UTF-8 오류 fallback 구현
- raw HTML 및 `javascript:`·`data:text/html`·`vbscript:` 보안 회귀 테스트 추가
- `npm test`, `npm run validate`, extension JavaScript syntax check 통과
- Safari manifest에서 지원되지 않는 `file://` content script와 `file://` web resource 선언 제거
- Safari 툴바 viewer 경로는 정상 동작 확인

## Safari 수동 검증 기록

- 테스트 환경: macOS 26.5.2, Safari.app 및 `safaridriver` 존재 확인
- 사용자 확인: Safari 확장 프로그램 내부의 `Markdown viewer`에서 파일을 드롭하면 정상 표시
- 사용자 확인: Finder에서 Safari 새 창으로 직접 열면 깨진 텍스트가 표시됨
- Safari manifest 오류로 원인 확정: Safari Web Extension은 `file:///*`를 `content_scripts.matches`와 `web_accessible_resources.matches`에서 허용하지 않음
- 따라서 직접 `file://` 새 창 주입은 이 Web Extension 구조로 해결할 수 없으며, viewer가 현재 안정적인 경로임

## 아직 확인하지 않음

- 상대 경로 이미지·링크의 실제 동작
- Xcode wrapper 빌드와 서명
- Finder 직접 열기 UX를 위한 macOS 앱 wrapper

## 다음 확인 명령

```bash
npm test
npm run validate
```

Safari에서 `extension/`을 임시 확장으로 추가하고 툴바의 `Markdown viewer`에 fixture를 드롭한다. Finder 직접 열기 UX가 필요하면 이후 Xcode macOS 앱 wrapper를 별도 구현한다.

