# 증시 일정 캘린더 📈

한국·미국 증시 주요 일정을 **한국시간(KST)** 기준 월간 달력 한 장으로 보는 정적 웹사이트입니다.
GitHub Pages로 서빙되며, 서버·빌드 과정이 없습니다.

- 배포 주소: `https://lucky7777-maker.github.io/market-calendar/`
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

- **핵심 일정**: 날짜 칸 배경이 연분홍으로 칠해지고 날짜 숫자가 빨간색 + 상단 빨간 띠 → FOMC·CPI·고용보고서·네 마녀의 날·빅테크 실적이 한눈에 보임
- **점 색 = 시장**: 🔵 미국 / 🔴 한국 / 🟣 글로벌(한·미 모두에 해당)
- **점 크기 = 중요도**: 큰 점(핵심) > 보통 > 작고 흐린 점(참고)
- **휴장·조기마감**: 회색 빗금 + `휴장` 배지
- 오늘 = 검은 테두리, 선택한 날 = 파란 테두리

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
├── index.html            화면 뼈대
├── assets/styles.css     디자인(모바일 우선, 다크모드 지원)
├── assets/app.js         달력·리스트·필터 렌더링
├── data/events.json      ★ 일정 데이터 (여기만 갱신)
├── .nojekyll             GitHub Pages가 파일을 그대로 서빙하도록
└── README.md
```

## 배포 (GitHub Pages)

```bash
# 저장소가 이미 있고 Pages가 켜져 있다면 push만 하면 됩니다.
gh api -X POST repos/lucky7777-maker/market-calendar/pages \
  -f 'source[branch]=main' -f 'source[path]=/'   # 최초 1회
gh api repos/lucky7777-maker/market-calendar/pages --jq .html_url
```

## 고지

일정은 연준·BLS·BEA·ISM·ECB·일본은행·한국거래소·각사 공시 등의 발표 일정을 정리한 것입니다.
발표 기관·기업 사정으로 날짜와 시각이 바뀔 수 있으니, 투자 판단 전 원문 공시를 확인하세요.
