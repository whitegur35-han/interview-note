/** Restore reading order without merging separate table columns or section headings. */
export interface TextBox {text:string;x:number;y:number;width:number;height:number}
export interface TextPage {width:number;height:number;boxes:TextBox[]}
const pageNumber=/^(?:[-–—]\s*)?(?:\d+\s*(?:\/\s*\d+|쪽|페이지)?|page\s+\d+(?:\s+of\s+\d+)?)(?:\s*[-–—])?$/i;
const section=/^(?:\d+[.)]\s*)?(?:창의적\s*체험활동|세부능력|특기사항|행동특성|종합의견|독서활동|교과학습|자율활동|진로활동|동아리활동|봉사활동|학년|과목|영역)(?:\s|$|[:：])/;
const signature=(s:string)=>s.replace(/\d+/g,'#').replace(/\s+/g,' ').trim();
function lines(page:TextPage):TextBox[]{
 const rows:TextBox[][]=[];
 for(const box of [...page.boxes].filter(b=>b.text.trim()).sort((a,b)=>a.y-b.y||a.x-b.x)){
  const row=rows.find(r=>Math.abs(r[0].y-box.y)<=Math.max(2,Math.min(r[0].height,box.height)*.35));
  if(row)row.push(box);else rows.push([box]);
 }
 return rows.flatMap(row=>{
  const result:TextBox[]=[];
  for(const box of row.sort((a,b)=>a.x-b.x)){
   const last=result.at(-1);const gap=last?box.x-(last.x+last.width):Infinity;
   if(last&&gap<Math.max(18,box.height*2)){
    last.text+=(gap>box.height*.18&&!/\s$/.test(last.text)?' ':'')+box.text;
    last.width=Math.max(last.width,box.x+box.width-last.x);
   }else result.push({...box});
  }
  return result;
 });
}
export function restorePdfText(pages:TextPage[]):string{
 const rows=pages.map(lines);const repeated=new Map<string,Set<number>>();
 rows.forEach((items,i)=>items.forEach(line=>{
  if(line.y<pages[i].height*.1||line.y>pages[i].height*.9){const key=signature(line.text);const seen=repeated.get(key)||new Set<number>();seen.add(i);repeated.set(key,seen);}
 }));
 const output:string[]=[];let previous:TextBox|undefined;let previousPage=-1;
 rows.forEach((items,index)=>{
  for(const line of items){
   const text=line.text.replace(/\s+/g,' ').trim();const edge=line.y<pages[index].height*.1||line.y>pages[index].height*.9;
   if(edge&&(pageNumber.test(text)||(line.y>pages[index].height*.9&&/^(?:발급|출력일|발행일|문서확인|진위확인|위변조)/.test(text))||(repeated.get(signature(text))?.size||0)>=2))continue;
   const continuation=previous&&Math.abs(previous.x-line.x)<Math.max(18,line.height*2)&&!section.test(text)&&!section.test(previous.text)&&!/[.!?。]$/.test(previous.text.trim())&&(previousPage!==index||line.y-previous.y<Math.max(previous.height,line.height)*2.2);
   if(continuation&&output.length)output[output.length-1]+=' '+text;else output.push(text);
   previous=line;previousPage=index;
  }
 });
 return output.join('\n').trim();
}
