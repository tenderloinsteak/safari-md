# 무료 대안 조사

조사일: 2026-08-03 (Asia/Seoul)

## 결론

Finder의 `.md` 파일을 Safari 탭에 드롭하면 곧바로 렌더링해 주는 **무료 Safari 확장 프로그램은 현재 공개된 한국 App Store·개발자 페이지·주요 확장 배포 페이지에서 확인하지 못했습니다.**

가장 가까운 제품은 [Markdown Editor for Safari](https://apps.apple.com/kr/app/markdown-editor-for-safari/id6578456621)입니다. Safari Web Extension을 포함하고, `.md` 드래그 앤 드롭·오프라인 모드·Markdown 미리보기를 제공하지만 한국 App Store 가격은 ￦4,400입니다.

## 후보 비교

| 후보 | 무료 여부 | Safari 안에서 읽기 | Finder 드롭 | 판단 |
| --- | --- | --- | --- | --- |
| [Markdown Editor for Safari](https://apps.apple.com/kr/app/markdown-editor-for-safari/id6578456621) | 유료(￦4,400) | 지원 | 지원 | 가장 가까운 기존 제품 |
| [MDC - Markdown Copier](https://sbryu.com/en/apps/mdc/terms-of-use/) | 무료 | 웹페이지를 Markdown으로 변환 | 해당 없음 | 방향이 반대인 Safari 확장 |
| [Markdown Viewer Extension](https://markdownviewerextension.com/support/) | 무료 핵심 기능 | Chrome·Edge·Brave·Opera·Vivaldi | 지원 | Safari 대상 아님 |
| [MDViewer](https://masakai.github.io/mdviewer/) | 무료·오픈소스 | 별도 macOS 앱 | 앱 아이콘으로 드롭 | Safari 탭이 필요하지 않을 때 좋은 대안 |
| [Stillic](https://stillic.app/) | 무료·오픈소스 | 별도 macOS 앱 | 드래그 앤 드롭 지원 | 읽기 전용 목적에 적합 |
| [Readdown](https://readdown.app/) | 무료 macOS 앱 | 별도 macOS 앱 | 기본 Markdown 앱·Quick Look | Safari가 꼭 필요하지 않을 때 가장 간단한 대안 |
| [Quick Markdown Viewer](https://apps.apple.com/kr/app/quick-markdown-viewer/id6761271951) | 무료 | 별도 macOS/iOS 앱 | Finder에서 선택한 파일/폴더 열기 | 폴더 단위 탐색에 적합 |

## 구현에 영향을 주는 Safari 제약

- Apple은 Safari Web Extension의 content script와 URL match pattern을 `manifest.json`에서 선언하도록 안내합니다. 이 프로젝트는 `file:///*`와 Markdown 확장자 경로를 첫 검증 대상으로 둡니다.
- Apple은 macOS Safari에서 Xcode 없이 임시 Web Extension 폴더를 추가해 테스트할 수 있다고 안내합니다. 단, 임시 확장 프로그램은 개발·검증용이며 영구 배포 수단은 아닙니다.
- App Store 배포에는 앱으로 패키징하고 서명해야 합니다. Apple Developer Program은 현재 연 99 USD입니다. 사용자가 무료로 받는 앱을 만들 수는 있지만, 공개 배포자는 이 비용을 부담해야 합니다.
- Safari에서 `file://` 페이지에 대한 content script 주입과 사용자 권한 흐름은 브라우저 버전·설정에 따라 확인이 필요합니다. 따라서 첫 구현은 전체 기능보다 이 한 가지 동작을 통과시키는 feasibility spike로 시작합니다.

## 참고 자료

- [Apple — Managing Safari web extension permissions](https://developer.apple.com/documentation/safariservices/managing-safari-web-extension-permissions)
- [Apple — Running your Safari web extension](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)
- [Apple — Creating a Safari web extension](https://developer.apple.com/documentation/safariservices/creating-a-safari-web-extension)
- [Apple — Distributing your Safari web extension](https://developer.apple.com/documentation/safariservices/distributing-your-safari-web-extension)
- [Apple Developer Program membership details](https://developer.apple.com/programs/whats-included/)

