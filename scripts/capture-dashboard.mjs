import {chromium} from '@playwright/test';
import {mkdir,access} from 'node:fs/promises';
const phase=process.argv[2];
const dir=`screenshots/2026-12-08/02-clean-dashboard/${phase}`;
if(!['before','after'].includes(phase))throw Error('phase');
if(await access(dir+'/dashboard.png').then(()=>true,()=>false))throw Error('Already captured');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1440,height:1050}});
 await page.goto('http://127.0.0.1:5174/');
 await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();
 await page.getByRole('button',{name:'내 기록으로 돌아가기',exact:true}).waitFor();
 await page.locator('main h1').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:dir+'/dashboard.png'});
 if(phase==='after'){
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1050});
   for(const label of ['대시보드','학생 관리','면접 일정','질문 만들기','면접 연습','내 작업 공간']){
    await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name:label,exact:true}).click();
    await page.locator('main h1').waitFor();
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error(`Overflow: ${width} ${label}`);
   }
  }
  console.log('Desktop/mobile: six pages navigable, no horizontal overflow.');
 }
}finally{await browser.close();}

