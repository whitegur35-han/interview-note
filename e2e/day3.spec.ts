import ExcelJS from 'exceljs';
import {test,expect,type Page} from '@playwright/test';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import type {AppData} from '../src/types';

async function capture(page:Page,name:string){
 if(!process.env.CAPTURE_DAY3)return;
 const dir='screenshots/2026-12-07/01-calendar-and-practice/after-states';mkdirSync(dir,{recursive:true});const original=page.viewportSize();
 for(const [device,width,height] of [['desktop',1440,1050],['mobile',390,844]] as const){
  const path=dir+'/'+device+'-'+name+'.png';if(existsSync(path))throw Error('Preserve existing evidence '+path);await page.setViewportSize({width,height});await page.evaluate(()=>{window.scrollTo(0,0);return document.fonts.ready;});await page.screenshot({path,fullPage:true});
 }
 writeFileSync(dir+'/'+name+'.json',JSON.stringify({capturedAt:new Date().toISOString(),url:page.url(),synthetic:true,viewports:[[1440,1050],[390,844]],state:name},null,2));if(original)await page.setViewportSize(original);
}

function fixture():AppData{
 const students=Array.from({length:14},(_,i)=>({id:`s${i+1}`,number:String(i+1).padStart(2,'0'),name:`가상 학생${String(i+1).padStart(2,'0')}`,note:''}));
 const applications:AppData['applications']=[{id:'a1',studentId:'s1',university:'가상 한빛대학교',department:'환경공학과',admission:'가상전형',date:'2026-12-15T10:00',announcementDate:'2026-12-17T14:00',endTime:'10:30',location:'가상관',types:['학생부'],stage:'합격',note:''},{id:'a2',studentId:'s1',university:'가상 새봄대학교',department:'교육학과',admission:'가상전형',date:'2026-12-16T11:00',announcementDate:'2026-12-18T14:00',endTime:'11:30',location:'가상관',types:['인적성'],stage:'미확인',note:''}];
 const questions=Array.from({length:10},(_,i)=>({id:`question${i+1}`,text:`가상 활동에서 맡은 역할을 설명해 주세요 ${i+1}`,followUp:'그 이유는 무엇인가요?',intent:'구체성',evidence:'가상 활동',sourceIds:[],sampleAnswer:'',rubric:'근거'}));
 const questionSets:AppData['questionSets']=Array.from({length:12},(_,i)=>({id:`set${i+1}`,studentId:'s1',applicationId:i===1?'a2':'a1',title:`가상 질문지 ${String(i+1).padStart(2,'0')}`,type:'학생부',createdAt:'2026-12-07T01:00:00.000Z',mode:'manual',passage:'',questions}));
 const practices:AppData['practices']=Array.from({length:12},(_,i)=>({id:`p${i+1}`,studentId:'s1',applicationId:'a1',questionSetId:'set1',date:`2026-12-${String(i+1).padStart(2,'0')}T15:30`,status:'준비',answers:{question1:`저장된 답변 ${i+1}`},feedback:{},strengths:'',improvements:'',nextTask:''}));
 return {version:1,students,applications,questionSets,practices,references:[]};
}
async function nav(page:Page,name:string){await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name,exact:true}).click();}
async function seed(page:Page,data=fixture()){
 await page.goto('./');await page.evaluate(async data=>new Promise<void>((resolve,reject)=>{
  const req=indexedDB.open('interview-note',1);req.onupgradeneeded=()=>req.result.createObjectStore('workspaces');req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const db=req.result,tx=db.transaction('workspaces','readwrite');tx.objectStore('workspaces').put(data,'personal');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};
 }),data);await page.reload();await expect(page.locator('main h1')).toBeVisible();
}
async function stored(page:Page){return page.evaluate(async()=>new Promise<AppData>((resolve,reject)=>{
 const req=indexedDB.open('interview-note',1);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,get=db.transaction('workspaces').objectStore('workspaces').get('personal');get.onsuccess=()=>{db.close();resolve(get.result);};get.onerror=()=>reject(get.error);};
}));}

