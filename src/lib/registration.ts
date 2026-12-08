import type {AppData} from '../types';
import {uid} from '../types';
export interface Registration {number:string;name:string;university:string;department:string;announcementDate:string;date:string}
export const registrationLabels=['학번','이름','지원 대학','지원 학과','1단계 합격자 발표일','면접일'];
export const registrationKeys=['number','name','university','department','announcementDate','date'] as const;
const dateValid=(v:string)=>!v||(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)&&Number.isFinite(new Date(v).getTime())&&new Date(v).getDate()===Number(v.slice(8,10))&&Number(v.slice(11,13))<24&&Number(v.slice(14))<60);
export function validateRegistrations(value:unknown,data:AppData):Registration[]{
 if(!Array.isArray(value)||!value.length||value.length>1000)throw Error('등록할 지원 정보를 1~1,000행 입력해 주세요.');
 const names=new Map(data.students.filter(s=>s.number).map(s=>[s.number,s.name]));const apps=new Set(data.applications.map(a=>`${a.studentId}|${a.university}|${a.department}`));
 const rows=value.map((item,i)=>{if(!item||typeof item!=='object')throw Error(`${i+1}행 형식이 올바르지 않습니다.`);const row={} as Registration;for(const key of registrationKeys){if(typeof item[key]!=='string'||item[key].length>100)throw Error(`${i+1}행 입력 길이와 형식을 확인하세요.`);row[key]=item[key].trim();}
 if(!row.number||!row.name||!row.university||!row.department||row.number.length>20||row.name.length>60)throw Error(`${i+1}행: 학번·이름·대학·학과를 확인하세요.`);
 if(!dateValid(row.date)||!dateValid(row.announcementDate))throw Error(`${i+1}행: 날짜와 시간을 확인하세요.`);
 if(names.has(row.number)&&names.get(row.number)!==row.name)throw Error(`${i+1}행: 같은 학번에 다른 이름이 있습니다.`);names.set(row.number,row.name);
 const student=data.students.find(s=>s.number===row.number);const appKey=`${student?.id||row.number}|${row.university}|${row.department}`;if(apps.has(appKey))throw Error(`${i+1}행: 이미 등록했거나 파일에서 중복된 대학·학과입니다.`);apps.add(appKey);return row;});
 if(data.students.length+new Set(rows.filter(r=>!data.students.some(s=>s.number===r.number)).map(r=>r.number)).size>1000||data.applications.length+rows.length>10000)throw Error('저장 가능한 학생 또는 지원 정보 수를 초과합니다.');return rows;
}
export function parseRegistrationHtml(text:string,data:AppData){
 if(new TextEncoder().encode(text).length>1048576)throw Error('1MB 이하 HTML 파일을 선택하세요.');
 const match=text.match(/<script id="interview-registration-data" type="application\/json">([\s\S]*?)<\/script>/);
 if(!match)throw Error('내려받은 양식에서 ‘작성 내용 저장’을 눌러 만든 HTML 파일을 올려 주세요.');
 let value;try{value=JSON.parse(match[1]);}catch{throw Error('양식 데이터가 손상되었습니다.');}if(value?.version!==1)throw Error('지원하지 않는 양식입니다.');return validateRegistrations(value.rows,data);
}
export function registerRows(value:Registration[],data:AppData):AppData{
 const rows=validateRegistrations(value,data);const students=[...data.students],applications=[...data.applications];
 for(const row of rows){let student=students.find(s=>s.number===row.number);if(!student){student={id:uid(),number:row.number,name:row.name,note:''};students.push(student);}applications.push({id:uid(),studentId:student.id,university:row.university,department:row.department,announcementDate:row.announcementDate,date:row.date,admission:'',endTime:'',location:'',types:['학생부'],stage:'미확인',note:''});}return {...data,students,applications};
}
export function registrationTemplate(){return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'"><title>면접노트 학생 등록 양식</title><style>body{font:16px system-ui;margin:24px;background:#f1f4f8;color:#213755}button{padding:12px;margin:8px;background:#255bd1;color:white;border:0;border-radius:6px}table{width:100%;border-collapse:collapse}td,th{padding:6px;text-align:left}input{box-sizing:border-box;width:100%;min-width:110px;padding:10px;border:1px solid #bdc9d8;border-radius:4px}.scroll{overflow:auto}p{line-height:1.7}</style><h1>학생·지원 대학 등록</h1><p>한 줄에 한 대학을 입력하세요. 여러 대학에 지원한 학생은 같은 학번·이름으로 행을 추가하세요.<br>날짜는 미정이면 비워도 됩니다. 작성 후 아래 저장 버튼을 누르고, 저장된 HTML 파일을 면접노트에 업로드하세요.<br>입력은 이 페이지 메모리에만 유지됩니다. 닫기 전에 저장하세요. 파일에는 학생 정보가 있으므로 공개 공유하지 마세요.</p><div class="scroll"><table><thead><tr>${registrationLabels.map(x=>'<th>'+x+'</th>').join('')}<th>삭제</th></tr></thead><tbody id="rows"></tbody></table></div><button id="add">+ 지원 행 추가</button><button id="save">작성 내용 저장 (HTML)</button><p id="message" role="status"></p><script id="interview-registration-data" type="application/json">{"version":1,"rows":[]}</script><script>
const keys=${JSON.stringify(registrationKeys)};const labels=${JSON.stringify(registrationLabels)};const body=document.getElementById('rows');
function add(values={}){const tr=document.createElement('tr');keys.forEach((key,i)=>{const td=document.createElement('td'),input=document.createElement('input');input.type=i>=4?'datetime-local':'text';input.value=values[key]||'';input.maxLength=i===0?20:i===1?60:100;input.setAttribute('aria-label',labels[i]);input.dataset.key=key;td.append(input);tr.append(td);});const td=document.createElement('td'),b=document.createElement('button');b.textContent='삭제';b.onclick=()=>tr.remove();td.append(b);tr.append(td);body.append(tr);}
const initial=JSON.parse(document.getElementById('interview-registration-data').textContent);(initial.rows.length?initial.rows:[{}]).forEach(add);document.getElementById('add').onclick=()=>add();
document.getElementById('save').onclick=()=>{const rows=[...body.children].map(tr=>Object.fromEntries([...tr.querySelectorAll('input')].map(x=>[x.dataset.key,x.value.trim()])));if(!rows.length||rows.some(r=>!r.number||!r.name||!r.university||!r.department)){document.getElementById('message').textContent='학번·이름·대학·학과를 모두 입력하세요.';return;}const clone=document.documentElement.cloneNode(true);clone.querySelector('#rows').replaceChildren();clone.querySelector('#interview-registration-data').textContent=JSON.stringify({version:1,rows}).replace(/</g,'\\u003c');const blob=new Blob(['<!doctype html>'+clone.outerHTML],{type:'text/html;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='학생_지원정보.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);document.getElementById('message').textContent='저장한 HTML 파일을 면접노트에 업로드하세요.';};
<\/script></html>`;}
