import {useState} from 'react';
import type {AppData} from '../types';
import {encryptBackup,decryptBackup,downloadFile} from '../lib/backup';
interface Props {data:AppData;onRestore:(d:AppData)=>void;onClear:()=>Promise<void>;apiKey:string;setApiKey:(v:string)=>void;demo:boolean;initialSection?:'ai'|'backup'|'delete'}
export default function Settings({data,onRestore,onClear,apiKey,setApiKey,demo,initialSection='ai'}:Props){
 const [password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[clearText,setClearText]=useState('');
 const [section,setSection]=useState(initialSection);
 const [pending,setPending]=useState<AppData|null>(null);
 async function backup(){setBusy(true);setMessage('');try{downloadFile(await encryptBackup(data,password),'면접노트-'+(demo?'가상체험':'내기록')+'.interview-backup');setMessage('암호화 백업을 내려받았습니다. 비밀번호는 따로 보관하세요.');setPassword('');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function restore(file:File){setBusy(true);setPending(null);setMessage('');try{if(file.size>30_000_000)throw Error('30MB 이하 백업만 복원할 수 있습니다.');setPending(await decryptBackup(await file.text(),password));}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 return <><div className="page-heading"><div><p className="eyebrow">MY WORKSPACE</p><h1>내 작업 공간</h1><p className="muted">저장 위치와 AI 연결을 직접 관리하세요.</p></div><span className="badge">이 브라우저에 보관</span></div>
 <div className="page-subnav" aria-label="작업 공간 메뉴">{([['ai','AI 연결'],['backup','백업·복원'],['delete','데이터 삭제']] as const).map(([id,label])=><button className={'btn '+(section===id?'primary':'secondary')} aria-pressed={section===id} key={id} disabled={busy} onClick={()=>{setSection(id);setMessage('');}}>{label}</button>)}</div>
 {section==='ai'&&<section className="panel"><h2>AI 연결</h2><p className="muted">본인의 API 키를 연결하면 학생부 활동 기반 맞춤 질문을 생성할 수 있습니다. 키는 현재 탭을 닫거나 새로고침하면 사라집니다.</p>
 <label className="field">API 키<input type="password" autoComplete="off" spellCheck={false} value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder="현재 탭에서만 사용"/></label>
<p className="helper">키 값만 붙여넣으세요. 복사할 때 섞인 공백·줄바꿈·보이지 않는 문자는 전송 전에 제거합니다.</p>
 <button className="btn ghost" onClick={()=>setApiKey('')} disabled={!apiKey}>키 지우기</button>
 <div className="alert"><strong>연결 서비스: Gemini</strong></div><p className="helper">별도 서버 계정은 필요하지 않습니다. 본인의 키만 현재 탭에서 사용하세요. 키를 앱 코드에 넣거나 공용으로 공유하지 마세요. 브라우저 확장 프로그램이나 악성 스크립트로부터 키의 안전을 보장하지 않습니다.</p>
 <div className="alert">유료 프로젝트의 키를 입력하면 비용이 발생할 수 있습니다. 앱은 계정의 무료 여부를 확인할 수 없습니다. 요청 한도 소진 시 생성을 중단하며 자동 재시도하지 않습니다.</div>
 <p className="helper">API에는 개인정보·기밀정보를 보내지 마세요. 이름만 가려도 내용으로 개인을 알아볼 수 있습니다. 가상·비개인·비기밀 자료만 확인 후 전송하세요.</p>
 <a href="https://aistudio.google.com/docs/terms" target="_blank" rel="noreferrer">Gemini 데이터 처리 조건 확인 ↗</a></section>}
 {section==='backup'&&<section className="panel"><h2>암호화 백업과 복원</h2><p className="muted">학생·일정·질문·모의면접 기록과 저장된 학생부 인식 내용을 암호화해 보관합니다. API 키와 학생부 원본은 포함하지 않습니다.</p>
 <label className="field">백업 비밀번호 (10자 이상)<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
 <div className="toolbar"><button className="btn primary" disabled={busy||password.length<10} onClick={backup}>암호화 백업 다운로드</button><label className="btn secondary file-button">백업 파일 선택<input type="file" accept=".interview-backup" disabled={busy||password.length<10} onChange={e=>{const f=e.target.files?.[0];if(f)void restore(f);e.target.value='';}}/></label></div>
 <p className="helper">복원할 때는 해당 백업의 비밀번호를 입력하세요. 비밀번호를 잊으면 복구할 수 없습니다.</p>
 {pending&&<div className="alert"><p>학생 {pending.students.length}명, 지원 {pending.applications.length}건을 복원합니다. 현재 {demo?'체험':'개인'} 기록 전체를 바꿉니다.</p><button className="btn primary" onClick={()=>{onRestore(pending);setPending(null);setPassword('');setMessage('복원 내용을 적용했습니다. 상단 저장 상태를 확인하세요.');}}>확인 후 기록 교체</button> <button className="btn ghost" onClick={()=>setPending(null)}>취소</button></div>}

 </section>}
 {section==='delete'&&<section className="panel danger-panel"><h2>이 작업 공간의 기록 삭제</h2><p>현재 <strong>{demo?'가상 체험':'내 기록'}</strong> 공간만 삭제합니다. 브라우저 데이터는 자동 동기화되지 않으므로 먼저 백업하세요.</p><div className="toolbar"><label className="field">확인 문구 ‘삭제’ 입력<input value={clearText} onChange={e=>setClearText(e.target.value)} placeholder="삭제"/></label><button className="btn danger" disabled={clearText!=='삭제'||busy} onClick={async()=>{setBusy(true);try{await onClear();setApiKey('');setClearText('');setMessage('현재 작업 공간의 기록을 삭제했습니다.');}catch{setMessage('삭제하지 못했습니다. 다시 시도하세요.');}finally{setBusy(false);}}}>현재 기록 전체 삭제</button></div></section>}
 <p className="status-message" role="status">{message}</p></>;
}
