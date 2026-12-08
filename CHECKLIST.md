# 제출 체크리스트

현재 상태: 앱 제작 마무리·영상 제작 전 최종 평가 완료(2026-12-09). 아래 미완료 항목을 검증 결과 없이 완료로 바꾸지 않습니다.

- [x] GitHub 저장소가 Public이며 로그아웃 상태에서 접속 가능 — https://github.com/whitegur35-han/interview-note
- [x] 배포 URL이 로그아웃 상태에서 열리고 핵심 기능 정상 작동 — https://whitegur35-han.github.io/interview-note/ (AI 생성은 사용자 성공 확인, 자동 검사는 모의 API)
- [x] 2026-12-05부터 서로 다른 실제 커밋 날짜가 5일 이상 — 12월 5·6·7·8·9일, committer 시간 Asia/Seoul 확인
- [x] 강제 푸시·커밋 합치기 없이 현재까지 기록 보존 확인
- [x] 디자인 개선 3회: 실제 전후 이미지·변경 이유·실제 프롬프트 확보 — docs/improvement-1.md ~ improvement-3.md, 영상 최종 편집은 미완료
- [x] 모바일 핵심 기능과 오류 상태 검증 — 로컬 E2E·단위 테스트, docs/verification.md
- [x] 학생 자료 로컬 처리·전송 전 확인·키 미저장 검증 — 실제 OCR 및 모의 API 브라우저 검사
- [ ] 가상 자료·과금 미설정 계정으로 API 실호출 조건 검증 — 사용자는 생성 성공 확인, 계정·자료 조건은 미확인
- [ ] 과정 영상 2~3분 및 전후 비교 3회 이상 확인
- [ ] 트레일러 최종본 확인 — 기존 45초 영상은 초안. 사용자 지시에 따라 앱 제작 마지막 단계에서 확정하며 현재 추가 제작하지 않음
- [ ] 영상 2개와 `video/`의 코드·가상 소재·실행 방법 준비
- [ ] 저장소 URL·배포 URL·영상 2개·이 파일 모두 제출 준비
- [x] 실제 학생 자료·키·개인 백업·상위 작업 지침이 제출물에 없는지 확인

최종 평가와 검증 범위: [docs/final-review-2026-12-09.md](docs/final-review-2026-12-09.md). 영상 및 제출물 전체 완료와 앱 기능 검증을 구분합니다.

## 개선 기록

다음 표는 실제 검토와 수정이 끝나면 전후 증거와 함께 갱신합니다. 계획은 완료 증거가 아닙니다. 사용자 의견과 에이전트 제안을 구분해 기록합니다.

