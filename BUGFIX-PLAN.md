# Safari Markdown Reader — 깨진 표시 수정 계획

작성일: 2026-08-03
대상: 다른 AI 에이전트가 구현할 버그 수정 작업

## 1. 문제 요약

현재 Safari에서 테스트 파일을 열면 다음 두 증상이 함께 나타난다.

1. `# 제목`, `**굵게**`, 링크 문법, 코드 펜스, 표 구분자가 그대로 보인다.
2. 한국어가 `�`, `ì…`, `뚯뒪`처럼 깨져 보인다.

기대 결과는 Markdown 문법이 제거된 렌더링 문서이며, UTF-8 한국어가 원문 그대로 표시되는 것이다.

## 0. Safari 검증으로 확인된 구조 제약

Safari Web Extension은 `file://` URL을 `content_scripts.matches`와
`web_accessible_resources.matches`에 사용할 수 없다. 따라서 Finder에서
Markdown을 Safari 새 창으로 직접 연 뒤 content script가 가로채는 경로는
일반 Web Extension으로 구현할 수 없다. 현재 안정적인 경로는 확장 프로그램
툴바의 `viewer.html`을 열고 Finder 파일을 `File.arrayBuffer()`로 읽는 방식이다.
Finder 직접 열기 UX가 필요하면 별도의 macOS 앱 wrapper가 필요하다.

## 2. 현재 코드에서 확인한 사실

- `extension/fixtures/sample.md`는 파일 바이트 기준 UTF-8이다.
- Node에서 UTF-8로 읽으면 `Safari Markdown Reader 테스트`와 전체 한국어가 정상이다.
- 같은 UTF-8 바이트를 EUC-KR/서유럽 계열로 잘못 읽으면 현재 증상과 같은 깨짐이 재현된다.
- 현재 `extension/content.js`는 9~10행에서 Safari가 이미 디코딩한 `pre.textContent` 또는 `body.innerText`만 읽는다.
- 따라서 Safari가 원문을 잘못 디코딩하면 content script가 나중에 `TextDecoder`를 호출해도 원래 바이트를 복구할 수 없다.
- Markdown 기호가 그대로 보이는 것은 렌더러의 문법 문제가 아니라, 우선 content script 자체가 실행되지 않았거나 `file://` 페이지에 주입되지 않았다는 뜻이다.
- 현재 `extension/manifest.json`은 8~12행에서 확장자별 `file://` match pattern만 선언한다. Safari에서 이 경로 패턴 또는 로컬 파일 권한이 실제로 허용되는지는 아직 검증되지 않았다.

## 3. 우선순위가 높은 원인 가설

### P0 — 확장 프로그램이 로컬 파일에 실행되지 않음

가능한 원인:

- Safari 설정에서 확장 프로그램이 꺼져 있음
- 임시 확장 프로그램이 제거되었거나 이전 빌드가 설치되어 있음
- Safari의 로컬 파일 접근 권한이 허용되지 않음
- `file:///*.md` 같은 경로별 match pattern이 Safari에서 기대대로 매칭되지 않음

### P1 — Safari가 UTF-8 파일을 잘못 디코딩함

파일에는 charset 응답 헤더가 없으므로 Safari가 일반 텍스트 파일의 인코딩을 잘못 추정할 수 있다. 이 경우 현재 구현은 이미 깨진 DOM 텍스트만 읽게 된다.

### P2 — 초기화 타이밍이 너무 이른 경우

확장 script가 실행되더라도 `document.body`와 `<pre>`가 아직 없으면 빈 문자열을 읽을 수 있다. 현재 `document_idle`을 사용하고 있지만 `DOMContentLoaded` 대기와 재시도 방어는 추가해야 한다.

## 4. 반드시 지킬 수정 순서

### Step 1 — 주입 여부부터 계측

렌더러를 먼저 고치지 말고 content script 첫 줄에 임시 진단 로그를 추가한다.

```js
console.info("Safari Markdown Reader injected", {
  href: window.location.href,
  readyState: document.readyState,
  characterSet: document.characterSet,
  contentType: document.contentType
});
```

