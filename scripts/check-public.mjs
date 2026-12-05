import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const repo=await page.goto('https://github.com/whitegur35-han/interview-note');
 console.log('Anonymous repository HTTP',repo.status());
 const app=await page.goto('https://whitegur35-han.github.io/interview-note/');
 await page.getByRole('heading',{name:'면접까지, 한 걸음씩.'}).waitFor();
 console.log('Anonymous application HTTP',app.status());
 // No key, personal data or billable generation: verify browser CORS access to an unauthenticated request.
 const cors=await page.evaluate(async()=>{try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',credentials:'omit'});return {readable:true,status:r.status};}catch{return {readable:false};}});
 console.log('Gemini unauthenticated CORS check',JSON.stringify(cors));
}finally{await browser.close();}
