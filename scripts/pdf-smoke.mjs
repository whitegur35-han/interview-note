// Local-only smoke test: generates a fictional scanned PDF and checks browser OCR.
// Run after `npm run dev`: node scripts/pdf-smoke.mjs (set APP_URL if the port differs).
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const browser = await chromium.launch({headless: true});
try {
  const maker = await browser.newPage({viewport: {width: 900, height: 550}});
  await maker.setContent('<html lang="ko"><body style="margin:0;background:white"><canvas id="paper" width="900" height="550"></canvas></body></html>');
  const dataUrl = await maker.evaluate(() => {
    const canvas = document.querySelector('canvas'); const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 900, 550);
    ctx.fillStyle = '#000'; ctx.font = 'bold 36px "Malgun Gothic", sans-serif';
    ctx.fillText('가상 면접 연습 자료', 50, 90);
    ctx.font = '30px "Malgun Gothic", sans-serif';
    ctx.fillText('에너지 사용량을 비교하고 절전 방안을 제안했다.', 50, 170);
    ctx.fillText('팀원들과 측정 기준을 정하고 결과를 토론했다.', 50, 230);
    ctx.fillText('INTERVIEW PRACTICE 2026', 50, 310);
    return canvas.toDataURL('image/png');
  });
  await maker.setContent(`<html><body style="margin:0"><img src="${dataUrl}" style="width:900px;height:550px"/></body></html>`);
  const scan = await maker.pdf({width: '900px', height: '550px', printBackground: true, margin: {top: 0, bottom: 0, left: 0, right: 0}});
  await maker.setContent('<html lang="ko"><body style="font:24px sans-serif"><h1>Fictional interview practice</h1><p>Energy usage measurement and teamwork discussion.</p></body></html>');
  const textPdf = await maker.pdf({format: 'A4'});
  await maker.setContent(`<html><body style="margin:0"><section style="break-after:page;height:500px;font:24px sans-serif"><h1>Fictional mixed PDF</h1><p>Energy usage measurement and teamwork discussion.</p></section><img src="${dataUrl}" style="width:900px;height:550px;display:block"/></body></html>`);
  const mixedPdf = await maker.pdf({width: '900px', height: '550px', printBackground: true, margin: {top: 0, bottom: 0, left: 0, right: 0}});
  await mkdir('test-results/ocr-smoke', {recursive: true});
  await writeFile('test-results/ocr-smoke/fictional-scan.pdf', scan);
  await writeFile('test-results/ocr-smoke/fictional-text.pdf', textPdf);
  await writeFile('test-results/ocr-smoke/fictional-mixed.pdf', mixedPdf);
  await maker.close();
  const page = await browser.newPage();
  const outbound = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol === 'http:' || url.protocol === 'https:') outbound.push({url: request.url(), method: request.method(), body: request.postData()});
  });
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:5174');
  const run = async (bytes, filename) => page.evaluate(async ({b64, filename}) => {
    const { extractPdf } = await import('/src/lib/pdf.ts');
    const bytes = Uint8Array.from(atob(b64), character => character.charCodeAt(0));
    const progress = [];
    const text = await extractPdf(new File([bytes], filename, {type: 'application/pdf'}), value => progress.push(value), new AbortController().signal);
    return {text, progressEvents: progress.length, finalProgress: progress.at(-1)};
  }, {b64: bytes.toString('base64'), filename});
  const normal = await run(textPdf, 'fictional-text.pdf');
  const scanResult = await run(scan, 'fictional-scan.pdf');
  const mixedResult = await run(mixedPdf, 'fictional-mixed.pdf');
  const cancelled = await page.evaluate(async b64 => {
    const {extractPdf} = await import('/src/lib/pdf.ts');
    const bytes = Uint8Array.from(atob(b64), character => character.charCodeAt(0));
    const controller = new AbortController();
    const started = Date.now();
    try {
      await extractPdf(new File([bytes], 'cancel-scan.pdf', {type: 'application/pdf'}), progress => {
        if (progress.status.includes('OCR') || progress.status.includes('인식')) controller.abort();
      }, controller.signal);
      return {name: 'NOT_CANCELLED', durationMs: Date.now() - started};
    } catch (error) { return {name: error.name, durationMs: Date.now() - started}; }
  }, scan.toString('base64'));
  const damaged = await page.evaluate(async () => {
    const {extractPdf} = await import('/src/lib/pdf.ts');
    try {await extractPdf(new File(['not-a-pdf'], 'damaged.pdf'), () => {}, new AbortController().signal); return 'NOT_REJECTED';}
    catch (error) {return error.message;}
  });
  const unexpected = outbound.filter(item => !['127.0.0.1', 'localhost'].includes(new URL(item.url).hostname) || item.method !== 'GET');
  const result = {normal, scan: scanResult, mixed: mixedResult, cancelled, damaged, externalOrNonGetRequests: unexpected, totalAssetRequests: outbound.length,
    assertions: {textRead: normal.text.includes('Energy usage'), koreanOcr: scanResult.text.replace(/\s/g, '').includes('에너지') && scanResult.text.replace(/\s/g, '').includes('토론'), englishOcr: scanResult.text.includes('INTERVIEW'), mixedRead: mixedResult.text.includes('Fictional mixed PDF') && mixedResult.text.includes('[2쪽]') && mixedResult.text.includes('에너지'), noUpload: unexpected.length === 0, cancellation: cancelled.name === 'AbortError', damagedRejected: damaged.includes('손상')},
    note: 'OCR spacing and character errors remain visible for teacher correction; this test checks recognition flow, not perfect transcription.'};
  await writeFile('test-results/ocr-smoke/result.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  if (Object.values(result.assertions).some(value => !value)) process.exitCode = 1;
} finally { await browser.close(); }
