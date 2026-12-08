import ExcelJS from 'exceljs';
import type {AppData} from '../types';
import {registrationLabels,registrationKeys,validateRegistrations} from './registration';
const sheetName='학생등록';
export async function createRegistrationWorkbook(){
 const workbook=new ExcelJS.Workbook();const sheet=workbook.addWorksheet(sheetName,{views:[{state:'frozen',ySplit:1}]});
 sheet.columns=registrationLabels.map((header,i)=>({header,key:registrationKeys[i],width:i>=4?28:i===0?14:22}));
 sheet.getRow(1).font={name:'Arial',bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF244A81'}};sheet.getRow(1).height=26;
 for(let i=2;i<=101;i++){const row=sheet.getRow(i);row.font={name:'Arial',color:{argb:'FF285FD1'}};for(let c=1;c<=6;c++)row.getCell(c).numFmt='@';}
 sheet.autoFilter='A1:F101';
 const guide=workbook.addWorksheet('작성안내');guide.columns=[{width:28},{width:95}];guide.addRows([['학생 등록 양식','학생등록 시트의 2행부터 입력하세요. 예시는 이 안내 시트에만 있으며 등록되지 않습니다.'],['필수 항목','학번·이름·지원 대학·지원 학과. 한 행에 한 대학, 복수 지원은 같은 학번·이름으로 여러 행 입력.'],['날짜 형식','2026-12-20 14:30 형식. 날짜만 입력하면 00:00으로 등록. 미정이면 빈칸.'],['학번','앞자리 0을 유지하려면 텍스트 셀 형식을 유지하세요.'],['입력 제한','학생등록 시트, 최대 1,000행. 수식 대신 값을 입력하고 .xlsx로 저장하세요.'],['가상 예시','001 | 가상학생 | 가상대학교 | 환경공학과 | 2026-12-15 09:00 | 2026-12-20 14:30']]);guide.eachRow(row=>{row.font={name:'Arial',size:11};row.alignment={wrapText:true,vertical:'top'};row.height=34;});
 return workbook.xlsx.writeBuffer();
}
function dateText(value:unknown):string{
 if(value instanceof Date){if(!Number.isFinite(value.getTime()))throw Error('날짜를 확인하세요.');return value.toISOString().slice(0,16);}
 const text=String(value??'').trim();if(!text)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(text))return text+'T00:00';return text.replace(' ','T');
}
export async function parseRegistrationWorkbook(bytes:ArrayBuffer,data:AppData){
 if(bytes.byteLength>5*1024*1024)throw Error('5MB 이하 .xlsx 파일을 선택하세요.');
 const workbook=new ExcelJS.Workbook();try{await workbook.xlsx.load(bytes);}catch{throw Error('엑셀 파일을 읽지 못했습니다. 암호를 해제한 .xlsx 파일인지 확인하세요.');}
 const sheet=workbook.getWorksheet(sheetName);if(!sheet)throw Error('학생등록 시트가 없습니다. 내려받은 엑셀 양식을 사용하세요.');
 if(sheet.rowCount>1001)throw Error('최대 1,000행까지 등록할 수 있습니다.');
 for(let i=0;i<6;i++)if(sheet.getCell(1,i+1).text.trim()!==registrationLabels[i])throw Error('엑셀 양식의 열 제목을 변경하지 마세요.');
 const rows=[];
 for(let r=2;r<=sheet.rowCount;r++){
  const cells=Array.from({length:6},(_,i)=>sheet.getCell(r,i+1));if(cells.every(c=>c.value===null||c.text.trim()===''))continue;
  if(cells.some(c=>c.type===ExcelJS.ValueType.Formula||c.type===ExcelJS.ValueType.Error))throw Error(`${r}행: 수식·오류 셀 대신 값을 입력하세요.`);
  rows.push(Object.fromEntries(registrationKeys.map((k,i)=>[k,i>=4?dateText(cells[i].value):cells[i].text.trim()])));
 }
 return validateRegistrations(rows,data);
}
