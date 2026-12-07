import {test,expect,type Page} from '@playwright/test';
import {existsSync} from 'node:fs';

async function captureLocalResult(page:Page,size:'desktop'|'mobile'){
 if(!process.env.CAPTURE_DAY2)return;
 const path=`screenshots/2026-12-06/01-classroom-workflow/after-states/${size}-local-pdf-result.png`;
 if(existsSync(path))throw new Error(`Existing evidence must not be overwritten: ${path}`);
 await page.screenshot({path,fullPage:true});
}

const empty={version:1,students:[],applications:[],references:[],questionSets:[],practices:[]};
const students=[{id:'s-day2-1',number:'30101',name:'가상 하루',note:'NEVER_SEND_STUDENT_NOTE'},{id:'s-day2-2',number:'30102',name:'가상 바다',note:''}];
async function nav(page:Page,name:string){await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name,exact:true}).click();}
async function seed(page:Page){
 await page.goto('./');
 await page.evaluate(async data=>new Promise<void>((resolve,reject)=>{
  const req=indexedDB.open('interview-note',1);req.onupgradeneeded=()=>req.result.createObjectStore('workspaces');req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const db=req.result;const tx=db.transaction('workspaces','readwrite');tx.objectStore('workspaces').put(data,'personal');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};
 }),{...empty,students});
 await page.reload();await expect(page.locator('main h1')).toBeVisible();
}
async function stored(page:Page){return page.evaluate(async()=>new Promise<any>((resolve,reject)=>{
 const req=indexedDB.open('interview-note',1);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const get=db.transaction('workspaces').objectStore('workspaces').get('personal');get.onsuccess=()=>{db.close();resolve(get.result);};get.onerror=()=>reject(get.error);};
}));}

test('학생 CSV 양식·일괄 확인·새로고침 보존·오류 시 전체 등록 방지',async({page})=>{
 await page.goto('./');await nav(page,'학생 관리');await page.getByRole('button',{name:'학생 일괄 등록',exact:true}).click();
 const region=page.getByRole('region',{name:'학생 일괄 등록'});
 const downloadPromise=page.waitForEvent('download');await region.getByRole('button',{name:'업로드 양식 다운로드',exact:true}).click();
 const download=await downloadPromise;expect(download.suggestedFilename()).toBe('학생_일괄등록_양식.csv');
 const chunks:Buffer[]=[];const stream=await download.createReadStream();for await(const chunk of stream!)chunks.push(Buffer.from(chunk));
 const template=Buffer.concat(chunks);expect([...template.subarray(0,3)]).toEqual([239,187,191]);expect(template.toString('utf8')).toBe('\uFEFF학번,이름,메모\r\n');
 const text='\uFEFF학번,이름,메모\r\n001,가상 첫째,"토론, 발표"\r\n002,가상 둘째,"첫 줄\r\n둘째 줄"\r\n';
 await region.getByLabel('학생 CSV 파일').setInputFiles({name:'students.csv',mimeType:'text/csv',buffer:Buffer.from(text,'utf8')});
 await expect(region.getByRole('button',{name:'확인 후 2명 등록',exact:true})).toBeEnabled();
 expect((await stored(page))?.students||[]).toHaveLength(0);
 if(process.env.CAPTURE_DAY2){
  for(const [size,width,height] of [['desktop',1280,900],['mobile',390,844]] as const){
   await page.setViewportSize({width,height});
   const path=`screenshots/2026-12-06/01-classroom-workflow/after-states/${size}-csv-preview.png`;
   if(existsSync(path))throw new Error(`Existing evidence must not be overwritten: ${path}`);
   await page.screenshot({path,fullPage:true});
  }
 }
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await region.getByRole('button',{name:'확인 후 2명 등록',exact:true}).click();
 await expect(page.locator('.save-state')).toHaveText('브라우저에 저장됨');
 await page.reload();await nav(page,'학생 관리');await expect(page.locator('.student-directory-row')).toHaveCount(2);await page.getByRole('button',{name:'학생 일괄 등록',exact:true}).click();
 const data=await stored(page);expect(data.students.map((s:any)=>s.number)).toEqual(['001','002']);expect(data.students[1].note).toContain('\n');
 await region.getByLabel('학생 CSV 파일').setInputFiles({name:'duplicate.csv',mimeType:'text/csv',buffer:Buffer.from('학번,이름,메모\n001,중복,\n003,,\n004,정상,')});
 await expect(region.getByRole('button',{name:'확인 후 3명 등록',exact:true})).toBeDisabled();
 await expect(region).toContainText('이미 등록된 학번');await expect(region).toContainText('이름이 비어');
 expect((await stored(page)).students).toHaveLength(2);
 await region.getByLabel('학생 CSV 파일').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from([0xff,0xfe,0x31])});
 await expect(region.getByRole('alert')).toContainText('CSV UTF-8');expect((await stored(page)).students).toHaveLength(2);
});

