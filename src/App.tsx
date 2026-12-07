import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,Check,ChevronRight,ClipboardList,GraduationCap,LayoutDashboard,MessageCircle,Settings as SettingsIcon,ShieldCheck,Sparkles,Users,NotebookPen,ArrowRight} from 'lucide-react';
import type {AppData} from './types';
import {emptyData} from './types';
import {loadData,saveData,clearData,validateData} from './lib/storage';
import {demoData} from './lib/demo';
import Settings from './components/Settings';
const Students=lazy(()=>import('./components/Students'));
const Schedule=lazy(()=>import('./components/Schedule'));
const Practice=lazy(()=>import('./components/Practice'));
const Generator=lazy(()=>import('./components/Generator'));
type Page='students'|'home'|'schedule'|'generator'|'practice'|'settings';
const pages=[{id:'home',label:'한눈에 보기',icon:LayoutDashboard},{id:'students',label:'학생 관리',icon:Users},{id:'schedule',label:'면접 일정',icon:CalendarDays},{id:'generator',label:'질문 만들기',icon:Sparkles},{id:'practice',label:'모의면접',icon:MessageCircle},{id:'settings',label:'내 작업 공간',icon:SettingsIcon}] as const;
const dateLabel=(value:string)=>new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
export default function App(){
 const [page,setPageState]=useState<Page>('home'),[demo,setDemo]=useState(false),[data,setData]=useState<AppData>(emptyData),[loading,setLoading]=useState(true);
 const [apiKey,setApiKey]=useState(''),[saveStatus,setSaveStatus]=useState(''),[error,setError]=useState(''),[storageReady,setStorageReady]=useState(false);
 const [practiceSetId,setPracticeSetId]=useState('');
 const [settingsSection,setSettingsSection]=useState<'ai'|'backup'|'delete'>('ai');
 const [practiceId,setPracticeId]=useState('');const [dirty,setDirty]=useState(false);
 function setPage(next:Page){if(next===page)return;if(dirty&&!window.confirm('저장하지 않은 변경이 있습니다. 저장하지 않고 이동할까요?'))return;setDirty(false);if(next==='settings')setSettingsSection('ai');setPageState(next);window.scrollTo(0,0);}
 useEffect(()=>{if(!dirty)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const queue=useRef(Promise.resolve());const mode=useRef(demo);
 useEffect(()=>{let active=true;mode.current=demo;setLoading(true);setStorageReady(false);setData(emptyData());setError('');setSaveStatus('');
 void queue.current.then(()=>loadData(demo)).then(d=>{if(active){setData(d);setStorageReady(true);setLoading(false);setSaveStatus('이 브라우저에 저장됩니다');}}).catch(()=>{if(active){setError('브라우저 저장소를 열 수 없습니다. 저장 공간이나 브라우저 설정을 확인하세요.');setLoading(false);}});
 return ()=>{active=false;};},[demo]);
 function change(next:AppData){try{const valid=validateData(next);setData(valid);setSaveStatus('저장 중…');const target=demo;queue.current=queue.current.then(()=>saveData(valid,target)).then(()=>{if(mode.current===target)setSaveStatus('브라우저에 저장됨');}).catch(()=>{setSaveStatus('저장 실패');setError('저장하지 못했습니다. 화면을 닫기 전에 백업하고 저장 공간을 확인하세요.');});}catch(e){setError((e as Error).message||'기록을 확인하세요.');}}
 async function clear(){const target=demo;setLoading(true);const operation=queue.current.then(()=>clearData(target));queue.current=operation.catch(()=>{});try{await operation;if(mode.current===target){setData(emptyData());setSaveStatus('기록이 삭제되었습니다');}}finally{setLoading(false);}}
 async function switchMode(){if(loading)return;if(dirty&&!window.confirm('저장하지 않은 변경이 있습니다. 작업 공간을 전환할까요?'))return;setDirty(false);setLoading(true);setApiKey('');setPageState('home');try{await queue.current;if(!demo){const current=await loadData(true);if(!current.students.length)await saveData(demoData(),true);}setDemo(!demo);}catch(e){setLoading(false);throw e;}}
 const active=data.applications.filter(a=>a.stage!=='불합격');
 const upcoming=active.filter(a=>new Date(a.date).getTime()>=Date.now()).sort((a,b)=>a.date.localeCompare(b.date));
 const practices=data.practices.filter(p=>p.status==='준비').sort((a,b)=>a.date.localeCompare(b.date));
 return <div className="app-shell">
 <a className="skip-link" href="#main">본문으로 이동</a>
 <aside className="sidebar no-print"><a className="brand" href="#home" onClick={()=>setPage('home')}><span className="brand-icon"><NotebookPen size={24}/></span><span>면접노트<small>INTERVIEW NOTE</small></span></a>
 <div className="workspace-label">TEACHER WORKSPACE</div>
 <nav aria-label="주 메뉴">{pages.map(({id,label,icon:Icon})=><button key={id} className={'nav-item '+(page===id?'active':'')} aria-current={page===id?'page':undefined} onClick={()=>setPage(id)}><Icon size={19}/><span>{label}</span>{page===id&&<ChevronRight size={15}/>}</button>)}</nav>
 <div className="sidebar-footer"><span className="avatar">T</span><span>선생님의 면접노트<small>로그인 없는 개인 작업 공간</small></span></div>
 </aside>
 <div className="main-shell"><header className="topbar no-print"><div className="breadcrumb">나의 교실 <ChevronRight size={14}/> <strong>{pages.find(p=>p.id===page)?.label}</strong></div><div className="topbar-actions"><span className="save-state"><span className="status-dot"/>{saveStatus}</span><button className="btn secondary compact" disabled={loading} onClick={()=>void switchMode().catch(()=>setError('작업 공간을 전환하지 못했습니다.'))}>{demo?'내 기록으로 돌아가기':'가상 자료 체험'}</button></div></header>
 <main id="main" tabIndex={-1}>
 {demo&&<div className="demo-banner no-print"><Sparkles size={17}/><span><strong>가상 자료 체험 중</strong> · 실제 학생·대학·기출이 아닙니다. 내 기록과 별도로 저장됩니다.</span></div>}
 {error&&<div className="alert error" role="alert">{error}<button className="btn ghost" onClick={()=>setError('')}>닫기</button></div>}
 {loading?<div className="empty-state">기록을 불러오는 중입니다…</div>:!storageReady?<div className="empty-state">저장소 연결을 확인한 뒤 새로고침하세요. 기록 보호를 위해 편집을 중단했습니다.</div>:<Suspense fallback={<div className="empty-state">화면을 준비하고 있습니다…</div>}>
 {page==='home'&&<>
 <div className="page-heading"><div><p className="eyebrow">EVERY STEP COUNTS</p><h1>면접까지, 한 걸음씩.</h1><p className="muted">일정부터 마지막 연습까지, 우리 반의 준비를 함께 살펴보세요.</p></div><div className="today-label">{new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(new Date())}</div></div>
 <section className="hero-card"><div className="hero-copy"><span className="hero-tag"><span/> 차근차근 쌓이는 자신감</span><h2>좋은 질문 하나가<br/>다음 답변을 바꿉니다.</h2><p>학생의 경험을 질문으로 연결하고,<br/>연습의 변화를 기록해 보세요.</p><button className="btn light" onClick={()=>setPage('generator')}>질문지 만들기 <ArrowRight size={17}/></button></div><div className="hero-art" aria-hidden="true"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-card art-back"><span/><span/><span/></div><div className="art-card art-front"><div className="art-cap"><GraduationCap size={30}/></div><div className="art-line long"/><div className="art-line"/><div className="art-check"><Check size={16}/> MY NEXT STEP</div></div><div className="art-spark">✦</div><div className="art-dot"/></div></section>
 <div className="stat-grid"><Stat label="함께 준비하는 학생" value={data.students.length} unit="명" icon={<Users size={21}/>} tone="teal"/><Stat label="다가오는 면접" value={upcoming.length} unit="건" icon={<CalendarDays size={21}/>} tone="blue"/><Stat label="만들어 둔 질문지" value={data.questionSets.length} unit="개" icon={<ClipboardList size={21}/>} tone="amber"/><Stat label="예정된 모의면접" value={practices.length} unit="회" icon={<MessageCircle size={21}/>} tone="violet"/></div>
 <div className="dashboard-grid"><section className="panel upcoming-panel"><div className="section-heading"><div><p className="eyebrow">UP NEXT</p><h2>다가오는 면접</h2></div><button className="text-link" onClick={()=>setPage('schedule')}>전체 일정 <ArrowUpRight size={16}/></button></div>
 {upcoming.length?upcoming.slice(0,4).map(a=>{const d=new Date(a.date);return <button className="upcoming-row" key={a.id} onClick={()=>setPage('schedule')}><span className="date-tile"><small>{d.getMonth()+1}월</small><strong>{d.getDate()}</strong></span><span className="upcoming-details"><strong>{data.students.find(s=>s.id===a.studentId)?.name} <span className="university">{a.university}</span></strong><span>{a.department} · {a.date.slice(11,16)} · {a.location||'장소 미정'}</span></span><span className={'badge '+(a.stage==='합격'?'success':'')}>{a.stage==='합격'?'면접 준비':'발표 확인'}</span><ChevronRight size={16}/></button>}):<div className="empty-state"><CalendarDays size={32}/><h3>첫 면접 일정을 등록해 보세요</h3><p>학생과 지원 대학을 연결하면 준비가 한눈에 보여요.</p><button className="btn primary" onClick={()=>setPage('schedule')}>학생과 일정 등록</button></div>}
 </section><section className="panel practice-panel"><div className="section-heading"><div><p className="eyebrow">PRACTICE MAKES PROGRESS</p><h2>다음 연습</h2></div><MessageCircle size={22}/></div>
 {practices.length?practices.slice(0,2).map(p=><div className="practice-preview" key={p.id}><span className="badge">모의면접</span><h3>{data.students.find(s=>s.id===p.studentId)?.name}</h3><p>{p.date?dateLabel(p.date):'일정 미정'}</p><p className="practice-task line-clamp">{p.nextTask||'답변을 듣고 다음 연습을 기록해 보세요.'}</p><button className="text-link" onClick={()=>{setPracticeId(p.id);setPage('practice');}}>연습 기록 열기 <ArrowRight size={16}/></button></div>):<div className="empty-state"><p>짧은 연습도 좋은 시작이에요.</p><button className="btn secondary" onClick={()=>setPage('practice')}>모의면접 준비하기</button></div>}
 </section></div>
 <div className="local-note"><ShieldCheck size={20}/><div><strong>이곳의 기록은 이 브라우저에 저장돼요.</strong><p>다른 기기로 옮기거나 브라우저를 정리하기 전, 내 작업 공간에서 백업하세요.</p></div><button className="text-link" onClick={()=>{setPage('settings');setSettingsSection('backup');}}>백업하기 <ArrowUpRight size={16}/></button></div>
 </>}
 {page==='students'&&<Students data={data} onChange={change} onDirtyChange={setDirty}/>}
 {page==='schedule'&&<Schedule data={data} onChange={change} onStudents={()=>setPage('students')} onDirtyChange={setDirty} onPractice={id=>{setPracticeId(id);setPage('practice');}}/>}
 {page==='generator'&&<Generator data={data} onChange={change} apiKey={apiKey} demo={demo} onPractice={id=>{setPracticeSetId(id);setPage('practice');}}/>}
 {page==='practice'&&<Practice data={data} onChange={change} initialPracticeId={practiceId} onInitialPracticeConsumed={()=>setPracticeId('')} onDirtyChange={setDirty} initialQuestionSetId={practiceSetId} onInitialSetConsumed={()=>setPracticeSetId('')}/>}
 {page==='settings'&&<Settings initialSection={settingsSection} data={data} onRestore={change} onClear={clear} apiKey={apiKey} setApiKey={setApiKey} demo={demo}/>}
 </Suspense>}
 </main><footer className="main-footer no-print"><span>면접노트</span><span>학생의 다음 걸음을 함께 준비합니다.</span></footer></div></div>;
}
function Stat({label,value,unit,icon,tone}:{label:string;value:number;unit:string;icon:React.ReactNode;tone:string}){return <div className="stat-card"><div><p>{label}</p><strong>{value}<small>{unit}</small></strong></div><span className={'stat-icon '+tone}>{icon}</span></div>;}
