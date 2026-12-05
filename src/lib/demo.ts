import type {AppData} from '../types';
export function demoData():AppData{
 const date=(days:number,hour:string)=>{const d=new Date();d.setDate(d.getDate()+days);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+'T'+hour;};
 return {
 version:1,
 students:[{id:'s1',name:'가상 김하늘',number:'01',note:'환경과 데이터의 연결에 관심이 있는 가상 학생'},{id:'s2',name:'가상 이도윤',number:'02',note:'교육과 심리 분야 탐색'},{id:'s3',name:'가상 박서연',number:'03',note:'생명과학 탐구 동아리'}],
 applications:[
 {id:'a1',studentId:'s1',university:'가상 한빛대학교',department:'환경공학과',admission:'학생부종합',date:date(2,'10:00'),endTime:'10:30',location:'미래관 201호',types:['학생부'],stage:'합격',note:'탐구에서 맡은 역할과 실험의 한계를 다시 정리하기'},
 {id:'a2',studentId:'s2',university:'가상 새봄대학교',department:'교육학과',admission:'미래인재',date:date(4,'14:00'),endTime:'14:30',location:'교육관',types:['제시문','인적성'],stage:'미확인',note:'발표일 확인 필요'},
 {id:'a3',studentId:'s3',university:'가상 푸른대학교',department:'생명과학과',admission:'탐구인재',date:date(6,'09:30'),endTime:'10:00',location:'과학관',types:['학생부'],stage:'합격',note:''}
 ],
 references:[{id:'r1',university:'가상 한빛대학교',department:'환경공학과',year:'2026',kind:'가상 면접 후기',source:'앱 체험용 창작 자료 · 실제 기출 아님',text:'탐구 동기와 실험에서 통제한 변인, 결과의 한계 및 후속 탐구 계획을 묻는 가상 면접 자료입니다.'}],
 questionSets:[{id:'q1',studentId:'s1',applicationId:'a1',title:'환경 탐구를 깊이 있게 말하기',type:'학생부',createdAt:new Date().toISOString(),mode:'demo',passage:'',questions:[
 {id:'qq1',text:'수질 탐구에서 비교할 조건을 어떻게 정했나요?',followUp:'다른 조건이 결과에 영향을 주지 않았다는 것은 어떻게 확인했나요?',intent:'실험 설계와 변인 통제 이해',evidence:'가상 활동: 교내 수질 비교 탐구',sourceIds:['r1'],sampleAnswer:'탐구 목적, 비교 조건, 통제 방법, 한계 순으로 본인의 경험을 설명합니다.',rubric:'구체적 근거와 한계 인식'},
 {id:'qq2',text:'탐구 결과가 예상과 달랐을 때 어떻게 해석했나요?',followUp:'다시 실험한다면 무엇을 바꾸겠나요?',intent:'문제 해결과 성찰',evidence:'가상 활동: 결과 해석 및 후속 실험 계획',sourceIds:['r1'],sampleAnswer:'예상과 차이를 밝히고 가능한 원인을 근거와 함께 설명합니다.',rubric:'근거 기반 추론'}
 ]}],
 practices:[{id:'p1',studentId:'s1',applicationId:'a1',questionSetId:'q1',date:date(1,'15:30'),status:'준비',answers:{},feedback:{},strengths:'',improvements:'',nextTask:'탐구 과정을 1분으로 설명해 보기'}]
 };
}

