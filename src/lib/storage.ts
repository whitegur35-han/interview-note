import {openDB} from 'idb';
import {z} from 'zod';
import type {AppData} from '../types';
import {emptyData} from '../types';
const s=z.string().max(100000);
const id=z.string().min(1).max(100);
const localDate=z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).refine(v=>{const d=new Date(v);return Number.isFinite(d.getTime())&&d.getFullYear()===Number(v.slice(0,4))&&d.getMonth()+1===Number(v.slice(5,7))&&d.getDate()===Number(v.slice(8,10));},'유효한 날짜를 입력하세요.');
const time=z.string().regex(/^$|^(?:[01]\d|2[0-3]):[0-5]\d$/);
const question=z.object({id,text:s,followUp:s,intent:s,evidence:s,sourceIds:z.array(id),sampleAnswer:s,rubric:s}).strict();
const reference=z.object({id,university:s,department:s,year:s,kind:s,source:s,text:s}).strict();
export const dataSchema=z.object({
 version:z.literal(1),
 students:z.array(z.object({id,name:s,number:s,note:s,record:z.object({text:z.string().min(1).max(100000),updatedAt:z.iso.datetime()}).strict().optional()}).strict()).max(1000),
 applications:z.array(z.object({id,studentId:id,university:s,department:s,admission:s,date:z.union([localDate,z.literal('')]),announcementDate:z.union([localDate,z.literal('')]).optional(),endTime:time,location:s,types:z.array(z.enum(['학생부','제시문','인적성'])).min(1),stage:z.enum(['미확인','합격','불합격']),finalResult:z.enum(['미확인','합격','불합격']).optional(),finalAnnouncementDate:z.union([localDate,z.literal('')]).optional(),note:s}).strict()).max(10000),
 references:z.array(reference).max(1000),
 questionSets:z.array(z.object({id,studentId:s,applicationId:s,university:s.optional(),department:s.optional(),title:s,type:z.enum(['학생부','제시문','인적성']),createdAt:s,mode:z.enum(['demo','ai','manual','local','example']),passage:s,questions:z.array(question).max(100),sources:z.array(reference).max(5).optional()}).strict()).max(10000),
 practices:z.array(z.object({id,studentId:id,applicationId:s,questionSetId:s,date:localDate,status:z.enum(['준비','완료']),answers:z.record(z.string(),s),feedback:z.record(z.string(),s),strengths:s,improvements:s,nextTask:s}).strict()).max(10000)
}).strict();
export function validateData(value:unknown):AppData {
 const d=dataSchema.parse(value);
 for(const list of [d.students,d.applications,d.references,d.questionSets,d.practices]){
  if(new Set(list.map(x=>x.id)).size!==list.length) throw new Error('중복된 기록 ID가 있습니다.');
 }
 const students=new Set(d.students.map(x=>x.id)); const apps=new Map(d.applications.map(x=>[x.id,x]));const sets=new Map(d.questionSets.map(x=>[x.id,x]));
 for(const a of d.applications) if(!students.has(a.studentId)) throw new Error('연결된 학생이 없습니다.');
 for(const q of d.questionSets){
  if(!Number.isFinite(Date.parse(q.createdAt))) throw new Error('질문지 생성 날짜를 확인하세요.');
  if(new Set(q.questions.map(x=>x.id)).size!==q.questions.length) throw new Error('질문 ID가 중복되었습니다.');
  if(q.sources){
   const sourceIds=new Set(q.sources.map(x=>x.id));
   if(sourceIds.size!==q.sources.length || q.questions.some(item=>item.sourceIds.some(source=>!sourceIds.has(source)))) throw new Error('질문지의 참고 자료 연결을 확인하세요.');
  }
  if(q.studentId && !students.has(q.studentId)) throw new Error('질문지의 학생 연결을 확인하세요.');
  if(q.applicationId && apps.get(q.applicationId)?.studentId!==q.studentId) throw new Error('질문지의 지원 대학 연결을 확인하세요.');
 }
 for(const p of d.practices){
  if(!students.has(p.studentId)) throw new Error('모의면접의 학생 연결을 확인하세요.');
  if(p.applicationId && apps.get(p.applicationId)?.studentId!==p.studentId) throw new Error('모의면접의 지원 대학 연결을 확인하세요.');
  const q=sets.get(p.questionSetId);
  if(p.questionSetId && (!q || (q.studentId && q.studentId!==p.studentId) || (q.applicationId && q.applicationId!==p.applicationId))) throw new Error('모의면접의 질문지 연결을 확인하세요.');
  const questionIds=new Set(q?.questions.map(x=>x.id)||[]);
  if([...Object.keys(p.answers),...Object.keys(p.feedback)].some(k=>!questionIds.has(k))) throw new Error('답변의 질문 연결을 확인하세요.');
 }
 return d;
}
const db=()=>openDB('interview-note',1,{upgrade(db){db.createObjectStore('workspaces');}});
export async function loadData(demo:boolean){const conn=await db();try{const value=await conn.get('workspaces',demo?'demo':'personal');return value?validateData(value):emptyData();}finally{conn.close();}}
export async function saveData(data:AppData,demo:boolean){const valid=validateData(data);const conn=await db();try{await conn.put('workspaces',valid,demo?'demo':'personal');}finally{conn.close();}}
export async function clearData(demo:boolean){const conn=await db();try{await conn.delete('workspaces',demo?'demo':'personal');}finally{conn.close();}}
