import {useEffect,useMemo,useRef,useState} from 'react';
import type {DataProps} from '../types';
import {uid} from '../types';
import {downloadFile} from '../lib/backup';
import {canImportStudents,MAX_STUDENT_FILE_BYTES,parseStudentsCsv,STUDENT_CSV_TEMPLATE} from '../lib/studentImport';

export default function StudentImport({data,onChange}:DataProps){
 const [text,setText]=useState<string|null>(null);
 const [fileName,setFileName]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [showAll,setShowAll]=useState(false);
 const readVersion=useRef(0),committing=useRef(false);
 useEffect(()=>()=>{readVersion.current++;},[]);
 const preview=useMemo(()=>text===null?null:parseStudentsCsv(text,data.students),[text,data.students]);
 async function readFile(file?:File){
  if(!file)return;
  const version=++readVersion.current;
  setText(null);setError('');setMessage('');setFileName('');setShowAll(false);
  if(!file.name.toLowerCase().endsWith('.csv')){setError('CSV 파일을 선택해 주세요. 엑셀에서 CSV UTF-8로 저장할 수 있습니다.');return;}
  if(file.size>MAX_STUDENT_FILE_BYTES){setError('CSV 파일은 1MB 이하여야 합니다.');return;}
  setBusy(true);
  try{
   const contents=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
   if(version!==readVersion.current)return;
   setText(contents);setFileName(file.name);
  }catch{if(version===readVersion.current)setError('파일을 읽지 못했습니다. CSV UTF-8 형식으로 저장해 다시 선택해 주세요.');}
  finally{if(version===readVersion.current)setBusy(false);}
 }
 function confirmImport(){
  if(text===null||committing.current)return;
  // Validate again against current records; never import only a successful subset.
  const current=parseStudentsCsv(text,data.students);
  if(!canImportStudents(current)){setError('오류를 모두 수정한 파일을 다시 선택해 주세요. 아직 학생은 추가되지 않았습니다.');return;}
  committing.current=true;
  try{
   const students=current.rows.map(({number,name,note})=>({id:uid(),number,name,note}));
   onChange({...data,students:[...data.students,...students]});
   setText(null);setFileName('');setError('');setMessage(`${students.length}명의 학생을 한 번에 등록했습니다.`);
  }finally{committing.current=false;}
 }
 return <section className="list-card" aria-label="학생 일괄 등록">
  <h2 className="card-title">학생 한 번에 등록</h2>
  <p className="muted">양식을 내려받아 학번·이름을 입력하고 <strong>CSV UTF-8</strong>로 저장해 올려 주세요. 메모는 선택 사항이며, 파일은 외부로 전송하지 않습니다.</p>
  <div className="toolbar"><button className="btn secondary" onClick={()=>downloadFile(STUDENT_CSV_TEMPLATE,'학생_일괄등록_양식.csv','text/csv;charset=utf-8')}>업로드 양식 다운로드</button><label className="btn primary file-button">학생 CSV 선택<input type="file" accept=".csv,text/csv" aria-label="학생 CSV 파일" disabled={busy} onChange={event=>{void readFile(event.target.files?.[0]);event.target.value='';}}/></label></div>
  <p className="helper">학번 앞의 0을 유지하려면 엑셀에서 학번 열을 텍스트로 지정하세요. 현재 {data.students.length}명 / 최대 1,000명.</p>
  {busy&&<p role="status">파일을 읽는 중입니다…</p>}
  {error&&<p className="alert error" role="alert">{error}</p>}
  {message&&<p className="alert" role="status">{message}</p>}
  {preview&&<div aria-label="학생 업로드 미리보기">
   <h3>{fileName} · {preview.rows.length}명 미리보기</h3>
   {preview.errors.map((issue,index)=><p className="alert error" role="alert" key={index}>{issue}</p>)}
   {preview.rows.some(row=>row.errors.length>0)&&<p className="alert error" role="alert">오류가 있는 행이 있습니다. 파일을 수정해 다시 올려 주세요. 한 명도 등록되지 않았습니다.</p>}
   {!!preview.rows.length&&<div style={{overflowX:'auto',maxHeight:'24rem'}}><table style={{width:'100%',borderCollapse:'collapse',textAlign:'left'}}><caption className="muted">파일 행 번호와 등록할 내용을 확인하세요.</caption><thead><tr>{['행','학번','이름','메모','확인'].map(label=><th key={label} scope="col" style={{padding:8}}>{label}</th>)}</tr></thead><tbody>{(showAll?preview.rows:preview.rows.slice(0,100)).map(row=><tr key={row.line}>{[row.line,row.number,row.name,row.note,row.errors.join(' ')||'등록 가능'].map((value,index)=><td key={index} style={{padding:8,borderTop:'1px solid var(--line)',whiteSpace:index===3?'pre-wrap':undefined,overflowWrap:'anywhere',maxWidth:index===3?200:undefined}}>{value}</td>)}</tr>)}</tbody></table></div>}
   {preview.rows.length>100&&!showAll&&<button className="btn ghost" onClick={()=>setShowAll(true)}>전체 {preview.rows.length}행 보기</button>}
   <p className="helper">확인 후 등록하기 전까지 기존 기록은 바뀌지 않습니다. 중복 학번은 덮어쓰지 않습니다.</p>
   <div className="toolbar"><button className="btn primary" disabled={busy||!canImportStudents(preview)} onClick={confirmImport}>확인 후 {preview.rows.length}명 등록</button><button className="btn ghost" onClick={()=>{readVersion.current++;setText(null);setFileName('');setError('');setBusy(false);}}>업로드 취소</button></div>
  </div>}
 </section>;
}
