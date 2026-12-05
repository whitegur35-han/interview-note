// A mocked provider response tests wiring and provenance, not real Gemini quality.
import {chromium,expect} from '@playwright/test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
const catalog=JSON.parse(await readFile('src/data/catalog-text.json','utf8'));
const ref=catalog.find(r=>r.interviewType==='학생부'&&r.university!=='공통');
if(!ref)throw Error('No grounded student-record reference');
const calls=[];
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1050}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://generativelanguage.googleapis.com/**',async route=>{
  const body=route.request().postDataJSON();
  const payload=JSON.parse(body.contents[0].parts[0].text);calls.push(payload);
  const content={passage:'',questions:[{text:'탐구의 방법과 한계를 설명해 주세요.',followUp:'다시 수행하면 무엇을 바꾸겠나요?',intent:'검토한 참고자료의 평가 관점을 반영한 모의 응답',evidence:'가상 활동',sourceIds:payload.references.map(r=>r.id),sampleAnswer:'가상 예시 답변',rubric:'근거와 한계 설명'}]};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(content)}]}}]})});
 });
 await page.goto(process.env.APP_URL||'http://127.0.0.1:5174/');
 await page.getByRole('button',{name:'내 작업 공간',exact:true}).click();
 await page.getByLabel('Gemini API 키',{exact:true}).fill('mock_only_never_a_real_key');
 await page.getByRole('button',{name:'질문 만들기',exact:true}).click();
 await page.getByRole('button',{name:'가상 발췌문 넣기',exact:true}).click();
 await page.getByLabel('참고자료 대학 검색',{exact:true}).fill(ref.university);
 const library=page.getByRole('region',{name:'PDF 분석 참고자료'});
 const card=library.locator('article').filter({hasText:ref.fileName}).filter({hasText:ref.kind}).first();
 await card.getByRole('checkbox').check();
 await page.getByRole('button',{name:'전송 내용 미리보기',exact:true}).click();
 expect(calls).toHaveLength(0);
 await page.getByRole('checkbox',{name:/위 내용 전체가/}).check();
 await page.getByRole('checkbox',{name:/결제를 활성화하지 않은/}).check();
 await page.getByRole('button',{name:'확인한 내용으로 AI 질문 생성',exact:true}).click();
 await expect(page.getByText('질문지를 저장했습니다. 질문과 근거를 검토하고 수정해 주세요.',{exact:true})).toBeVisible();
 expect(calls).toHaveLength(1);
 expect(calls[0].references).toHaveLength(1);
 const sent=calls[0].references[0];
 const actual=catalog.find(r=>r.id===sent.id);
 expect(sent.text).toBe(actual.text);expect(sent.source).toBe(actual.source);
 const citations=page.locator('.reference-citations');
 await expect(citations).toContainText(actual.fileName);
 await expect(citations).toContainText(actual.source);
 await page.emulateMedia({media:'print'});
 await expect(citations).toBeVisible();
 await page.emulateMedia({media:'screen'});
 await mkdir('docs/evidence',{recursive:true});
 await page.screenshot({path:'docs/evidence/reference-after.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'docs/evidence/reference-mobile.png',fullPage:true});
 await page.getByLabel('참고자료 대학 검색',{exact:true}).fill('없는가상대학교');
 expect(await library.getByRole('checkbox').all().then(async boxes=>Promise.all(boxes.map(b=>b.isChecked())))).not.toContain(true);
 await expect(citations).toContainText(actual.source);
 await page.reload();
 await page.getByRole('button',{name:'질문 만들기',exact:true}).click();
 await page.getByRole('combobox',{name:/질문지 선택/}).selectOption({index:1});
 await expect(page.locator('.reference-citations')).toContainText(actual.source);
 const stored=await page.evaluate(()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('interview-note',1);req.onerror=()=>reject(req.error);req.onsuccess=()=>{
   const db=req.result;const get=db.transaction('workspaces').objectStore('workspaces').get('personal');get.onsuccess=()=>{resolve(get.result);db.close();};get.onerror=()=>reject(get.error);
  };
 }));
 expect(stored.questionSets[0].sources[0].source).toBe(actual.source);
 expect(JSON.stringify(stored)).not.toContain('mock_only_never_a_real_key');
 expect(errors).toEqual([]);
 await mkdir('test-results',{recursive:true});
 await writeFile('test-results/reference-smoke.json',JSON.stringify({mocked:true,liveGemini:false,fileName:actual.fileName,pages:actual.pages,checks:['selected summary in API request','no call before consent','source snapshot persists','filename and PDF pages visible and printable','filter change clears selection','mobile has no horizontal overflow','key excluded from storage']},null,2));
 console.log('Reference pipeline verified with a mocked provider response.');
}finally{await browser.close();}