// No new optional Day3 fields: verifies the previous encrypted backup format remains usable.
test('이전 형식 암호화 백업은 새 화면에서도 기록·답변 손실 없이 복원',async({page})=>{
 const old=fixture();for(const item of old.applications)delete item.announcementDate;
 await seed(page,old);await nav(page,'내 작업 공간');await page.getByRole('button',{name:'백업·복원',exact:true}).click();
 await page.getByLabel('백업 비밀번호 (10자 이상)').fill('fictional-backup-password-123');
 const promise=page.waitForEvent('download');await page.getByRole('button',{name:'암호화 백업 다운로드',exact:true}).click();
 const download=await promise;const chunks:Buffer[]=[];for await(const chunk of (await download.createReadStream())!)chunks.push(Buffer.from(chunk));const encrypted=Buffer.concat(chunks);
 expect(encrypted.toString()).not.toContain('저장된 답변');expect(encrypted.toString()).not.toContain('가상 학생');
 await page.getByRole('button',{name:'데이터 삭제',exact:true}).click();await page.getByLabel('확인 문구 ‘삭제’ 입력').fill('삭제');await page.getByRole('button',{name:'현재 기록 전체 삭제',exact:true}).click();await expect.poll(async()=>((await stored(page))?.students.length||0)).toBe(0);
 await page.getByRole('button',{name:'백업·복원',exact:true}).click();await page.getByLabel('백업 비밀번호 (10자 이상)').fill('fictional-backup-password-123');await page.locator('input[accept=".interview-backup"]').setInputFiles({name:'fictional-legacy.interview-backup',mimeType:'application/json',buffer:encrypted});
 await page.getByRole('button',{name:'확인 후 기록 교체',exact:true}).click();await expect.poll(()=>stored(page)).toEqual(old);await page.reload();await expect.poll(()=>stored(page)).toEqual(old);
});

test('학생 관리 분리·목록 페이지·검색·지원 대학과 발표일 저장',async({page})=>{
 await seed(page);await nav(page,'학생 관리');await expect(page.locator('.student-directory-row')).toHaveCount(8);
 await page.getByRole('button',{name:'학생 목록 다음 페이지',exact:true}).click();await expect(page.locator('.student-directory-row')).toHaveCount(6);await expect(page.locator('.student-directory-row').first()).toContainText('학생09');
 await page.getByLabel('학생 검색',{exact:true}).fill('학생01');await expect(page.locator('.student-directory-row')).toHaveCount(1);await page.locator('.student-directory-row').click();
 await expect(page.getByRole('heading',{name:'가상 학생01',exact:true})).toBeVisible();await expect(page.locator('.student-application-row')).toHaveCount(2);
 const app=page.locator('.student-application-row').filter({hasText:'가상 한빛대학교'});await app.getByRole('button',{name:'지원 정보 수정',exact:true}).click();await page.getByRole('button',{name:'다음: 일정·준비',exact:true}).click();
 await page.getByLabel('발표 일시 (선택)',{exact:true}).fill('2026-12-20T16:00');await page.getByRole('button',{name:'일정 저장',exact:true}).click();await expect.poll(async()=>(await stored(page)).applications[0].announcementDate).toBe('2026-12-20T16:00');
 await page.reload();await nav(page,'학생 관리');await page.locator('.student-directory-row').first().click();await expect(page.locator('.student-application-row').filter({hasText:'가상 한빛대학교'})).toContainText('12월 20일');
 await page.getByRole('button',{name:'학생 수정',exact:true}).click();await page.getByRole('textbox',{name:'학생 메모',exact:true}).fill('저장 전 가상 메모');
 page.once('dialog',d=>d.dismiss());await nav(page,'면접 일정');await expect(page.getByRole('textbox',{name:'학생 메모',exact:true})).toHaveValue('저장 전 가상 메모');expect((await stored(page)).students[0].note).toBe('');
 await page.getByRole('button',{name:'학생 저장',exact:true}).click();await expect.poll(async()=>(await stored(page)).students[0].note).toBe('저장 전 가상 메모');
 await nav(page,'면접 일정');await expect(page.getByRole('heading',{name:'학생 관리',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'학생 일괄 등록',exact:true})).toHaveCount(0);
});

