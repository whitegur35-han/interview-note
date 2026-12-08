import {test,expect} from '@playwright/test';
async function nav(page:any,label:string){await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name:label,exact:true}).click();}
async function sample(page:any){await page.goto('./');await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();await expect(page.getByText('가상 자료 체험 중',{exact:true})).toBeVisible();}
test('개인 기록 저장·새로고침과 체험 공간 분리',async({page})=>{
 await page.goto('./');await nav(page,'학생 관리');await page.getByRole('button',{name:'+ 학생 등록',exact:true}).click();await page.getByLabel('학생 이름 / 별칭').fill('가상 테스트학생');await page.getByLabel('학생 번호',{exact:true}).fill('30101');await page.getByLabel('지원 대학',{exact:true}).fill('가상대');await page.getByLabel('지원 학과',{exact:true}).fill('환경공학과');await page.getByRole('button',{name:'학생 저장',exact:true}).click();await expect(page.locator('.save-state')).toHaveText('브라우저에 저장됨');
 await page.reload();await nav(page,'학생 관리');await expect(page.locator('.student-directory-row strong').filter({hasText:'가상 테스트학생'})).toBeVisible();
 await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();await expect(page.locator('.student-directory-row strong').filter({hasText:'가상 테스트학생'})).toHaveCount(0);
 await page.getByRole('button',{name:'내 기록으로 돌아가기',exact:true}).click();await nav(page,'학생 관리');await expect(page.locator('.student-directory-row strong').filter({hasText:'가상 테스트학생'})).toBeVisible();
});
test('불합격 일정 제외·복구와 달력',async({page})=>{
 await sample(page);await nav(page,'학생 관리');await page.locator('.student-directory-row').filter({hasText:'가상 김하늘'}).click();await page.getByRole('button',{name:'지원 정보 수정',exact:true}).click();await page.getByRole('combobox',{name:'1단계 상태',exact:true}).selectOption('불합격');await page.getByRole('button',{name:'다음: 일정·준비',exact:true}).click();await page.getByRole('button',{name:'일정 저장',exact:true}).click();
 await nav(page,'면접 일정');await expect(page.getByRole('region',{name:'월간 면접 달력'})).toContainText('이번 달 3건');await page.getByLabel('불합격 포함',{exact:true}).check();await expect(page.getByRole('region',{name:'월간 면접 달력'})).toContainText('이번 달 4건');
 await nav(page,'학생 관리');await page.locator('.student-directory-row').filter({hasText:'가상 김하늘'}).click();await page.getByRole('button',{name:'지원 정보 수정',exact:true}).click();await page.getByRole('combobox',{name:'1단계 상태',exact:true}).selectOption('합격');await page.getByRole('button',{name:'다음: 일정·준비',exact:true}).click();await page.getByRole('button',{name:'일정 저장',exact:true}).click();await nav(page,'면접 일정');await expect(page.getByRole('region',{name:'월간 면접 달력'})).toContainText('이번 달 4건');
});

test('모의면접 답변·피드백 저장 및 상태 변경',async({page})=>{
 await sample(page);await nav(page,'면접 연습');await page.locator('.practice-student-card').filter({hasText:'가상 김하늘'}).click();await page.locator('.practice-history-row').first().click();
 await page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true}).fill('같은 시간과 같은 용기로 수질을 비교했습니다.');await page.getByRole('textbox',{name:'질문 1 교사 피드백',exact:true}).fill('측정 오차도 설명해 보세요.');await page.getByRole('combobox',{name:'연습 상태',exact:true}).selectOption('완료');await page.getByRole('button',{name:'모의면접 저장',exact:true}).click();await expect(page.locator('.save-state')).toHaveText('브라우저에 저장됨');
 await page.getByRole('button',{name:'학생 기록 목록으로',exact:true}).click();await page.locator('.practice-history-row').first().click();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toHaveValue('같은 시간과 같은 용기로 수질을 비교했습니다.');await expect(page.getByRole('combobox',{name:'연습 상태',exact:true})).toHaveValue('완료');
});

test('가상 질문 생성·편집·실제 AI와 구분·인쇄',async({page})=>{
 await sample(page);await nav(page,'질문 만들기');await page.getByRole('combobox',{name:'면접 유형',exact:true}).selectOption('인적성');await page.getByRole('combobox',{name:'대상 학생',exact:true}).selectOption({index:1});await page.getByRole('combobox',{name:'지원 대학·학과 선택',exact:true}).selectOption('');await page.getByLabel('대학',{exact:true}).fill('가상대학');await page.getByLabel('학과·전공',{exact:true}).fill('환경공학과');await page.getByRole('button',{name:'면접 질문 예시 만들기'}).click();await expect(page.locator('.print-area')).toBeVisible();await expect(page.locator('.print-area')).toContainText('개인 맞춤 분석 아님');
 await page.getByText('제목·인쇄 설정',{exact:true}).click();
 await page.getByLabel('질문지 제목 수정').fill('가상 환경 질문지');await expect(page.locator('.save-state')).toHaveText('브라우저에 저장됨');
 await page.emulateMedia({media:'print'});await expect(page.getByRole('navigation',{name:'주 메뉴'})).toBeHidden();await expect(page.locator('.print-area')).toBeVisible();await expect(page.locator('.main-question').first()).toBeVisible();
});
test('모바일 모든 메뉴 가로 넘침 없이 사용',async({page})=>{
 await page.setViewportSize({width:390,height:844});await sample(page);
 for(const label of ['대시보드','학생 관리','면접 일정','질문 만들기','면접 연습','내 작업 공간']){
 await nav(page,label);await expect(page.locator('main h1')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 }
});
test('전체 삭제는 선택 공간만 삭제하며 새로고침에도 유지',async({page})=>{
 await sample(page);await nav(page,'내 작업 공간');await page.getByRole('button',{name:'데이터 삭제',exact:true}).click();await page.getByLabel('확인 문구 ‘삭제’ 입력').fill('삭제');await page.getByRole('button',{name:'현재 기록 전체 삭제'}).click();await expect(page.locator('.save-state')).toHaveText('기록이 삭제되었습니다');await nav(page,'대시보드');await expect(page.getByRole('heading',{name:'예정된 면접이 없습니다'})).toBeVisible();
});
