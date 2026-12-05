import type {AppData} from '../types';
import {validateData} from './storage';
const encode=(v:Uint8Array)=>btoa(Array.from(v,c=>String.fromCharCode(c)).join(''));
const decode=(v:string)=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
async function key(password:string,salt:Uint8Array<ArrayBuffer>){
 if(password.length<10) throw new Error('백업 비밀번호는 10자 이상 입력하세요.');
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptBackup(data:AppData,password:string){
 const salt=crypto.getRandomValues(new Uint8Array(16));const iv=crypto.getRandomValues(new Uint8Array(12));
 const payload=new TextEncoder().encode(JSON.stringify(validateData(data)));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),payload);
 const result=JSON.stringify({format:'interview-note-encrypted',version:1,salt:encode(salt),iv:encode(iv),ciphertext:encode(new Uint8Array(encrypted))});
 if(result.length>30_000_000) throw new Error('백업이 30MB를 초과합니다. 불필요한 참고 자료를 정리한 뒤 다시 시도하세요.');
 return result;
}
export async function decryptBackup(text:string,password:string):Promise<AppData>{
 if(text.length>30_000_000) throw new Error('백업 파일이 너무 큽니다.');
 try{
  const e=JSON.parse(text);
  if(e.format!=='interview-note-encrypted'||e.version!==1||typeof e.salt!=='string'||typeof e.iv!=='string'||typeof e.ciphertext!=='string')throw Error();
  const salt=decode(e.salt),iv=decode(e.iv);if(salt.length!==16||iv.length!==12)throw Error();
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},await key(password,salt),decode(e.ciphertext));
  return validateData(JSON.parse(new TextDecoder().decode(plain)));
 }catch{throw new Error('비밀번호가 다르거나 유효하지 않은 백업입니다. 기존 기록은 유지됩니다.');}
}
export function downloadFile(content:string,name:string,type='application/json'){
 const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

