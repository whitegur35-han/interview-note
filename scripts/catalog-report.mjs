import {readFile,writeFile} from 'node:fs/promises';
const read=async name=>JSON.parse((await readFile(`src/data/${name}.json`,'utf8')).replace(/^\uFEFF/,''));
const files=await read('reference-files');
const refs=[...await read('catalog-text'),...await read('catalog-scans')];
const cell=value=>String(value).replaceAll('|','\\|').replaceAll('\n',' ');
const rows=files.map(file=>{
 const items=refs.filter(ref=>ref.fileName===file.fileName);
 const pages=new Set(items.flatMap(ref=>ref.pages));
 if(!items.length)throw Error(`Missing catalog: ${file.fileName}`);
 for(const item of items)if(item.pages.some(p=>p<1||p>file.pageCount))throw Error(`Invalid page: ${item.id}`);
 return `| ${cell(file.fileName)} | ${file.pageCount} | ${file.scannedWorkbook?'스캔·선택 페이지 OCR':'텍스트층 추출 + 선택 페이지 이미지 대조'} | ${items.length} | ${pages.size} |`;
});
const report=`# PDF 참고자료 분석과 질문 생성 연결

사용자가 제공한 PDF 6개, 총 ${files.reduce((n,f)=>n+f.pageCount,0).toLocaleString('ko-KR')}쪽을 조사해 대학·계열·면접 유형별 **${refs.length}개 분석 요약**을 연결했습니다. 이 문서는 분석 목록이며 원본 전체의 전사본이 아닙니다.

## 분석 범위

| 파일 | 전체 PDF 쪽수 | 처리 방식 | 연결 요약 수 | 요약이 인용하는 서로 다른 쪽수 |
|---|---:|---|---:|---:|
${rows.join('\n')}

- 텍스트층이 있는 4권은 페이지별 텍스트를 로컬에서 추출하고 목차·대학별 내용·질문 경향을 검토했습니다. 스캔 워크북 2권은 선택한 본문 페이지를 로컬 OCR 및 이미지로 확인했습니다.
- **1,677쪽 전체의 표·수식·모든 문제와 정답을 완독·교정했다는 뜻은 아닙니다.** 앱에서 사용하는 요약의 근거 페이지를 표시하며, 스캔 미선택 페이지와 이미지 속 수식·도표 전체의 내용은 검색 대상에 포함하지 않습니다.
- 페이지는 표지를 포함하여 PDF 파일의 첫 페이지를 1로 센 번호입니다. 책에 인쇄된 쪽수와 다를 수 있습니다.
- 대학별 기출, 면접 후기, 전형 안내, 교육청 창작 연습을 구분했습니다. 파일명 연도와 본문 연도가 다르면 요약에 차이를 명시했습니다. 현재 모집요강이나 일정의 정확성을 외부 검증한 자료가 아닙니다.
- 원본 PDF·전체 추출문·OCR 작업물·학생 사례의 답변·성적·합불은 공개 저장소에 넣지 않았습니다. 공개 목록에는 비개인 교육적 요약만 포함합니다.

## 실제 연결 방식

사용자가 대학·학과·본질문 수 입력 → 대학 별칭·계열·학과·유형을 기준으로 관련 요약 최대 3개 자동 선택 → 전송 확인 후 Gemini 요청 → 정확한 본질문 개수와 내부 참조 ID 검증 → 질문지 세트 저장 → 모의면접 또는 인쇄. 최신 사용자 요청으로 자료 선택 UI와 질문지의 파일명·페이지 표시는 제거했습니다. 내부 요약과 근거 페이지 및 저장 사본은 분석 검수용으로 유지합니다.

대학·학과에 맞는 자료가 없으면 공통 자료 또는 일반 예상 질문을 사용하고 다른 대학이나 무관한 학과의 후기로 대체하지 않습니다. 자동 참고자료가 있으면 각 생성 질문은 내부적으로 적어도 하나의 해당 자료 ID를 포함해야 합니다. 이것은 **출처 연결의 형식 검증**이며 모델 답변 내용의 사실성을 자동으로 보증하지 않습니다. 교사가 질문의 적절성을 검토해야 합니다. 무료 Gemini 실호출 검증과 모의 응답을 통한 연결 검증은 별도로 기록합니다.

## 대학·계열·유형별 연결 목록

| 대학 | 계열 | 면접 유형 | 자료 성격·범위 | 파일명 | PDF 페이지 |
|---|---|---|---|---|---|
${[...refs].sort((a,b)=>a.university.localeCompare(b.university,'ko')||a.interviewType.localeCompare(b.interviewType)).map(r=>`| ${cell(r.university)} | ${cell(r.field)} | ${cell(r.interviewType)} | ${cell(r.kind)} · ${cell(r.department)} | ${cell(r.fileName)} | ${r.pages.join(', ')} |`).join('\n')}

목록은 node scripts/catalog-report.mjs 명령으로 분석 JSON에서 다시 만들 수 있습니다. 원본 PDF를 자동 분석하거나 요약을 새로 생성하는 스크립트는 아닙니다.
`;
await writeFile('docs/reference-catalog.md',report);
console.log(`${refs.length} references from ${files.length} PDFs; report updated.`);
