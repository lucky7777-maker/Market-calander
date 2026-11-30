# 증시 일정 캘린더 📈

한국·미국 증시 주요 일정을 **한국시간(KST)** 기준 월간 달력 한 장으로 보는 정적 웹사이트입니다.
GitHub Pages로 서빙되며, 서버·빌드 과정이 없습니다.

- 배포 주소: `https://lucky7777-maker.github.io/Market-calander/`
- 데이터 파일: `data/events.json` **(이 파일만 고쳐서 푸시하면 사이트가 자동 갱신됩니다)**

## 화면 구성

| 영역 | 내용 |
| --- | --- |
| 요약 카드 | 오늘·이번 주(7일) 핵심 일정 + 마지막 업데이트 시각 |
| 달력 | **기본 화면.** 한국·미국 일정을 한 달력에 표시. 날짜를 누르면 아래에 그날 일정 전체(시각·설명)가 펼쳐짐 |
| 필터 | 시장(전체/미국/한국) · 분류(핵심/실적/상장/휴장/이슈) |
| 리스트 | 날짜순 목록 + D-day (보조 화면) |
| 수시 이슈 | 날짜 미정 대형 이벤트(테슬라·스페이스X 합병 등) |

### 색상 규칙

- **핵심 일정 강조(3단계)**: ① 최상위 핵심(FOMC·CPI·고용보고서·네 마녀의 날·대형 빅테크 실적 등 `importance: 3`) = 진한 분홍 배경 + 상단 빨간 띠 + 빨간 숫자, ② 그 밖의 핵심 일정 = 아주 연한 분홍, ③ 일정 없는 날 = 흰색
- **점 색 = 시장**: 🔵 미국 / 🔴 한국 / 🟣 글로벌(한·미 모두에 해당)
- **점 크기 = 중요도**: 큰 점(핵심) > 보통 > 작고 흐린 점(참고)
- **휴장·조기마감**: 회색 빗금 + `휴장` 배지
- 오늘 = 검은 테두리, 선택한 날 = 파란 테두리

## 접근 제한 (공유용 잠금)

- **검색엔진 차단**: `index.html`의 `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex">` + `robots.txt`(`Disallow: /`), `<meta name="referrer" content="no-referrer">` — 검색 결과에 노출되지 않습니다.
- **입장 비밀번호**: 첫 화면 잠금 모달에서 4자리 입력. 한 번 맞히면 브라우저 `localStorage`에 기억되어 다시 묻지 않습니다(오른쪽 위 🔒 버튼으로 다시 잠금).
- 비밀번호는 저장소에 적지 않습니다. `assets/app.js`의 `PASS_SHA256`에 설정된 **SHA-256 해시로만 비교**하므로 코드·README 어디에도 평문이 남지 않고, 비밀번호 값은 따로 관리합니다. 바꾸는 법은 아래 항목을 따르세요.

### 비밀번호 바꾸는 법

```bash
# 1) 새 4자리(또는 원하는 길이)의 SHA-256 해시 계산
printf '%s' '1234' | sha256sum
# 예: 03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4

# 2) assets/app.js 의 PASS_SHA256 값을 위 해시로 교체 후 커밋·푸시
# 3) 이미 잠금 해제한 기기는 🔒 버튼으로 잠그면 새 비밀번호가 적용됩니다.
```

> 이 잠금은 '링크를 아무나 못 보게' 하는 간단한 가림막입니다. 정적 페이지라 링크를 아는 사람이 소스를 볼 수 있으므로,
> 생일·전화번호 같은 개인정보나 민감한 내용은 넣지 마세요.

## 데이터 갱신 방법

`data/events.json`의 `events` 배열에 항목을 더하거나 고치고, `updated_at`을 현재 시각(KST)으로 바꾼 뒤 커밋·푸시하면 끝입니다.

```bash
cd market-calendar
# data/events.json 수정 (updated_at 갱신 필수)
git add data/events.json
git commit -m "일정 업데이트: 12월 3주"
git push
```