test('중복 사이드바 안내 제거, 설정과 첫 화면 백업 유지',async({page})=>{
 await seed(page);
 await expect(page.getByText('기록은 선생님 곁에',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:/저장과 백업 알아보기/})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'백업하기',exact:true})).toBeVisible();
 await nav(page,'내 작업 공간');await page.getByRole('button',{name:'백업·복원',exact:true}).click();await expect(page.getByRole('heading',{name:'암호화 백업과 복원',exact:true})).toBeVisible();
});

async function basics(page:Page,type:string,university='고려대학교',department='경영학과'){
 await page.getByRole('combobox',{name:'면접 유형',exact:true}).selectOption(type);
 await page.getByRole('combobox',{name:'대상 학생',exact:true}).selectOption(students[0].id);
 await page.getByLabel('대학',{exact:true}).fill(university);
 await page.getByLabel('학과·전공',{exact:true}).fill(department);
}
async function allowGeneration(page:Page){
 await page.getByRole('button',{name:'AI 생성 준비',exact:true}).click();
 await expect(page.getByRole('button',{name:'질문지 생성하기',exact:true})).toBeDisabled();
 await page.getByLabel(/비개인 자료의 외부 전송에 동의/).check();
 await expect(page.getByRole('button',{name:'질문지 생성하기',exact:true})).toBeDisabled();
 await page.getByLabel(/결제를 활성화하지 않은 무료 프로젝트의 키인지 확인/).check();
 await page.getByRole('button',{name:'질문지 생성하기',exact:true}).click();
}

test('인적성 필수 선택·전송 동의·10문항 별도 화면·잘못된 응답 보존',async({page})=>{
 await seed(page);await nav(page,'내 작업 공간');await page.getByLabel('Gemini API 키').fill('synthetic-test-key-not-real-12345');
 const requests:any[]=[];let responseCount=10;
 await page.route('https://generativelanguage.googleapis.com/**',async route=>{
  const body=route.request().postDataJSON();const input=JSON.parse(body.contents[0].parts[0].text);requests.push(input);
  const content={passage:'',questions:Array.from({length:responseCount},(_,i)=>({text:`지원동기와 학업계획을 설명해 주세요 ${i+1}`,followUp:'이유를 설명해 주세요.',intent:'기본 계획 확인',evidence:'일반 연습 질문',sourceIds:[],sampleAnswer:'',rubric:'구체성'}))};
  await route.fulfill({json:{candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(content)}]}}]}});
 });
 await nav(page,'질문 만들기');await expect(page.getByRole('combobox',{name:'면접 유형',exact:true})).toHaveValue('');
 await page.getByRole('combobox',{name:'면접 유형',exact:true}).selectOption('인적성');
 await page.getByRole('button',{name:'AI 생성 준비',exact:true}).click();await expect(page.getByRole('alert')).toContainText('대상 학생');expect(requests).toHaveLength(0);
 await basics(page,'인적성');await expect(page.locator('input[type=file]')).toHaveCount(0);await allowGeneration(page);
 await expect(page.getByRole('heading',{name:'면접 질문지',exact:true})).toBeVisible();await page.getByRole('button',{name:'전체 질문 보기',exact:true}).click();await expect(page.locator('.main-question')).toHaveCount(10);
 await expect(page.getByRole('combobox',{name:'면접 유형',exact:true})).toHaveCount(0);expect(requests).toHaveLength(1);
 expect(requests[0].references).toEqual([]);expect(requests[0].excerpt).toBe('');
 expect(JSON.stringify(requests)).not.toMatch(/가상 하루|NEVER_SEND_STUDENT_NOTE|s-day2-1/);
 await expect(page.locator('.save-state')).toHaveText('브라우저에 저장됨');expect((await stored(page)).questionSets[0].studentId).toBe(students[0].id);
 expect(JSON.stringify(await stored(page))).not.toContain('synthetic-test-key-not-real-12345');
 await page.getByRole('button',{name:'질문지 목록으로 돌아가기'}).click();await page.getByRole('button',{name:'+ 새 질문지 만들기',exact:true}).click();responseCount=9;await allowGeneration(page);
 await expect(page.getByRole('alert')).toBeVisible();expect((await stored(page)).questionSets).toHaveLength(1);expect(requests).toHaveLength(2);
});