test('학생 카드·간략 목록·한 회차 전체 질문과 이전 다음 기록·저장 전 이동 보호',async({page})=>{
 await seed(page);await nav(page,'면접 연습');await expect(page.locator('.practice-student-card')).toHaveCount(6);await expect(page.locator('.practice-student-card').first()).toContainText('가상 한빛대학교');await expect(page.locator('.practice-student-card').first()).toContainText('환경공학과');
 await capture(page,'student-cards');await page.getByRole('button',{name:'모의면접 학생 다음 페이지',exact:true}).click();await expect(page.locator('.practice-student-card').first()).toContainText('학생07');await page.getByLabel('학생·대학 검색',{exact:true}).fill('학생01');await page.locator('.practice-student-card').click();
 await expect(page.locator('.practice-history-row')).toHaveCount(8);await expect(page.locator('.practice-history-row').first()).toContainText('가상 질문지 01');await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toHaveCount(0);
 await capture(page,'student-history');await page.getByRole('button',{name:'연습 기록 다음 페이지',exact:true}).click();await expect(page.locator('.practice-history-row')).toHaveCount(4);await page.getByRole('button',{name:'연습 기록 이전 페이지',exact:true}).click();await page.locator('.practice-history-row').first().click();
 await expect(page.getByRole('region',{name:'모의면접 기록 편집'})).toBeVisible();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toHaveValue('저장된 답변 12');await expect(page.getByRole('textbox',{name:'질문 2 학생 답변',exact:true})).toBeVisible();await expect(page.locator('.practice-question')).toHaveCount(10);
 await capture(page,'practice-session');await page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true}).fill('새 가상 답변 12');await page.getByRole('textbox',{name:'질문 2 학생 답변',exact:true}).fill('두 번째 가상 답변');await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toHaveValue('새 가상 답변 12');
 page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'다음 모의면접 →',exact:true}).click();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toHaveValue('새 가상 답변 12');
 page.once('dialog',d=>d.dismiss());await nav(page,'학생 관리');await expect(page.getByRole('heading',{name:'모의면접 기록',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'모의면접 저장',exact:true}).click();await expect.poll(async()=>(await stored(page)).practices.find(p=>p.id==='p12')?.answers.question2).toBe('두 번째 가상 답변');
 await page.getByRole('button',{name:'다음 모의면접 →',exact:true}).click();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toHaveValue('저장된 답변 11');await page.getByRole('button',{name:'← 이전 모의면접',exact:true}).click();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toHaveValue('새 가상 답변 12');
 await page.reload();await nav(page,'면접 연습');await page.locator('.practice-student-card').first().click();await page.locator('.practice-history-row').first().click();await expect(page.getByRole('textbox',{name:'질문 2 학생 답변',exact:true})).toHaveValue('두 번째 가상 답변');
});

test('대학 선택 후 질문지 가져오기·다른 대학 제외·질문지 없는 연습 일정 예약',async({page})=>{
 const data=fixture();data.questionSets.push({...data.questionSets[1],id:'metadata-set',applicationId:'',university:'가상 새봄대학교',department:'교육학과',title:'대학 정보로 연결한 가상 질문지'});await seed(page,data);await nav(page,'면접 연습');await page.locator('.practice-student-card').first().click();
 await page.getByRole('combobox',{name:'지원 대학별 기록',exact:true}).selectOption('a2');await expect(page.locator('.practice-history-row')).toHaveCount(0);await page.getByRole('button',{name:'+ 모의면접 추가',exact:true}).click();await expect(page.getByRole('combobox',{name:'지원 대학',exact:true})).toHaveValue('a2');
 await page.getByLabel('연습 일시',{exact:true}).fill('2026-12-22T16:00');await page.getByRole('button',{name:'모의면접 저장',exact:true}).click();await expect.poll(async()=>(await stored(page)).practices.length).toBe(13);expect((await stored(page)).practices.at(-1)?.questionSetId).toBe('');
 await page.getByRole('button',{name:'질문지 가져오기',exact:true}).click();const picker=page.getByRole('region',{name:'질문지 가져오기 목록'});await expect(picker.getByRole('button',{name:'이 질문지 가져오기: 가상 질문지 01',exact:true})).toHaveCount(0);await expect(picker.getByRole('button',{name:'이 질문지 가져오기: 대학 정보로 연결한 가상 질문지',exact:true})).toBeVisible();
 await picker.getByRole('button',{name:'이 질문지 가져오기: 가상 질문지 02',exact:true}).click();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toBeVisible();await page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true}).fill('가상 새봄대 답변');await page.getByRole('button',{name:'모의면접 저장',exact:true}).click();await expect.poll(async()=>(await stored(page)).practices.at(-1)?.questionSetId).toBe('set2');
 page.once('dialog',d=>d.dismiss());await page.getByRole('combobox',{name:'지원 대학',exact:true}).selectOption('a1');await expect(page.getByRole('combobox',{name:'지원 대학',exact:true})).toHaveValue('a2');expect((await stored(page)).practices.at(-1)?.answers.question1).toBe('가상 새봄대 답변');
});

