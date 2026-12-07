import {chromium} from '@playwright/test';
import {mkdir,access,writeFile} from 'node:fs/promises';
const phase=process.argv[2];if(!['before','after'].includes(phase))throw Error('phase required');
const dir=`screenshots/2026-12-07/01-calendar-and-practice/${phase}/details`;
if(await access(dir).then(()=>true,()=>false))throw Error('preserve existing captures');await mkdir(dir,{recursive:true});
const url=process.env.APP_URL||'https://whitegur35-han.github.io/interview-note/';const browser=await chromium.launch();
try{for(const [device,width,height] of [['desktop',1440,1050],['mobile',390,844]]){
const context=await browser.newContext({viewport:{width,height}});const page=await context.newPage();await page.goto(url);await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();
const nav=async(name)=>{await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name,exact:true}).click();await page.locator('main h1').waitFor();};
const snap=async(name)=>{await page.evaluate(()=>{window.scrollTo(0,0);return document.fonts.ready;});await page.screenshot({path:`${dir}/${device}-${name}.png`,fullPage:true});};
await nav('내 작업 공간');await snap('settings');
await nav('질문 만들기');if(phase==='after')await page.getByRole('button',{name:/^저장한 질문지 \(/}).click();await snap('question-library');
await page.getByRole('button',{name:/환경 탐구를 깊이 있게 말하기/}).click();await snap('question-sheet');
await nav('모의면접');if(phase==='after'){await page.getByRole('button',{name:'가상 김하늘 모의면접 기록',exact:true}).click();await snap('practice-history');await page.getByRole('button',{name:/^모의면접 열기/}).first().click();}else await page.getByRole('button',{name:'답변·피드백 기록',exact:true}).first().click();await snap('practice-editor');
if(phase==='after'){await nav('학생 관리');await snap('students');}
await context.close();}
await writeFile(`${dir}/capture.json`,JSON.stringify({phase,url,capturedAt:new Date().toISOString(),fictionalDemo:true,viewports:[[1440,1050],[390,844]],note:phase==='before'?'Additional live baseline from unchanged public commit 65a799e, captured after local editing but before deployment.':'Current changed UI.'},null,2));
}finally{await browser.close();}
