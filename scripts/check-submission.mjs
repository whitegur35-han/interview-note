import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import ffmpeg from 'ffmpeg-static';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
let pending=0;
function report(ok,label,detail='') {console.log(`${ok?'PASS':'PENDING'} ${label}${detail?' — '+detail:''}`);if(!ok)pending++;}
function load(path){return JSON.parse(readFileSync(resolve(root,path),'utf8'));}
function validImage(path) {
  if(!path)return false;
  const full=resolve(root,path),rel=relative(root,full);
  return !rel.startsWith('..')&&!isAbsolute(rel)&&existsSync(full);
}
function hash(path){return createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex');}
for(const path of ['CHECKLIST.md','README.md','.github/workflows/pages.yml','video/render.mjs','video/evidence.json','video/README.md'])report(existsSync(resolve(root,path)),`필수 파일 ${path}`);
report(!existsSync(resolve(root,'AGENTS.md')),'상위 작업 지침 제출 제외');
const checklist=existsSync(resolve(root,'CHECKLIST.md'))?readFileSync(resolve(root,'CHECKLIST.md'),'utf8'):'';
report(/\|\s*축\s*\|\s*항목\s*\|\s*AI가 처음 준 것\s*\|\s*내가 바꾼 것\s*\|\s*바꾼 이유\s*\|/.test(checklist),'CHECKLIST 지정 열');
const historyPath=resolve(root,'docs/checklist-history.md');
const submissionStatus=existsSync(historyPath)?readFileSync(historyPath,'utf8'):checklist;
report(submissionStatus.includes('- [x]')&&!submissionStatus.includes('- [ ]'),'수동 체크리스트 완료','상세 제출 상태의 체크 표시는 실제 검증 후에만 변경');
try {
  const stamps=execFileSync('git',['log','--format=%ct'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim().split(/\s+/).filter(Boolean);
  const format=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
  const today=format.format(new Date());
  const days=[...new Set(stamps.map(t=>format.format(new Date(Number(t)*1000))).filter(d=>d>='2026-12-05'&&d<=today))].sort();
  report(days.length>=5,'실제 커밋 일수',`${days.length}/5일: ${days.join(', ')||'없음'} (committer 시간, Asia/Seoul)`);
  const tracked=execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'}).split(/\r?\n/);
  const forbidden=tracked.filter(p=>/(^|\/)(AGENTS\.md|private-data\/|\.env($|\.))|\.interview-backup$/.test(p)&&!p.endsWith('.env.example'));
  report(forbidden.length===0,'추적 파일의 지침·환경설정·개인 백업 제외',forbidden.join(', '));
} catch {report(false,'Git 기록 확인','저장소 초기화와 실제 커밋 필요');}
try {
  const manifest=load('video/evidence.json');
  const pairs=new Set();
  const completed=manifest.comparisons.filter(c=>{
    if(c.status!=='complete'||!['reason','prompt','promptAuthor','commit'].every(k=>typeof c[k]==='string'&&c[k].trim())||!validImage(c.before)||!validImage(c.after))return false;
    const before=hash(c.before),after=hash(c.after);
    if(before===after)return false;
    const key=`${before}:${after}`;if(pairs.has(key))return false;pairs.add(key);return true;
  });
  report(completed.length>=3,'실제 전후 비교 증거',`${completed.length}/3개 — 의미와 프롬프트 진위는 별도 확인`);
  report(manifest.trailer.verifiedForTrailer&&manifest.trailer.screenshots.length>=4&&manifest.trailer.screenshots.every(validImage),'트레일러 실제 화면 검증');
} catch {report(false,'영상 증거 manifest','파일·형식 확인 필요');}
for(const [kind,min,max]of[['process',120,180],['trailer',30,60]]){
  const path=resolve(root,`video/output/${kind}.mp4`);
  if(!existsSync(path)){report(false,`${kind} 영상`,'렌더링 필요');continue;}
  if(!ffmpeg){report(false,`${kind} 영상 길이 검사`,'ffmpeg 설치 필요');continue;}
  const run=spawnSync(ffmpeg,['-hide_banner','-i',path],{encoding:'utf8',windowsHide:true});
  const output=run.stderr||'';
  const match=output.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const seconds=match?Number(match[1])*3600+Number(match[2])*60+Number(match[3]):0;
  report(seconds>=min&&seconds<=max,`${kind} 영상 길이`,`${seconds.toFixed(2)}초 (${min}~${max}초)`);
  report(output.includes('1920x1080')&&/30 fps/.test(output),`${kind} 영상 형식`,'1080p / 30fps');
}
try {
  const submission=load('docs/submission.json');
  report(/^https:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(submission.repositoryUrl)&&submission.repositoryPublicVerified,'공개 저장소 URL 및 확인',submission.repositoryUrl);
  report(/^https:\/\//.test(submission.deploymentUrl)&&submission.deploymentVerified,'배포 URL 및 확인',submission.deploymentUrl);
  report(submission.freeApiVerified===true,'무료 API 실호출 확인','가상 자료·과금 미설정 프로젝트');
} catch {report(false,'제출 URL 기록','docs/submission.json 확인 필요');}
console.log(`\n미완료 ${pending}개. 공개 접속·실제 기능·개인정보·영상 내용은 별도 검증해야 합니다.`);
process.exitCode=pending?1:0;