Safari Web Inspector Console에서 다음을 각각 확인한다.

1. 일반 `https://` 페이지
2. `file:///.../sample.md`
3. 파일을 Finder에서 Safari의 페이지 영역으로 드롭한 직후

`file://`에서 로그가 없으면 렌더러·인코딩 수정은 중단하고 manifest/권한부터 고친다.

### Step 2 — 로컬 파일 match pattern을 단순화

첫 번째 실험에서는 확장자별 경로 패턴을 제거하고 로컬 파일 전체를 매칭한다.

```json
{
  "content_scripts": [
    {
      "matches": ["file:///*"],
      "js": ["renderer.js", "content.js"],
      "css": ["reader.css"],
      "run_at": "document_idle"
    }
  ],
  "host_permissions": ["file:///*"]
}
```

확장자 필터는 manifest가 아니라 `content.js`에서 유지한다. 현재 5행의 `.md|markdown|mdown|mkd` 필터는 그대로 사용해 일반 로컬 파일에는 개입하지 않는다.

이렇게 해도 로그가 없으면 Safari 설정에서 확장 프로그램 활성화와 로컬 파일/웹페이지 접근 허용 상태를 확인한다. Apple 문서상 content script는 페이지 접근 권한이 있을 때 주입되므로, 권한 확인이 렌더링보다 선행되어야 한다.

### Step 3 — DOM 텍스트가 아니라 원본 바이트를 우선 사용

소스 취급 순서를 다음처럼 바꾼다.

1. Finder drop 이벤트에서 `DataTransfer.files[0]`를 직접 받는다.
2. `File.arrayBuffer()`로 원본 바이트를 읽는다.
3. UTF-8을 strict 모드로 디코딩한다.
4. 성공한 문자열을 renderer에 전달한다.
5. 직접 `file://` URL을 연 경우에는 원본 바이트 fetch 가능 여부를 별도 실험한다.
6. fetch가 Safari 보안 정책으로 막히면, 깨진 `pre.textContent`를 조용히 렌더링하지 말고 viewer fallback을 안내한다.

권장 디코더 계약:

```js
function decodeMarkdownBytes(buffer, preferredEncoding = "utf-8") {
  // 1. UTF-8 BOM
  // 2. UTF-16LE/BE BOM
  // 3. strict UTF-8 ({ fatal: true })
  // 4. 실패 시 자동으로 replacement character를 넣지 말고 사용자에게 인코딩 선택을 요청
}
```

기본 인코딩은 UTF-8로 고정한다. CP949/EUC-KR 자동 추정은 오탐이 가능하므로 MVP에서는 옵션 또는 오류 fallback으로만 제공한다.

### Step 4 — 사용자가 원하는 Finder drop 경로를 명시적으로 구현

현재 설계처럼 파일이 먼저 Safari의 `file://` 페이지가 된 뒤 DOM을 읽는 방식은 charset 문제를 피할 수 없다. 다음 두 경로를 분리한다.

#### A. 권장 경로: 확장 viewer 페이지

- `viewer.html`을 만든다.
- viewer에 Finder drop zone과 `<input type="file" accept=".md,.markdown,.mdown,.mkd">`를 둔다.
- drop 또는 파일 선택으로 `File.arrayBuffer()`를 받는다.
- UTF-8 디코더를 거쳐 같은 renderer로 렌더링한다.
- 이 경로는 Safari가 파일을 먼저 텍스트로 해석하지 않으므로 인코딩을 제어할 수 있다.

#### B. 편의 경로: 일반 Safari 페이지에서 drop 가로채기

- content script가 페이지의 `dragover`와 `drop`을 capture 단계에서 감시한다.
- Markdown 파일이면 `preventDefault()`와 `stopPropagation()`으로 Safari의 기본 파일 탐색을 막는다.
- `DataTransfer.files[0]`를 직접 읽고 현재 탭을 렌더링된 viewer 상태로 교체한다.
- 이 경로는 모든 웹페이지 접근 권한을 요구할 수 있으므로 optional permission으로 둘지 결정한다.
- Safari 내부 페이지, 새 탭, PDF 뷰어 등 content script가 금지된 화면에서는 A 경로를 사용한다.

