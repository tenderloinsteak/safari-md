# Safari Markdown Reader 구현 계획

## 1. 목표

macOS Finder의 `.md` 파일을 Safari 창에 드롭하면 Safari가 `file://` URL로 파일을 열고, 확장 프로그램이 해당 페이지를 즉시 읽기 좋은 Markdown 문서로 렌더링한다.

핵심 사용 흐름:

```mermaid
flowchart LR
    Finder["Finder: .md 파일"] --> Safari["Safari 탭: file:// URL"]
    Safari --> Content["content.js"]
    Content --> Source["file-url.fetch 원본 바이트"]
    Finder --> Viewer["viewer.html + File.arrayBuffer()"]
    Viewer --> Source
    Source --> Renderer["로컬 Markdown renderer"]
    Renderer --> HTML["안전한 HTML + reader.css"]
    HTML --> Reader["Safari에서 읽기"]
```

## 2. 범위

### MVP에 포함

- `.md`, `.markdown`, `.mdown`, `.mkd` 로컬 파일
- Finder → Safari 탭 드래그 앤 드롭으로 자동 실행
- 제목, 문단, 목록, 체크박스, 인용문, 코드 블록, 표, 링크, 이미지의 기본 렌더링
- 라이트/다크 모드와 긴 문서용 읽기 폭
- 문서 파일을 수정하지 않음
- 네트워크 전송 없음
- 위험한 raw HTML과 `javascript:` URL을 실행하지 않음
- Markdown이 아닌 페이지에는 개입하지 않음

### 후속 단계

- `marked` 또는 `markdown-it`을 로컬 번들해 CommonMark/GFM 호환성 강화
- DOMPurify 또는 동등한 sanitizer를 통한 raw HTML 정책 정교화
- 목차(TOC), 검색, 글자 크기, 인쇄/PDF
- 상대 경로 이미지와 Markdown 링크의 robust 처리
- Safari 확장 toolbar 버튼과 재렌더링/설정 화면
- Xcode macOS 앱 wrapper, 서명, notarization, App Store 배포

### 이번 단계에서 제외

- Markdown 편집·저장
- 클라우드 업로드, 계정, 분석 수집
- Mermaid·LaTeX·코드 하이라이트 같은 대형 렌더링 기능
- iOS/iPadOS 지원

## 3. 구조 결정

### 선택: 순수 Safari Web Extension부터 시작

Safari의 `file://` 문서는 content script가 원본 URL 바이트를 fetch할 수 있을 때만 렌더링하고, 안정적인 기본 경로는 `viewer.html`에서 `File.arrayBuffer()`를 읽어 DOM을 교체한다. 별도의 서버나 네이티브 앱 없이 기능을 검증할 수 있고, 모든 처리를 기기 안에서 끝낼 수 있다.

### 중요한 검증 결과

Safari Web Extension에서는 `file:///*` match pattern을 `content_scripts`에
사용할 수 없다. 따라서 Finder에서 Safari가 연 `file://` 새 창을 content
script가 가로채는 방식은 지원 대상에서 제외하고, `viewer.html`을 기본 경로로
사용한다.

### Fallback 순서

1. toolbar 버튼의 `viewer.html`에서 Finder 파일을 읽는다.
2. Finder 직접 열기 UX가 필요하면 macOS 앱 wrapper를 추가한다. 앱이 선택한 파일을 읽고 별도 viewer URL 또는 Safari 연동 경로로 열도록 한다.
3. Safari 탭이 필수 요구가 아니라면 무료 native Markdown viewer를 대안으로 제시한다.

## 4. 단계별 작업

### Phase 0 — 조사·기술 검증

- [완료] 무료/유료 대안과 Apple 배포 정책 조사
- [완료] 현재 macOS 26.5.2, Xcode 26.6 확인
- [진행] 임시 Web Extension으로 `file://` 페이지에 content script가 들어가는지 확인
- [진행] Finder 드롭, 새 탭/기존 탭, 파일명 공백·한글 경로를 확인

### Phase 1 — MVP 렌더러

- 순수 JavaScript renderer와 DOM 교체 content script 구현
- raw HTML은 문자로 표시하고 안전한 링크만 앵커로 변환
- Markdown fixture와 Node 테스트 추가
- 렌더링 실패 시 원문을 망가뜨리지 않고 안내 메시지 표시

### Phase 2 — 읽기 UX

- 시스템 테마 연동
- 문서 제목·파일명 표시
- TOC, 검색, 글자 크기, 인쇄 스타일
- 상대 경로 링크와 이미지의 기준 URL 테스트

### Phase 3 — Safari 패키징

- Xcode Safari Extension App 프로젝트 생성 또는 Safari Web Extension Packager 사용
- 아이콘, 개인정보 설명, 최소 권한 문구 작성
- macOS 서명·notarization·TestFlight/App Store 경로 검토
- 배포하지 않고 개인용으로 쓸 경우 임시 확장 또는 로컬 서명 설치 절차 문서화

## 5. 완료 기준

- `sample.md`를 Finder에서 Safari로 드롭하면 1초 안에 렌더링된 제목·목록·코드·표가 보인다.
- 같은 동작이 파일명에 공백과 한글이 포함된 경로에서도 된다.
- `.txt`나 일반 웹페이지는 변경하지 않는다.
- Markdown 안의 `<script>`와 위험한 URL은 실행되지 않는다.
- 네트워크 요청 없이 기본 기능이 동작한다.
- 1 MB Markdown 문서에서 브라우저가 멈추지 않는다.
- `npm test`와 `npm run validate`가 통과한다.
- Safari에서 실제로 확인한 결과와 미확인 범위를 `STATUS.md`에 남긴다.

## 6. 주요 위험과 대응

| 위험 | 영향 | 대응 |
| --- | --- | --- |
| Safari가 `file://`에 content script를 넣지 않음 | 핵심 UX 불가 | Phase 0에서 먼저 확인하고 앱 wrapper로 전환 |
| Markdown 문법의 예외가 많음 | 렌더링 품질 저하 | MVP는 제한된 문법으로 시작하고 검증된 parser를 로컬 번들 |
| raw HTML/XSS | 로컬 문서가 위험한 코드 실행 | raw HTML 제거/escape, URL scheme allowlist |
| 상대 경로 리소스 권한 | 이미지·링크가 깨짐 | `file://` 기준 URL을 fixture로 검증하고 실패 시 명확히 표시 |
| App Store 배포 비용/서명 | 공개 배포 지연 | 개인용은 로컬 테스트, 공개 배포 시 Apple Developer Program 예산 반영 |

## 7. 권장 다음 행동

1. Safari에서 `extension/`을 임시 확장으로 추가한다.
2. `extension/fixtures/sample.md`를 Finder에서 탭으로 드롭한다.
3. 동작하면 renderer 문법과 읽기 UX를 확장한다.
4. 동작하지 않으면 Safari의 실제 권한/콘솔 메시지를 기준으로 fallback을 결정한다.

