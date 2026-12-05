import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { resolve, dirname, extname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import ffmpeg from 'ffmpeg-static';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const kind = process.argv[2];
if (!['trailer', 'process'].includes(kind)) throw new Error('사용법: node video/render.mjs trailer|process');
const manifest = JSON.parse(await readFile(resolve(root, 'video/evidence.json'), 'utf8'));
const out = resolve(root, 'video/output', kind);
await mkdir(out, { recursive: true });
const escaped = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const evidence = [];
async function picture(path) {
  const full = resolve(root, path);
  const rel = relative(root, full);
  if (!path || rel.startsWith('..') || isAbsolute(rel) || !['.png','.jpg','.jpeg'].includes(extname(full).toLowerCase())) throw new Error('저장소 안의 PNG/JPG 증거 경로만 허용합니다.');
  await access(full);
  const data = await readFile(full);
  evidence.push({path, sha256:createHash('sha256').update(data).digest('hex')});
  return `data:image/${extname(full).toLowerCase()==='.png'?'png':'jpeg'};base64,${data.toString('base64')}`;
}

const slides = [];
if (kind === 'trailer') {
  if (!manifest.trailer.verifiedForTrailer) throw new Error('실제 가상자료 화면 검증 후 trailer.verifiedForTrailer를 true로 설정하세요.');
  if (manifest.trailer.screenshots.length < 4) throw new Error('실제 화면 4개가 필요합니다.');
  const shots = await Promise.all(manifest.trailer.screenshots.slice(0,4).map(picture));
  slides.push(
    {seconds:7, tag:'고3 담임교사를 위한 면접 준비', title:'한 학생의 다음 도전,\n한곳에서 준비하세요.', text:'대학별 면접 일정부터 질문지와 모의면접 기록까지.', image:shots[0]},
    {seconds:9, tag:'01 · 면접 일정', title:'다가오는 면접을\n놓치지 않도록.', text:'학생별 지원 대학 · 면접 방식 · 1단계 결과를 함께 관리합니다.', image:shots[1]},
    {seconds:11, tag:'02 · 질문지', title:'연습의 시작은\n좋은 질문에서.', text:'활동과 참고 자료로 질문을 준비하고, AI 전송 전 내용을 확인합니다.', image:shots[2]},
    {seconds:10, tag:'03 · 모의면접', title:'답변과 피드백이\n다음 연습으로.', text:'질문별 답변 · 강점 · 보완점을 기록하고 다음 연습을 이어갑니다.', image:shots[3]},
    {seconds:8, tag:'면접노트', title:'기록은 내 브라우저에.\n준비는 한 걸음 더.', text:'로그인 없이 시작하세요. 백업으로 기록을 보관하세요.', image:shots[0]}
  );
} else {
  const comparisons = manifest.comparisons.filter(x => x.status === 'complete');
  if (comparisons.length < 3) throw new Error('과정 영상은 실제 전후 비교 3회가 완성된 후 생성할 수 있습니다.');
  const first = comparisons.slice(0,3);
  if (new Set(first.map(x=>x.id)).size !== 3) throw new Error('서로 다른 개선 ID가 필요합니다.');
  const seen = new Set();
  for (const c of first) {
    for (const field of ['before','after','reason','prompt','promptAuthor','commit']) if (!c[field]?.trim()) throw new Error(`${c.id}: ${field} 기록이 필요합니다.`);
    const before = await picture(c.before), after = await picture(c.after);
    const pair = evidence.slice(-2);
    if (pair[0].sha256===pair[1].sha256) throw new Error(`${c.id}: 전후 이미지가 같습니다.`);
    const pairKey = pair.map(x=>x.sha256).join(':');
    if (seen.has(pairKey)) throw new Error('동일 전후 증거를 중복 사용할 수 없습니다.');
    seen.add(pairKey);
    c.beforeImage=before; c.afterImage=after;
  }
  slides.push({seconds:12,tag:'제작 과정 · 실제 변경 기록',title:'AI의 첫 화면에서\n교사의 도구로.',text:'면접 일정 · 질문 생성 · 모의면접을 연결하며 개선했습니다.',image:first[0].beforeImage});
  for (let i=0;i<3;i++) {
    const c=first[i];
    slides.push({seconds:14,tag:`개선 ${i+1} · 실제 프롬프트 · ${c.promptAuthor}`,title:c.title,text:c.prompt,prompt:true,image:c.beforeImage});
    slides.push({seconds:28,tag:`개선 ${i+1} · 전후 비교`,title:c.title,text:c.reason,before:c.beforeImage,after:c.afterImage,commit:c.commit});
  }
  slides.push({seconds:12,tag:'검증하고 기록하기',title:'작동하는 기능,\n남아 있는 개선 기록.',text:'모바일 · 오류 · 자료 전송을 점검하고 실제 작업일의 커밋을 남깁니다.',image:first[2].afterImage});
}

const css = `*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;background:#f3f6f5;color:#142f3b;font-family:'Malgun Gothic','Noto Sans CJK KR',sans-serif;overflow:hidden}.brand{position:absolute;top:52px;left:72px;display:flex;align-items:center;gap:16px;font-size:24px;font-weight:800}.mark{display:inline-grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#087f73;color:white}.topline{position:absolute;top:76px;right:72px;color:#6c827e;font-size:18px}.content{position:absolute;top:178px;left:72px;right:72px;bottom:112px;display:grid;grid-template-columns:630px 1fr;gap:56px;align-items:center}.tag{color:#087f73;font-size:24px;font-weight:700;margin-bottom:24px}h1{font-size:59px;line-height:1.35;letter-spacing:-2px;white-space:pre-line;margin:0 0 32px}p{font-size:27px;line-height:1.65;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.shot{background:white;border:1px solid #d8e3df;border-radius:24px;box-shadow:0 30px 80px #163f2c18;overflow:hidden;display:flex;align-items:center;justify-content:center;height:650px}.shot img{width:100%;height:100%;object-fit:contain}.footer{position:absolute;bottom:42px;left:72px;right:72px;display:flex;justify-content:space-between;font-size:19px;color:#657b75}.line{position:absolute;left:0;bottom:0;height:10px;background:#07887c}.comparison .content{display:block;top:145px}.comparison h1{font-size:40px;display:inline;margin-right:26px}.comparison .tag{margin:0 0 14px;font-size:21px}.comparison p{font-size:24px;line-height:1.5;margin-top:10px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:22px}.pair .shot{height:535px;border-radius:16px}.label{font-size:21px;font-weight:bold;margin-bottom:10px}.prompt p{font-size:23px;max-height:460px;overflow:hidden}.prompt h1{font-size:47px}`;
function html(slide,index) {
  const main = slide.before ? `<div class="tag">${escaped(slide.tag)}</div><h1>${escaped(slide.title)}</h1><p>${escaped(slide.text)}</p><div class="pair"><div><div class="label">수정 전</div><div class="shot"><img src="${slide.before}"></div></div><div><div class="label">수정 후</div><div class="shot"><img src="${slide.after}"></div></div></div>` : `<div><div class="tag">${escaped(slide.tag)}</div><h1>${escaped(slide.title)}</h1><p>${escaped(slide.text)}</p></div><div class="shot"><img src="${slide.image}"></div>`;
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${css}p{word-break:keep-all}.trailer .shot img{object-fit:cover;object-position:top}</style><body class="${kind} ${slide.before?'comparison':''} ${slide.prompt?'prompt':''}"><div class="brand"><span class="mark">N</span>면접노트</div><div class="topline">INTERVIEW NOTE</div><div class="content">${main}</div><div class="footer"><span>모든 화면은 가상 자료입니다. AI 화면의 예시는 실제 실호출과 구분됩니다.</span><span>${slide.commit?escaped(slide.commit.slice(0,12))+' · ':''}${String(index+1).padStart(2,'0')} / ${slides.length}</span></div><div class="line" style="width:${(index+1)/slides.length*100}%"></div></body></html>`;
}
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  for (let i=0;i<slides.length;i++) {
    const content=html(slides[i],i);
    await writeFile(resolve(out,`slide-${i}.html`),content,'utf8');
    await page.setContent(content);
    await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
    const overflowing=await page.evaluate(()=>[...document.querySelectorAll('p')].some(p=>p.scrollHeight>p.clientHeight+2));
    if(overflowing)throw new Error(`슬라이드 ${i+1}: 프롬프트가 화면에 들어가지 않습니다. 실제 원문에서 영상에 사용할 발췌 범위를 선택하고 발췌임을 표시하세요.`);
    await page.screenshot({path:resolve(out,`slide-${i}.png`)});
  }
} finally {await browser.close();}
const timeline=slides.map((s,i)=>`file 'slide-${i}.png'\nduration ${s.seconds}`).join('\n')+`\nfile 'slide-${slides.length-1}.png'\n`;
await writeFile(resolve(out,'timeline.txt'),timeline,'utf8');
const total=slides.reduce((sum,s)=>sum+s.seconds,0);
const output=resolve(root,`video/output/${kind}.mp4`);
if (!ffmpeg) throw new Error('ffmpeg-static 실행 파일이 없습니다. npm ci 설치를 확인하세요.');
await new Promise((resolveRun,reject)=>{
  const child=spawn(ffmpeg,['-y','-f','concat','-safe','0','-i',resolve(out,'timeline.txt'),'-t',String(total),'-r','30','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:'inherit',windowsHide:true});
  child.on('error',reject);child.on('exit',code=>code===0?resolveRun():reject(new Error(`FFmpeg exit ${code}`)));
});
await writeFile(resolve(root,`video/output/${kind}.json`),JSON.stringify({kind,seconds:total,width:1920,height:1080,fps:30,generatedAt:new Date().toISOString(),evidence},null,2),'utf8');
console.log(`${kind}: ${total}초 영상 생성 완료 — ${output}`);
