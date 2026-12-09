export const fps = 24;
export const introSeconds = 10;
export const chapterSeconds = 24;
export const outroSeconds = 10;

export const chapters = [
  {
    date: '2026.12.07', title: '모의면접 기록을 학생별로',
    before: '2026-12-07/01-calendar-and-practice/before/desktop-practice.png',
    after: '2026-12-07/01-calendar-and-practice/after/desktop-practice.png',
    beforeLabel: '여러 학생의 연습 기록을 한 화면에 표시',
    afterLabel: '학생 카드에서 해당 학생의 기록 열기',
    prompt: '모의 면접은 학생이 카드 형태로 나오고 여기에 지원학 대학과 학과 정보도 같이 기록되도록 해줘.',
    reason: '긴 목록을 훑지 않고 학생을 골라 그 학생의 연습 이력을 확인할 수 있도록 바꿨습니다.',
    focus: '사용자 확인 “맞아. 한 회차 전체를 한 페이지에”',
    offset: [0, 0],
  },
  {
    date: '2026.12.08', title: '첫 화면에 필요한 정보부터',
    before: '2026-12-08/02-clean-dashboard/before/dashboard.png',
    after: '2026-12-08/02-clean-dashboard/after/dashboard.png',
    beforeLabel: '큰 홍보 문구와 여러 강조색',
    afterLabel: '일정과 연습 기록 중심의 대시보드',
    prompt: '디자인은 지저분한 설명보다는 깔끔하고 직관적으로 나오는게 더 좋아.',
    reason: '첫 화면을 열면 예정된 면접과 다음 연습부터 확인할 수 있도록 배치했습니다.',
    focus: '강조색은 회색·남색·파란색으로 통일',
    offset: [0, 0],
  },
  {
    date: '2026.12.08', title: '인식한 학생부를 다음 질문지에도',
    before: '2026-12-08/04-student-record-reuse/before/student-record.png',
    after: '2026-12-08/04-student-record-reuse/after/student-record.png',
    beforeLabel: '업로드마다 인식하고 사용할 활동 선택',
    afterLabel: '인식 내용을 학생별로 저장하고 재사용',
    prompt: '다시 학생부를 입력하는 과정 없이 기존에 입력해 두었던 학생부를 가지고 새로운 질문이 만들어졌으면 좋겠어.',
    reason: '같은 학생의 질문지를 다시 만들 때 PDF를 올리고 활동을 고르는 일을 줄였습니다.',
    focus: '정리한 인식 텍스트를 해당 브라우저에 저장',
    offset: [465, 340],
  },
  {
    date: '2026.12.09', title: '달력에서 바로 모의면접 예약',
    before: '2026-12-09/03-calendar-booking/before/calendar.png',
    after: '2026-12-09/03-calendar-booking/after/calendar.png',
    beforeLabel: '별도 예약 버튼과 날짜 입력',
    afterLabel: '달력에서 선택한 날짜에 바로 입력',
    prompt: '연습 일정 예약 버튼은 불편해, 달력에서 해당 날짜를 클릭하면 모의면접 일정을 입력할 수 있도록 개선해줘.',
    reason: '선택한 날짜를 다시 입력하는 대신 같은 달력 화면에서 학생과 시간을 정할 수 있습니다.',
    focus: '날짜 선택 → 학생·대학·시간 입력 → 저장',
    offset: [440, 680],
  },
  {
    date: '2026.12.06–12.09', title: '개별 등록에서 엑셀 일괄 등록으로',
    before: '2026-12-06/01-classroom-workflow/before/desktop-schedule.png',
    after: '2026-12-09/10-excel-import/after/import.png',
    beforeLabel: '일괄 등록 없이 한 명씩 학생 등록',
    afterLabel: '엑셀로 여러 학생의 지원 정보 일괄 등록',
    prompt: '내가 잘못한게 있어 학생 업로드 양식을 HTML이 아니라 xlxs 파일로 업로드 하려고 했는데 잘못썼네.',
    reason: '한 명씩 입력하던 반복 작업을 줄이고, 엑셀로 여러 학생과 지원 정보를 한 번에 등록할 수 있게 했습니다.',
    focus: '최종본에서 엑셀 업로드 후 저장 전 미리보기',
    history: '개별 등록 → CSV 일괄 등록 → HTML 양식(요청 착오) → 엑셀(.xlsx)로 정정',
    offset: [0, 0],
  },
];

export const durationSeconds = introSeconds + chapters.length * chapterSeconds + outroSeconds;
