import {chromium} from '@playwright/test';
import {access} from 'node:fs/promises';
const exists=await access('docs/evidence/reference-before.png').then(()=>true,()=>false);
if(exists)throw Error('Recorded baseline already exists. Do not overwrite the before-change evidence.');
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1050}});
 await page.goto('https://whitegur35-han.github.io/interview-note/');
 await page.getByRole('button',{name:'질문 만들기',exact:true}).click();
 await page.getByRole('heading',{name:'질문 생성기',exact:true}).waitFor();
 await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:'docs/evidence/reference-before.png',fullPage:true});
 console.log('Captured public generator before reference-catalog deployment.');
}finally{await browser.close();}
