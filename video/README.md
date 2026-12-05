# 코드로 제작하는 영상

Node.js + Playwright + FFmpeg로 **1080p, 30fps, H.264 MP4**를 로컬에서 렌더링합니다. 유료 영상·음성 API, 유료 음악, 외부 학생 자료를 사용하지 않습니다. 자막 중심이며 오디오 트랙은 없습니다.

## 준비

```sh
npm ci
npx playwright install chromium
```

가상 체험 모드의 실제 화면을 캡처하고 `docs/evidence/`에 저장합니다. API 키 입력 화면이나 실제 학생 기록은 촬영하지 않습니다. `evidence.json`에는 저장소 루트 기준 상대 경로를 사용합니다. 원본 화면은 덮어쓰지 않고 단계별 파일로 보관합니다.

트레일러의 기본 화면 파일은 `dashboard.png`, `schedule.png`, `generator.png`, `practice.png`입니다. 각 화면을 실제로 검증한 뒤 `trailer.verifiedForTrailer`를 `true`로 바꿉니다. 캡처 파일이 있다는 이유만으로 검증 완료로 표시하지 않습니다.

## 트레일러 — 45초

```sh
node video/render.mjs trailer
```

대상 교사와 면접 준비 문제 → 일정 → 질문지 → 모의면접 → 브라우저 보관의 순서입니다. AI 화면은 가상 예시임을 영상에 표시합니다. 결과는 `video/output/trailer.mp4`입니다.

## 과정 영상 — 150초

`comparisons` 세 항목에 실제 수정 전후 이미지, 수정 이유, 실제 프롬프트, 요청 주체, 커밋을 기입하고 `status`를 `complete`로 변경합니다. 동일 이미지를 다른 개선처럼 반복 사용할 수 없습니다.

```sh
node video/render.mjs process
```

증거가 3개 미만이거나 필수 내용이 빠졌으면 렌더러는 제출용 영상 생성을 거부합니다. 초기 구현을 사후에 재현해 '수정 전'으로 만들지 않습니다. 실제 비교·프롬프트의 글자가 읽히는지는 생성 후 재생하면서 확인합니다. 결과는 `video/output/process.mp4`입니다.

영상마다 길이·해상도·프레임률과 사용한 증거 해시를 담은 JSON 보고서가 함께 생성됩니다. `video/output/`은 Git에서 제외하지만, 완성한 MP4 두 개는 과제 제출물로 별도 제출합니다. 코드는 이 폴더에 함께 올립니다.

## 제출 전 확인

```sh
node scripts/check-submission.mjs
```

자동 점검은 모든 과제 조건을 대신 판정하지 않습니다. 전후 비교의 의미, 변경 이유, 실제 프롬프트, 화면 개인정보, 모바일 사용성은 직접 확인해야 합니다. 현재 코드 준비와 영상 완성은 별개의 상태입니다.