| 축 | 항목 | AI가 처음 준 것 | 내가 바꾼 것 | 바꾼 이유 |
|---|---|---|---|---|
| 디자인 | 개선 1: 정보 우선순위·상태 구분 | 기본 메뉴와 단순 목록 | 승인된 계획에 따라 에이전트가 탐색 메뉴·요약 카드·날짜 타일·모바일 폼 개선 | 다가오는 면접과 다음 행동을 쉽게 확인하도록 함. docs/improvement-1.md |
| 디자인 | 개선 2: 질문 생성·출처 확인 | 수동 참고자료 입력만 제공 | 사용자 요청으로 대학·계열·유형별 PDF 요약 선택과 질문별 파일·쪽수 표시 추가 | 참고자료가 실제 요청에 들어가는지 확인하고 근거를 추적하도록 함. docs/improvement-2.md |
| 디자인 | 개선 3: 입력 단순화·질문지 일괄 표시 | 자료 선택·출처 목록과 수정용 입력칸 중심 | 사용자 요청으로 대학·학과·개수 중심 입력, 질문지 읽기 화면·답안 숨김 인쇄·바로 연습 추가 | 10개 질문을 한 번에 사용하고 여러 연습 세트를 관리하도록 함. 모바일·개수 오류도 검증. docs/improvement-3.md |
| 기능 | 일정·모의면접·질문지 연결 | 초기 기능 구현 | 관계 검증과 연결된 기록 삭제 방지 추가 | 다른 학생 자료 연결·답변 유실 방지 |
| 기능 | PDF 근거 연결 | 폴더 보관만으로는 생성에 연결되지 않음 | 6개 PDF의 선별 요약 104개 연결, 출처 사본 저장·인쇄, 잘못된 출처 ID 거부 | 실제 참고 범위를 확인하고 대학·연도·연습문제와 기출을 구분 |
| 세부 | 브라우저 보관·암호화 백업 | 초기 저장·백업 구현 | 작업 공간 전환 실패·삭제 경쟁 보호, 잘못된 날짜·백업 거부 | 기존 기록 보호 및 복원 신뢰성 확보 |
| 기능 | 2일차 학생 일괄 등록 | 학생을 한 명씩 입력 | 사용자 요청으로 CSV 양식 다운로드·검증·미리보기·일괄 등록 | 반복 입력 부담 감소, 오류 시 기존 기록 보호 |
| 디자인·기능 | 2일차 유형별 질문지 | 선택 사항과 결과가 한 화면에 혼재 | 유형·학생 필수, 학생부 로컬 초안·인적성/제시문 AI 분리, 결과 전용 화면 | 준비 흐름 단순화, 실제 학생부 외부 전송 방지 |
| 디자인·모바일 | 2일차 중복 안내 제거 | 백업 안내 3곳 | 사이드바 안내 제거, PC·모바일 전후 화면 및 오류 검증 | 화면 집중도 개선. screenshots/2026-12-06/01-classroom-workflow/record.md |
| 구조·기능 | 3일차 학생 관리 분리 | 면접 일정 안에 학생 등록·수정·목록이 함께 표시됨 | 독립 학생 관리 탭, 검색·페이지 목록, 학생 상세·지원 대학 관리, 날짜 미정 지원 등록 | 학생 정보 관리와 일정 확인의 목적을 분리하기 위해 |
| 디자인·기능 | 3일차 통합 달력 | 면접 일정만 목록 중심으로 표시 | 면접·발표·모의면접 달력, 날짜별 상세·필터·페이지 이동 | 일정 종류를 구분하고 한 달의 준비 계획을 확인하기 위해 |
| 디자인·기능 | 3일차 학생별 모의면접 | 모든 학생의 긴 기록과 편집 화면이 함께 표시됨 | 대학·학과가 표시되는 학생 카드 → 간략한 누적 기록 목록 → 회차별 독립 페이지, 대학별 질문지 가져오기 | 학생별 변화를 누적 관리하고 원하는 회차를 빠르게 열기 위해 |
| 사용자 수정 | 3일차 회차 이동의 의미 | 에이전트가 질문별 페이지 이동까지 추가하려고 구현함 | 사용자 정정에 따라 한 회차의 모든 질문·답변·피드백은 한 페이지 유지, 이전·다음은 다른 회차 기록으로 이동 | “맞아. 한 회차 전체를 한 페이지에”라는 실제 확인 답변 반영 |
| 사용성·모바일 | 3일차 긴 목록 정리 | 학생·저장 질문지·업로드 미리보기 등이 길게 나열됨 | 목록·활동 후보·미리보기 페이지 분리, 질문지 목록 전용 화면, 작업 공간 메뉴 분리, 저장 전 이동 확인 | 불필요한 스크롤과 입력 유실 방지. screenshots/2026-12-07/01-calendar-and-practice/record.md |
| 기능 | 4일차 학생 등록 | CSV에서 학번·이름 중심으로 등록 | HTML 양식 및 개별 등록에서 학번·이름·대학·학과·발표일·면접일 저장 | 지원 정보와 일정을 한 번에 관리 · [전](screenshots/2026-12-08/01-registration-questions-theme/before/registration.png) / [후](screenshots/2026-12-08/01-registration-questions-theme/after/registration.png) |
| 기능 | 4일차 질문지 | 인적성·제시문 API, 학생부 로컬 초안 | 기본 인적성·학과 예시는 API 없이 제공하고 학생부 맞춤은 확인한 발췌만 API에 전송. 제시문 신규 생성 제외 | 키 없이도 연습하고 학생부 전송 범위를 직접 확인 · [전](screenshots/2026-12-08/01-registration-questions-theme/before/questions.png) / [후](screenshots/2026-12-08/01-registration-questions-theme/after/questions.png) |
| 디자인 | 4일차 색감 | 녹색 중심 화면 | 연회색 배경, 청남색·파란색 강조, 호버 및 반투명 표면 | 메뉴 상태와 주요 동작을 구분 · [전](screenshots/2026-12-08/01-registration-questions-theme/before/design.png) / [후](screenshots/2026-12-08/01-registration-questions-theme/after/design.png) |
| 디자인 | 4일차 대시보드 간결화·색상 통일 | 큰 홍보 문구와 초록색·파란색 혼용 | 대시보드·면접 일정·면접 연습 중심 배치, 회색·남색·파란색 통일, 중복 안내 축소 | 핵심 기록을 바로 확인. [전](screenshots/2026-12-08/02-clean-dashboard/before/dashboard.png) · [후](screenshots/2026-12-08/02-clean-dashboard/after/dashboard.png), PC·모바일 6개 메뉴 화면 폭 확인 |
| 디자인 | 4일차 첫 화면 앱 소개 | 대시보드 제목과 날짜 | 면접노트 제목과 일정·질문지·연습 기록 관리 설명 | 앱의 용도를 짧게 전달. [전](screenshots/2026-12-08/03-home-introduction/before/home.png) · [후](screenshots/2026-12-08/03-home-introduction/after/home.png) |
| 기능·오류 처리 | 4일차 학생부 인식과 재사용 | 줄별 활동 키워드 필터·임시 저장 | 문단·페이지 연결과 꼬리말 정리, 활동 선택 제거, 학생별 저장·교체·삭제·재생성 | 정상 본문 누락과 반복 업로드 해소. [전](screenshots/2026-12-08/04-student-record-reuse/before/student-record.png) · [후](screenshots/2026-12-08/04-student-record-reuse/after/student-record.png), 가상 PDF·OCR·모의 API 검증 |
| 기능·디자인 | 5일차 결과 입력·달력 | 지원 정보 수정 안에서 1단계만 입력, 달력은 인원 수 표시 | 학생 관리·일정의 결과 입력 버튼, 1단계·최종 결과 및 최종 발표일, 이름·대학·일정 표시와 네 종류 색상, 불합격 제외·회색 표시 | 합불 결과와 면접 대상을 빠르게 확인. [전](screenshots/2026-12-08/06-results-calendar/before/calendar.png) · [후](screenshots/2026-12-09/01-results-calendar/after/calendar.png) |
| 사용성 | 5일차 첫 사용 안내 | 첫 화면에 사용 순서 없음 | 첫 화면 하단 네 단계 안내·바로가기 | 등록부터 연습까지 흐름 이해. [전](screenshots/2026-12-09/02-onboarding-and-planning/before/guide.png) · [후](screenshots/2026-12-09/02-onboarding-and-planning/after/guide.png) |
| 기능 | 5일차 지원 대학 자동 입력 | 대학·학과 직접 입력 | 한 곳 자동 선택·복수 지원 선택·직접 입력 유지 | 학생 지원 정보 재입력 감소. [전](screenshots/2026-12-09/02-onboarding-and-planning/before/application.png) · [후](screenshots/2026-12-09/02-onboarding-and-planning/after/application.png) |
| 기능 | 5일차 연습 계획 예약 | 학생별 기록 안에 예약 기능 위치 | 예약 버튼·준비 상태 안내·달력에서 바로 예약 | 질문지 없이 일정부터 계획. [전](screenshots/2026-12-09/02-onboarding-and-planning/before/planning.png) · [후](screenshots/2026-12-09/02-onboarding-and-planning/after/planning.png) |
| 사용성 | 5일차 달력 날짜에서 예약 | 별도 연습 일정 예약 버튼으로 이동 | 날짜 클릭 시 같은 화면에서 학생·대학·시간 입력 후 선택 날짜에 저장, 별도 예약 버튼 제거 | 날짜를 다시 입력하지 않고 일정 맥락에서 예약. [전](screenshots/2026-12-09/03-calendar-booking/before/calendar.png) · [후](screenshots/2026-12-09/03-calendar-booking/after/calendar.png) |
| 사용성·오류 | 전송 확인과 생성 반응 | 읽기 전용 발췌·전체 요청·동의 체크박스와 비활성 버튼 | 같은 확인 영역에서 직접 편집·삭제 후 저장해서 전송, 오류 위치 이동·진행 안내 | 전송 내용 정리와 실행 상태를 쉽게 확인. [전](screenshots/2026-12-09/04-ai-preview/before/preview.png) · [후](screenshots/2026-12-09/04-ai-preview/after/preview.png), 모의 API 검사 |
| 사용성 | 학생부 생성 단계 통합 | 인식 내용과 별도 전송 편집·전송 버튼 반복 | 인식 내용 수정·저장 아래 동의 후 맞춤 질문 버튼 한 번으로 생성, 별도 전송 영역 제거 | 반복 확인과 버튼 이동 감소. [전](screenshots/2026-12-09/05-single-step-generation/before/preview.png) · [후](screenshots/2026-12-09/05-single-step-generation/after/preview.png) |
| 오류 처리 | API 키 붙여넣기 | 제한적인 문자 검사로 로컬 차단 | 공백·줄바꿈·보이지 않는 문자·바깥 따옴표 정리, 헤더에 안전한 문자·길이 검사와 구체적 안내 | 복사 과정의 형식 오류 감소. [전](screenshots/2026-12-09/06-api-key-input/before/settings.png) · [후](screenshots/2026-12-09/06-api-key-input/after/settings.png), 가짜 키 테스트 |

## 증거 확인

`node scripts/check-submission.mjs`로 파일·영상·실제 커밋 날짜·증거 자료를 점검합니다. 공개 접속과 외부 AI 실호출, 과제 평가 기준 충족은 별도로 확인해야 합니다. IndexedDB를 사용했다는 사실만으로 서버 DB 가산점을 확정하지 않습니다.