1~2분 뒤 사이트에 반영됩니다(브라우저 캐시 때문에 안 보이면 새로고침).

### 이벤트 필드

```json
{
  "id": "us-fomc-20261210",        // 고유 ID
  "date": "2026-12-10",            // KST 기준 날짜 (YYYY-MM-DD)
  "time": "04:00",                 // KST 시각 (HH:MM). 종일·시각 미정이면 null
  "market": "US",                  // US | KR | GLOBAL
  "category": "core",              // core(핵심) | earnings(실적) | ipo(상장) | closed(휴장) | issue(이슈)
  "importance": 3,                 // 1~3 (3 = 달력에서 큰 점)
  "title": "미국 12월 FOMC 금리 결정·점도표",
  "detail": "현지 12/9 14:00 ET 결정 …",   // 현지 시각·배경을 함께 적으면 유용
  "source": "연준",
  "check": true                    // (선택) 출처 간 날짜가 엇갈릴 때만 — 화면에 '일정 확인 중' 표시
}
```

- **KST 원칙**: `date`/`time`은 항상 한국시간. 미국 일정은 현지 시각을 `detail`에 병기합니다.
  (예: 미국 12/3 15:00 CT 주주총회 → `2026-12-04` `06:00`)
- `market: "GLOBAL"`은 '미국'·'한국' 필터 양쪽에 모두 나타납니다.
- 시각이 정해지지 않은 일정은 `time: null` → 화면에 `종일`로 표시.

### 수시 이슈 필드

```json
{
  "id": "tesla-spacex",
  "title": "테슬라·스페이스X 합병 협상",
  "status": "협상 진행",     // 배지 문구
  "updated": "2026-11-30",
  "accent": "core",          // 카드 상단 색: core | earnings | ipo | closed | issue
  "points": ["…", "…"]       // 불릿 목록
}
```

## 파일 구조

```
market-calendar/
├── index.html            화면 뼈대(잠금 화면 포함)
├── assets/styles.css     디자인(모바일 우선, 다크모드 지원)
├── assets/app.js         잠금 확인 + 달력·리스트·필터 렌더링
├── data/events.json      ★ 일정 데이터 (여기만 갱신)
├── robots.txt            검색엔진 수집 차단
├── .nojekyll             GitHub Pages가 파일을 그대로 서빙하도록
└── README.md
```

## 배포 (GitHub Pages)

- 사이트 주소: `https://lucky7777-maker.github.io/Market-calander/`
- 저장소: `lucky7777-maker/Market-calander` (public)
- 현재 Pages 소스는 **`gh-pages` 브랜치**입니다. 피클의 GitHub 앱 권한으로는 Pages 설정을 바꿀 수 없어(`403 Resource not accessible by integration`) `gh-pages` 브랜치를 올려 자동 활성화된 상태입니다.

### 갱신할 때 (중요)

`main`과 `gh-pages` 두 브랜치를 함께 올려야 사이트에 반영됩니다.

```bash
cd market-calendar
git add -A && git commit -m "일정 업데이트"
git push origin main
git push -f origin main:gh-pages    # 사이트에 실제로 서빙되는 사본
```

`handoffs/📈-증시-일정-사이트-제작-배포/deploy.sh`가 위 과정 + 배포 확인(200)까지 자동으로 합니다.

> Settings → Pages → Source를 `main / (root)`로 바꾸면 `gh-pages` 동기화 없이 `main` 푸시만으로 갱신됩니다.
> (브랜치를 바꾸면 `gh-pages` 브랜치는 지워도 됩니다.)

파일을 고친 뒤에는 브라우저 캐시 때문에 최대 10분 정도 예전 화면이 보일 수 있습니다 — 새로고침하면 됩니다.

## 고지

일정은 연준·BLS·BEA·ISM·ECB·일본은행·한국거래소·각사 공시 등의 발표 일정을 정리한 것입니다.
발표 기관·기업 사정으로 날짜와 시각이 바뀔 수 있으니, 투자 판단 전 원문 공시를 확인하세요.
