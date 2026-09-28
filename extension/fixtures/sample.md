# Safari Markdown Reader 테스트

Finder에서 이 파일을 Safari 탭으로 드롭하면 렌더링된 문서가 보여야 합니다.

## 지원 초안

- 제목과 문단
- **굵게**, *기울임*, `inline code`
- [안전한 외부 링크](https://developer.apple.com/)
- [로컬 문서 링크](./another-note.md)

> 이 인용문은 로컬 렌더러의 기본 동작을 확인합니다.

### 체크리스트

- [x] Finder에서 파일 선택
- [ ] Safari 탭으로 드래그

### 코드

```swift
let message = "Hello, Safari"
print(message)
```

### 표

| 항목 | 상태 |
| --- | :---: |
| 로컬 처리 | 완료 |
| Safari `file://` 주입 | 검증 전 |

<script>alert("이 코드는 실행되면 안 됩니다.")</script>

