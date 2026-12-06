import type {Student} from '../types';

export const STUDENT_CSV_TEMPLATE = '\uFEFF학번,이름,메모\r\n';
export const MAX_STUDENT_FILE_BYTES = 1_048_576;
export interface ImportRow {line:number; number:string; name:string; note:string; errors:string[]}
export interface ImportPreview {rows:ImportRow[]; errors:string[]}

/** Local CSV parser. Records retain their physical starting line even with quoted newlines. */
function readCsv(input:string):{cells:string[];line:number}[]{
 const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const records:{cells:string[];line:number}[]=[];
 let cells:string[]=[],cell='',line=1,startLine=1,state:'plain'|'quoted'|'closed'='plain';
 const finishCell=()=>{cells.push(cell);cell='';state='plain';};
 const finishRow=()=>{finishCell();if(cells.some(value=>value.trim()))records.push({cells,line:startLine});cells=[];startLine=line+1;};
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(state==='quoted'){
   if(char==='"'){if(text[i+1]==='"'){cell+='"';i++;}else state='closed';}
   else{cell+=char;if(char==='\n')line++;}
  }else if(char===',')finishCell();
  else if(char==='\n'){finishRow();line++;}
  else if(state==='closed'){
   if(char!==' '&&char!=='\t')throw Error(`${line}행: 닫는 따옴표 뒤에는 쉼표나 줄바꿈이 와야 합니다.`);
  }else if(char==='"'){
   if(cell.length)throw Error(`${line}행: 따옴표가 잘못 배치되었습니다. 셀 전체를 큰따옴표로 감싸 주세요.`);
   state='quoted';
  }else cell+=char;
 }
 if(state==='quoted')throw Error(`${startLine}행: 닫히지 않은 큰따옴표가 있습니다.`);
 if(cell||cells.length)finishRow();
 return records;
}

export function parseStudentsCsv(text:string,existing:Student[]):ImportPreview{
 const errors:string[]=[];
 if(new TextEncoder().encode(text).byteLength>MAX_STUDENT_FILE_BYTES)return {rows:[],errors:['CSV 파일은 1MB 이하여야 합니다.']};
 if(text.includes('\uFFFD')||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text))return {rows:[],errors:['문자 인코딩을 확인해 주세요. CSV UTF-8 형식으로 저장해야 합니다.']};
 let records:ReturnType<typeof readCsv>;
 try{records=readCsv(text);}catch(cause){return {rows:[],errors:[(cause as Error).message]};}
 const header=records.shift()?.cells.map(value=>value.trim());
 if(!header||header.length!==3||header.join(',')!=='학번,이름,메모')return {rows:[],errors:['첫 행은 내려받은 양식과 같은 학번,이름,메모 순서여야 합니다.']};
 if(!records.length)return {rows:[],errors:['등록할 학생이 없습니다. 제목 아래에 학생 정보를 입력해 주세요.']};
 if(records.length>1000)return {rows:[],errors:['한 파일에는 학생을 최대 1,000명까지 넣을 수 있습니다.']};
 if(existing.length+records.length>1000)errors.push(`기존 ${existing.length}명과 업로드 ${records.length}명을 합치면 저장 한도 1,000명을 넘습니다.`);
 const existingNumbers=new Set(existing.map(student=>student.number.trim()).filter(Boolean));
 const seen=new Map<string,ImportRow>();
 const rows:ImportRow[]=records.map(({cells,line})=>{
  const [number='',name='',note='']=cells.map(value=>value.trim());
  const row:ImportRow={line,number,name,note,errors:[]};
  if(cells.length!==3)row.errors.push('학번·이름·메모의 3개 열이 필요합니다. 메모가 없으면 빈 셀로 두세요.');
  if(!number)row.errors.push('학번이 비어 있습니다.');
  if(!name)row.errors.push('이름이 비어 있습니다.');
  if(number.length>20)row.errors.push('학번은 20자 이하여야 합니다.');
  if(name.length>60)row.errors.push('이름은 60자 이하여야 합니다.');
  if(note.length>2000)row.errors.push('메모는 2,000자 이하여야 합니다.');
  if(/[\n\t]/.test(number)||/[\n\t]/.test(name))row.errors.push('학번과 이름에는 줄바꿈이나 탭을 넣을 수 없습니다.');
  if([number,name,note].some(value=>/^[=+\-@]/.test(value)))row.errors.push('수식으로 해석될 수 있는 =, +, -, @로 시작하는 셀은 사용할 수 없습니다.');
  if(number&&existingNumbers.has(number))row.errors.push('이미 등록된 학번입니다. 기존 학생은 덮어쓰지 않습니다.');
  if(number){
   const duplicate=seen.get(number);
   if(duplicate){row.errors.push(`파일 안에서 ${duplicate.line}행과 학번이 중복됩니다.`);duplicate.errors.push(`파일 안에서 ${line}행과 학번이 중복됩니다.`);}
   else seen.set(number,row);
  }
  return row;
 });
 return {rows,errors};
}

export const canImportStudents=(preview:ImportPreview)=>preview.rows.length>0&&!preview.errors.length&&preview.rows.every(row=>!row.errors.length);