사용자 요구가 “Safari 창에 드롭”이지 “반드시 어느 페이지 위에서도 동작”은 아니므로, A를 안정적인 기본 경로로 만들고 B는 권한을 허용한 사용자에게만 제공하는 구성이 안전하다.

### Step 5 — 직접 `file://` 열기 fallback

직접 파일 URL을 여는 경우에도 다음 조건을 적용한다.

- `<pre>`에 replacement character `�`가 포함되면 정상 원문으로 간주하지 않는다.
- `document.characterSet`, `document.contentType`, URL을 진단 패널에 남긴다.
- 원본 바이트를 읽을 수 있으면 UTF-8 디코더로 다시 렌더링한다.
- 원본 바이트를 읽을 수 없으면 viewer 페이지로 파일을 다시 drop하도록 안내한다.
- 깨진 텍스트를 조용히 저장하거나 덮어쓰지 않는다.

## 5. 렌더러와 보안 회귀 방지

소스 확보 경로를 고친 뒤에야 renderer를 검증한다.

- raw HTML은 계속 escape한다.
- `javascript:`, `data:text/html`, `vbscript:` URL은 거부한다.
- 이미지 `data:`는 `data:image/*`만 허용한다.
- `<script>alert(...)</script>`는 실행되지 않고 텍스트로 보여야 한다.
- `innerHTML`에 들어가는 값은 renderer가 생성한 allowlist HTML뿐이어야 한다.

## 6. 테스트 추가 계획

### 단위 테스트

- UTF-8 no BOM 한국어 fixture
- UTF-8 BOM fixture
- UTF-16LE/BE BOM fixture
- 잘못된 UTF-8 바이트 fixture
- replacement character를 자동으로 만들지 않는지 확인
- `Safari Markdown Reader 테스트`가 결과에 그대로 남는지 확인
- raw HTML 및 위험한 URL이 실행되지 않는지 확인

### Safari 수동 테스트 매트릭스

| 테스트 | 기대 결과 |
| --- | --- |
| viewer 페이지에 UTF-8 `.md` drop | 한국어·Markdown 모두 정상 |
| 일반 웹페이지에 `.md` drop | optional 권한 허용 시 현재 탭 렌더링 |
| 빈 탭에 `.md` drop | viewer fallback 또는 명확한 안내 |
| 직접 `file://` URL 열기 | 주입 로그 확인 후 정상 또는 fallback |
| 파일명에 한글·공백 | 정상 로딩 |
| 1 MB Markdown | 브라우저 멈춤 없음 |
| `.txt`/`.html` | 확장 프로그램이 변경하지 않음 |
| `<script>` 포함 문서 | 코드 실행 없음 |

완료 조건은 단순히 “페이지가 보인다”가 아니라 다음 세 가지를 모두 만족하는 것이다.

1. `#`, `**`, 코드 펜스, 표 구분자가 원문 문법으로 남지 않는다.
2. `테스트`, `문서`, `로컬 처리` 같은 한글에 replacement character가 없다.
3. Safari Web Inspector Console에 주입·소스 경로·인코딩 결과가 확인된다.

## 7. 다른 에이전트에게 전달할 작업 지시문

> `BUGFIX-PLAN.md`를 기준으로 먼저 content script 주입 여부를 로그로 재현하세요. `file://` 로그가 없으면 manifest를 `file:///*`로 단순화하고 Safari 권한을 확인하세요. 로그가 있더라도 `pre.textContent`를 신뢰하지 말고 Finder drop의 `File.arrayBuffer()` + strict UTF-8 decoder 경로를 구현하세요. viewer.html을 안정적인 fallback으로 만들고, UTF-8 한국어 fixture·BOM·잘못된 바이트·raw HTML 보안 회귀 테스트와 Safari 수동 검증 결과를 남기세요. 기존 renderer의 문법 확장은 소스 바이트가 정상적으로 확보된 뒤에만 진행하세요.

