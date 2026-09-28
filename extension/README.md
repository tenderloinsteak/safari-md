# 임시 Safari 설치

이 폴더는 Safari의 임시 Web Extension으로 직접 선택할 수 있는 Resources 폴더입니다.

## 설치

1. Safari에서 `Safari > 설정 > 고급 > 웹 개발자 기능 보기`를 켭니다.
2. `Safari > 설정 > 개발자 > 임시 확장 프로그램 추가…`를 선택합니다.
3. 이 폴더를 선택합니다.
4. 확장 프로그램이 활성화되었는지 확인합니다.
5. Safari 툴바의 확장 프로그램 아이콘을 눌러 `Markdown viewer`를 엽니다.
6. `fixtures/sample.md`를 viewer에 드롭합니다.

viewer는 Safari가 파일을 먼저 텍스트로 해석하지 않고 `File.arrayBuffer()`에서 원본 바이트를 읽습니다. UTF-8 BOM, UTF-16LE/BE BOM은 지원하며, 잘못된 UTF-8은 replacement character를 넣지 않고 오류로 중단합니다.

Safari Web Extension은 `file://` 페이지에 `content_scripts`를 주입할 수 없습니다. 따라서 Finder에서 파일을 Safari 새 창으로 직접 여는 경로는 이 확장 프로그램으로 가로챌 수 없고, 반드시 viewer에 파일을 드롭해야 합니다. 직접 파일 열기 UX가 필요하면 별도의 macOS 앱 wrapper가 필요합니다.

## 기대 결과

- `#` 제목이 큰 제목으로 보입니다.
- 코드 블록과 표가 스타일링됩니다.
- 마지막 `<script>`는 실행되지 않고 텍스트로 보입니다.

## 실패 시 기록할 것

- Safari 버전과 macOS 버전
- Safari 설정에서 확장 프로그램 활성화 여부
- `npm run validate` 결과

현재 기본 검증 경로는 Safari 툴바의 `Markdown viewer`를 열고 Finder 파일을 드롭하는 것입니다.