test('학생부 PDF 실제 로컬 추출·10개 근거 질문·학생 변경 시 자료 해제',async({page,context})=>{
 await seed(page);await nav(page,'질문 만들기');await basics(page,'학생부','가상대학교','환경공학과');
 const outgoing:string[]=[];page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==new URL(page.url()).origin)outgoing.push(req.url());});
 await page.getByRole('button',{name:'학생부 질문지 만들기',exact:true}).click();await expect(page.getByRole('alert')).toContainText('PDF를 먼저');
 const fixture=await context.newPage();await fixture.setContent('<html lang="ko"><body style="font:10px Arial"><p>성명: 가상 하루</p><p>PRIVATE_FULL_DOCUMENT_MARKER</p><p>과학 동아리에서 하천 수질을 조사하며 측정 시간과 위치에 따른 차이를 비교하고 실험 오차를 줄이는 방안을 보고서로 정리함.</p><p>교내 에너지 절약 프로젝트에서 교실별 전력 사용량을 분석하고 센서 위치를 설계하여 동료와 개선안을 발표함.</p></body></html>');
 const pdf=await fixture.pdf({format:'A4'});await fixture.close();
 await page.getByLabel('학생부 PDF 업로드').setInputFiles({name:'synthetic-student.pdf',mimeType:'application/pdf',buffer:pdf});
 await expect(page.getByRole('status').filter({hasText:'학생부를 기기 안에서 읽었습니다.'})).toBeVisible({timeout:20000});
 await expect(page.getByRole('textbox',{name:'활동 1 내용',exact:true})).toHaveValue(/하천 수질/);
 await page.getByLabel('선택한 활동이 대상 학생의 기록과 일치함을 확인했습니다.').check();await page.getByRole('button',{name:'학생부 질문지 만들기',exact:true}).click();
 await page.getByRole('button',{name:'전체 질문 보기',exact:true}).click();await expect(page.locator('.main-question')).toHaveCount(10);await expect(page.locator('.main-question').first()).toContainText('하천 수질');expect(outgoing).toEqual([]);
 await captureLocalResult(page,'desktop');
 await page.setViewportSize({width:390,height:844});
 await expect(page.getByRole('heading',{name:'면접 질문지',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await captureLocalResult(page,'mobile');
 await expect(page.locator('.save-state')).toHaveText('브라우저에 저장됨');const data=await stored(page);
 expect(data.questionSets[0].mode).toBe('local');expect(data.questionSets[0].sources).toEqual([]);expect(JSON.stringify(data.questionSets)).not.toContain('PRIVATE_FULL_DOCUMENT_MARKER');expect(JSON.stringify(data)).not.toContain('synthetic-student.pdf');
 await page.getByRole('button',{name:'질문지 목록으로 돌아가기'}).click();await page.getByRole('button',{name:'+ 새 질문지 만들기',exact:true}).click();await page.getByRole('combobox',{name:'대상 학생',exact:true}).selectOption(students[1].id);
 await expect(page.getByRole('textbox',{name:'활동 1 내용',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'학생부 질문지 만들기',exact:true}).click();await expect(page.getByRole('alert')).toContainText('PDF를 먼저');
 await page.getByLabel('학생부 PDF 업로드').setInputFiles({name:'broken.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a PDF')});await expect(page.getByRole('alert')).toBeVisible();expect((await stored(page)).questionSets).toHaveLength(1);
});

test('제시문은 해당 대학 기출만 전송하고 미지원 대학은 생성 차단',async({page})=>{
 await seed(page);await nav(page,'내 작업 공간');await page.getByLabel('Gemini API 키').fill('synthetic-test-key-not-real-12345');await nav(page,'질문 만들기');await basics(page,'제시문');
 const requests:any[]=[];
 await page.route('https://generativelanguage.googleapis.com/**',async route=>{
  const input=JSON.parse(route.request().postDataJSON().contents[0].parts[0].text);requests.push(input);
  const content={passage:'AI 창작 연습 제시문: 공동체의 자원 배분 기준을 비교한다.',questions:Array.from({length:10},(_,i)=>({text:`제시문의 기준을 비교해 주세요 ${i+1}`,followUp:'다른 관점은 무엇인가요?',intent:'비교와 적용',evidence:'기출 구조의 비교 관점',sourceIds:[input.references[0].id],sampleAnswer:'두 기준의 차이를 비교한다.',rubric:'논리적 설명'}))};
  await route.fulfill({json:{candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(content)}]}}]}});
 });
 await expect(page.locator('input[type=file]')).toHaveCount(0);await allowGeneration(page);await page.getByRole('button',{name:'전체 질문 보기',exact:true}).click();await expect(page.locator('.main-question')).toHaveCount(10);await expect(page.getByText('연습 제시문 읽기 · AI 창작',{exact:true})).toBeVisible();
 expect(requests).toHaveLength(1);expect(requests[0].references.length).toBeGreaterThan(0);expect(requests[0].references.every((r:any)=>r.university==='고려대학교'&&r.id==='text-3-073')).toBe(true);expect(JSON.stringify(requests)).not.toMatch(/가상 하루|NEVER_SEND_STUDENT_NOTE/);
 await page.getByRole('button',{name:'질문지 목록으로 돌아가기'}).click();await page.getByRole('button',{name:'+ 새 질문지 만들기',exact:true}).click();await page.getByLabel('대학',{exact:true}).fill('가상미지원대학교');await page.getByRole('button',{name:'AI 생성 준비',exact:true}).click();await expect(page.getByRole('alert')).toContainText('기출 분석 자료가 아직 없습니다');expect(requests).toHaveLength(1);
});
