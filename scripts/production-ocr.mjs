import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
 const maker=await browser.newPage();
 await maker.setContent('<canvas width="1000" height="500"></canvas>');
 const png=await maker.evaluate(()=>{const c=document.querySelector('canvas'),x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,1000,500);x.fillStyle='black';x.font='32px Malgun Gothic';x.fillText('가상 면접 활동 자료',40,80);x.fillText('에너지 절약 실험에서 사용량을 비교했습니다.',40,150);x.fillText('INTERVIEW PRACTICE',40,220);return c.toDataURL();});
 await maker.setContent(`<img src="${png}" style="width:1000px;height:500px"/>`);
 const pdf=await maker.pdf({width:'1050px',height:'600px'});await maker.close();
 const page=await browser.newPage();const errors=[];const external=[];
 const url=process.env.APP_URL||'http://127.0.0.1:4173/';
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.url().startsWith('http')&&(new URL(r.url()).origin!==new URL(url).origin||r.method()!=='GET'))external.push(r.url());});
 await page.goto(url);await page.getByRole('button',{name:'가상 자료 체험',exact:true}).click();await page.getByRole('navigation').getByRole('button',{name:'질문 만들기',exact:true}).click();
 await page.getByRole('combobox',{name:'면접 유형',exact:true}).selectOption('학생부');await page.getByRole('combobox',{name:'대상 학생',exact:true}).selectOption({index:1});
 await page.locator('input[type=file]').setInputFiles({name:'fictional-scan.pdf',mimeType:'application/pdf',buffer:pdf});
 await page.getByText('학생부를 기기 안에서 읽었습니다. 사용할 활동 내용을 확인해 주세요.',{exact:true}).waitFor({timeout:90000});
 await page.getByText('인식된 전체 내용 확인·수정',{exact:true}).click();
 const text=await page.getByRole('textbox',{name:'학생부 인식 내용',exact:true}).inputValue();
 if(!text.includes('INTERVIEW')||!text.includes('에너지'))throw Error('OCR expected words missing');
 if(external.length||errors.length)throw Error(JSON.stringify({external,errors}));
 console.log(JSON.stringify({productionOcr:true,korean:true,english:true,externalRequests:external.length,pageErrors:errors.length}));
}finally{await browser.close();}
