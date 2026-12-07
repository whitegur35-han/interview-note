import {chromium} from '@playwright/test';
import {mkdir,access,writeFile} from 'node:fs/promises';
const phase=process.argv[2];
if(!['before','after'].includes(phase))throw Error('Specify before or after');
const dir=`screenshots/2026-12-07/01-calendar-and-practice/${phase}`;
if(await access(dir).then(()=>true,()=>false))throw Error('Capture exists; preserve previous evidence');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.goto(process.env.APP_URL||'https://whitegur35-han.github.io/interview-note/');
 await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();
 await page.getByText('가상 자료 체험 중',{exact:true}).waitFor();
 for(const [device,width,height] of [['desktop',1440,1050],['mobile',390,844]]){
  await page.setViewportSize({width,height});
  for(const [id,label] of [['home','한눈에 보기'],['schedule','면접 일정'],['generator','질문 만들기'],['practice','모의면접']]){
   await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name:label,exact:true}).click();
   await page.locator('main h1').waitFor();
   if(id==='schedule'){const summary=page.locator('summary').filter({hasText:'학생 관리'});if(await summary.count())await summary.click();}
   await page.locator('main h1').click();await page.evaluate(()=>{window.scrollTo(0,0);return document.fonts.ready;});
   await page.screenshot({path:`${dir}/${device}-${id}.png`,fullPage:true});
  }
 }
 await writeFile(`${dir}/capture.json`,JSON.stringify({capturedAt:new Date().toISOString(),url:process.env.APP_URL||'https://whitegur35-han.github.io/interview-note/',fictionalDemo:true,phase,viewports:[[1440,1050],[390,844]]},null,2));
}finally{await browser.close();}