test('달력에 면접·발표·모의면접 표시·종류 필터·날짜 상세 페이지와 연습 연결',async({page})=>{
 const data=fixture();data.practices.forEach(p=>p.date='2026-12-15T15:30');await seed(page,data);await nav(page,'면접 일정');
 const calendar=page.getByRole('region',{name:'월간 면접 달력'});await expect(calendar).toBeVisible();await expect(calendar.getByRole('button',{name:'2026-12-15 일정 13건',exact:true})).toBeVisible();await calendar.getByRole('button',{name:'2026-12-15 일정 13건',exact:true}).click();
 const daily=page.getByRole('region',{name:'선택한 날짜 일정'});await expect(daily.locator('.calendar-detail-row')).toHaveCount(5);await expect(daily).toContainText('면접');await expect(daily).toContainText('모의면접');await capture(page,'mixed-calendar');await page.getByRole('button',{name:'날짜 일정 다음 페이지',exact:true}).click();await expect(daily.locator('.calendar-detail-row')).toHaveCount(5);
 await page.getByRole('button',{name:'1단계 발표',exact:true}).click();await expect(calendar.getByRole('button',{name:'2026-12-17 일정 1건',exact:true})).toBeVisible();await calendar.getByRole('button',{name:'2026-12-17 일정 1건',exact:true}).click();await expect(daily.locator('.calendar-detail-row')).toHaveCount(1);await expect(daily).toContainText('환경공학과');await expect(daily).toContainText('발표');
 await page.getByRole('button',{name:'모의면접',exact:true}).filter({has:page.locator('.event-dot')}).click();await calendar.getByRole('button',{name:'2026-12-15 일정 12건',exact:true}).click();await daily.getByRole('button',{name:'연습 기록 열기',exact:true}).first().click();await expect(page.getByRole('heading',{name:'모의면접 기록',exact:true})).toBeVisible();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toBeVisible();
});

test('질문지 보관함·문항 페이지·전체 보기와 인쇄·엑셀 미리보기 페이지',async({page})=>{
 await seed(page);await nav(page,'질문 만들기');await page.getByRole('button',{name:'저장한 질문지 (12)',exact:true}).click();await expect(page.locator('.compact-list .list-card')).toHaveCount(6);await page.getByRole('button',{name:'저장한 질문지 다음 페이지',exact:true}).click();await expect(page.locator('.compact-list .list-card').first()).toContainText('가상 질문지 07');await page.getByLabel('질문지 검색',{exact:true}).fill('가상 질문지 01');await page.locator('.compact-list .list-card').click();
 await expect(page.locator('.main-question:visible')).toHaveCount(10);await page.getByRole('button',{name:'질문별 보기',exact:true}).click();await expect(page.locator('.main-question:visible')).toHaveCount(1);await page.getByRole('button',{name:'질문지 문항 다음 페이지',exact:true}).click();await expect(page.locator('.main-question:visible')).toHaveText('가상 활동에서 맡은 역할을 설명해 주세요 2');await page.getByRole('button',{name:'전체 질문 보기',exact:true}).click();await expect(page.locator('.main-question:visible')).toHaveCount(10);await page.getByRole('button',{name:'질문별 보기',exact:true}).click();
 await page.emulateMedia({media:'print'});await expect(page.locator('.main-question:visible')).toHaveCount(10);await expect(page.getByRole('navigation',{name:'주 메뉴'})).toBeHidden();await page.emulateMedia({media:'screen'});
 await nav(page,'학생 관리');await page.getByRole('button',{name:'학생 일괄 등록',exact:true}).click();const rows=Array.from({length:25},(_,i)=>({number:String(100+i),name:'가상 추가'+i,university:'가상대',department:'가상학과',announcementDate:'',date:''}));const workbook=new ExcelJS.Workbook(),sheet=workbook.addWorksheet('학생등록');sheet.addRow(['학번','이름','지원 대학','지원 학과','1단계 합격자 발표일','면접일']);rows.forEach(r=>sheet.addRow([r.number,r.name,r.university,r.department,r.announcementDate,r.date]));await page.getByLabel('학생 엑셀 파일').setInputFiles({name:'fictional.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(await workbook.xlsx.writeBuffer())});
 await expect(page.locator('tbody tr')).toHaveCount(10);await page.getByRole('button',{name:'업로드 미리보기 다음 페이지',exact:true}).click();await expect(page.locator('tbody tr')).toHaveCount(10);await page.getByRole('button',{name:'업로드 미리보기 다음 페이지',exact:true}).click();await expect(page.locator('tbody tr')).toHaveCount(5);expect((await stored(page)).students).toHaveLength(14);
});

test('모바일 학생·달력·모의면접 목록과 회차 편집은 가로 넘침 없음',async({page})=>{
 await page.setViewportSize({width:390,height:844});await seed(page);
 for(const label of ['학생 관리','면접 일정','면접 연습','질문 만들기','내 작업 공간']){await nav(page,label);await expect(page.locator('main h1')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);}
 await nav(page,'면접 연습');await page.locator('.practice-student-card').first().click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await page.locator('.practice-history-row').first().click();await expect(page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await page.getByRole('textbox',{name:'질문 1 학생 답변',exact:true}).fill('모바일 가상 답변');await page.getByRole('button',{name:'모의면접 저장',exact:true}).click();await expect.poll(async()=>(await stored(page)).practices.find(p=>p.id==='p12')?.answers.question1).toBe('모바일 가상 답변');
});

