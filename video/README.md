# 면접노트 트레일러

대입 면접을 지도하는 교사를 위한 60초 소개 영상입니다. 1920×1080, 30fps, H.264 MP4로 렌더합니다.

영상은 교사와 핵심 이점 소개, 학생 일괄 등록, 일정과 연습 예약, 질문지, 회차별 연습 기록, 브라우저 저장, 체험 안내 순서로 구성합니다. 화면은 공개 앱의 가상 자료 체험과 저장소에 보관된 가상 자료 스크린샷으로 구성하며, 음악은 score.mjs가 로컬에서 생성합니다.

## 렌더링

video 폴더에서 Node.js로 실행합니다.

    npm ci
    npm run render

결과는 output/interview-note-trailer-v2.mp4에 저장됩니다. 대표 장면을 먼저 확인하려면 npm run render -- --preview를 실행하세요. 기본 렌더링 브라우저를 사용할 수 없는 환경에서는 REMOTION_BROWSER_EXECUTABLE에 Chromium 기반 브라우저 실행 파일의 전체 경로를 지정할 수 있습니다.

## 수정본 소재와 음성

질문지 두 장은 사용자가 이름과 활동 모두 가상 자료라고 확인한 첨부 이미지입니다. 면접 연습과 기록 목록은 최신 공개 앱의 가상 자료 체험에서 다시 촬영했습니다.

한국어 내레이션은 Windows Microsoft Heami 음성으로 로컬 생성했습니다. narration.json에 문장·시작·종료·재생 속도가 있고 화면 자막도 같은 파일을 사용합니다. 저장된 WAV를 그대로 사용해 렌더링할 수 있습니다. Windows 음성을 다시 생성하려면 generate-voice.ps1을 실행합니다. 음성 길이를 바꿀 때 narration.json의 duration과 rate도 새 길이에 맞춰 조정해야 합니다.

기존 MP4와 구분되는 v2 파일이며 영상 검토 후 사용자가 커밋할 예정입니다.


## 만든 과정 영상

실제 작업 순서에 따라 모의면접 기록, 대시보드, 학생부 인식·재사용, 달력 예약, 엑셀 일괄 등록을 비교합니다. 전후 이미지는 기존 screenshots/의 가상 체험 자료를 사용합니다. 각 비교에는 prompts.md의 사용자 요청 원문 발췌와 CHECKLIST.md 및 작업 기록을 바탕으로 정리한 변경 이유가 나옵니다.

video 폴더에서 npm ci 실행 후 node render-process.mjs를 실행하면 output/interview-note-process.mp4가 생성됩니다. 결과는 약 2분 20초, 1920×1080, 24fps, H.264이며 코드로 만든 배경음악을 사용합니다. node render-process.mjs --preview로 비교 화면을 먼저 확인할 수 있습니다.


### 제작 과정 영상의 한국어 내레이션

Windows 한국어 Microsoft Heami 음성을 로컬에서 사용합니다. 저장소에 포함된 음성으로 바로 렌더링할 수 있습니다. 음성을 다시 생성하려면 PowerShell 7과 Windows 한국어 음성 설치가 필요합니다. 대본은 process-narration.mjs에 있으며, 음성의 실제 재생 시간으로 화면 자막과 별도 SRT의 구간을 맞춥니다.

    node render-process.mjs --narrated

대본을 수정했다면 node generate-process-voice.mjs로 음성과 SRT를 먼저 다시 생성합니다.

수정본은 output/interview-note-process-narrated.mp4와 같은 이름의 SRT입니다. 필요한 경우 --narrated --preview로 대표 장면을 확인할 수 있습니다.
