interface Props {page:number;total:number;pageSize:number;onPage:(page:number)=>void;label?:string}
export default function Pagination({page,total,pageSize,onPage,label='목록'}:Props){
 const pages=Math.max(1,Math.ceil(total/pageSize));const current=Math.max(1,Math.min(page,pages));
 if(total<=pageSize)return null;
 return <nav className="pagination no-print" aria-label={`${label} 페이지`}>
  <button type="button" className="btn secondary" disabled={current===1} onClick={()=>onPage(current-1)} aria-label={`${label} 이전 페이지`}>← 이전</button>
  <span aria-live="polite">{current} / {pages} <small>· 총 {total}개</small></span>
  <button type="button" className="btn secondary" disabled={current===pages} onClick={()=>onPage(current+1)} aria-label={`${label} 다음 페이지`}>다음 →</button>
 </nav>;
}
