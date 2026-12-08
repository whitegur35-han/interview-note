import {chromium} from '../node_modules/@playwright/test/index.mjs';
const browser=await chromium.launch({channel:'msedge'});
try{
const page=await browser.newPage({viewport:{width:1440,height:1050}});
await page.goto('https://whitegur35-han.github.io/interview-note/');
await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();
await page.getByRole('button',{name:'내 기록으로 돌아가기',exact:true}).waitFor();
await page.getByRole('navigation',{name:'주 메뉴'}).getByRole('button',{name:'면접 연습',exact:true}).click();
await page.getByRole('button',{name:/가상 김하늘 모의면접 기록/}).click();
await page.screenshot({path:'assets/practice-history.png'});
await page.getByRole('button',{name:/모의면접 열기/}).first().click();
await page.evaluate(()=>document.fonts.ready);
await page.screenshot({path:'assets/practice.png',fullPage:true});
console.log((await page.locator('main').innerText()).slice(0,2000));
}finally{await browser.close();}
