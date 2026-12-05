import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const prefix=process.argv[2]||'';
await mkdir('docs/evidence',{recursive:true});
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1050},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(process.env.APP_URL||'http://127.0.0.1:5173/');
await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();
await page.getByText('가상 자료 체험 중',{exact:true}).waitFor();
await page.getByRole('heading',{name:'면접까지, 한 걸음씩.'}).waitFor();
for(const [name,label] of [['dashboard','한눈에 보기'],['schedule','면접 일정'],['generator','질문 만들기'],['practice','모의면접']]){
 await page.getByRole('navigation').getByRole('button',{name:label,exact:true}).click();
 await page.locator('main h1').waitFor();await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:`docs/evidence/${prefix}${name}.png`,fullPage:true});
}
await page.setViewportSize({width:390,height:844});
await page.getByRole('navigation').getByRole('button',{name:'한눈에 보기',exact:true}).click();
await page.screenshot({path:`docs/evidence/${prefix}mobile.png`,fullPage:true});
await browser.close();if(errors.length)throw Error(errors.join('\n'));
console.log('Captured fictional demo screens:',prefix||'current');
