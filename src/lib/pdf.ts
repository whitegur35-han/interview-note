import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import type { RenderTask } from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker } from 'tesseract.js';
import {restorePdfText,type TextPage} from './pdfText';

GlobalWorkerOptions.workerSrc = pdfWorker;
export interface PdfProgress {page: number; total: number; progress: number; status: string}
const aborted = () => new DOMException('취소됨', 'AbortError');
function withAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const cancel = () => reject(aborted());
    if (signal.aborted) cancel(); else signal.addEventListener('abort', cancel, {once: true});
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
  });
}

/** File bytes and rendered pages stay in memory. Only local bundled engine assets are fetched. */
export async function extractPdf(file: File, onProgress: (progress: PdfProgress) => void, signal: AbortSignal): Promise<string> {
  if (file.size > 25 * 1024 * 1024) throw new Error('PDF는 25MB 이하로 나누어 불러와 주세요.');
  if (!file.name.toLowerCase().endsWith('.pdf')) throw new Error('PDF 파일만 읽을 수 있습니다.');
  if (signal.aborted) throw aborted();
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (signal.aborted) throw aborted();
  const task = getDocument({data: bytes, useSystemFonts: true});
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let renderTask: RenderTask | undefined;
  // A cancellation destroys PDF processing and the OCR worker; there is no file upload.
  const cancel = () => { renderTask?.cancel(); void task.destroy().catch(() => undefined); if (worker) void worker.terminate().catch(() => undefined); };
  signal.addEventListener('abort', cancel, {once: true});
  let currentPage = 0;
  let pageCount = 0;
  try {
    const pdf = await withAbort(task.promise, signal);
    pageCount = pdf.numPages;
    if (pageCount > 40) throw new Error('한 번에 40쪽까지 읽을 수 있습니다. PDF를 나누어 주세요.');
    const parts: TextPage[] = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      if (signal.aborted) throw aborted();
      currentPage = index;
      onProgress({page: index, total: pageCount, progress: 0, status: '페이지 읽는 중'});
      const page = await withAbort(pdf.getPage(index), signal);
      const content = await withAbort(page.getTextContent(), signal);
      const dimensions=page.getViewport({scale:1});
      let boxes=content.items.flatMap(item=>'str' in item?[{text:item.str,x:item.transform[4],y:dimensions.height-item.transform[5],width:item.width,height:Math.abs(item.height)||10}]:[]);
      let text = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      if (text.replace(/\s/g, '').length < 20) {
        if (!worker) {
          const base = new URL(import.meta.env.BASE_URL, window.location.href).href;
          const pendingWorker = createWorker('kor+eng', 1, {
            workerPath: `${base}ocr/worker.min.js`, corePath: `${base}ocr/core`, langPath: `${base}ocr/lang`,
            cacheMethod: 'none', workerBlobURL: false,
            logger: progress => onProgress({page: currentPage, total: pageCount, progress: progress.progress || 0, status: progress.status === 'recognizing text' ? '한국어·영어 글자 인식 중' : 'OCR 엔진 준비 중'}),
          }).then(async created => {
            if (signal.aborted) {await created.terminate(); throw aborted();}
            return created;
          });
          worker = await withAbort(pendingWorker, signal);
        }
        if (signal.aborted) throw aborted();
        const viewport = page.getViewport({scale: 1.8});
        const scale = Math.min(1.8, 2200 / Math.max(viewport.width / 1.8, viewport.height / 1.8));
        const limited = page.getViewport({scale});
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(limited.width); canvas.height = Math.ceil(limited.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('이 브라우저에서 PDF 이미지를 처리할 수 없습니다.');
        renderTask = page.render({canvasContext: context, canvas, viewport: limited});
        await withAbort(renderTask.promise, signal);
        renderTask = undefined;
        const result = await withAbort(worker.recognize(canvas, {}, {blocks:true,text:true}), signal);
        text = result.data.text.trim();
        boxes=(result.data.blocks||[]).flatMap(block=>block.paragraphs.flatMap(paragraph=>paragraph.lines.map(line=>({text:line.text,x:line.bbox.x0/scale,y:line.bbox.y0/scale,width:(line.bbox.x1-line.bbox.x0)/scale,height:(line.bbox.y1-line.bbox.y0)/scale}))));
        if(!boxes.length&&text)boxes=text.split(/\n/).map((text,i)=>({text,x:0,y:20+i*14,width:dimensions.width,height:12}));
        canvas.width = 0; canvas.height = 0;
      }
      if (signal.aborted) throw aborted();
      parts.push({width:dimensions.width,height:dimensions.height,boxes});
      onProgress({page: index, total: pageCount, progress: 1, status: '페이지 완료'});
      page.cleanup();
    }
    return restorePdfText(parts);
  } catch (error) {
    if (signal.aborted) throw aborted();
    if (error instanceof Error && error.name === 'PasswordException') throw new Error('암호가 걸린 PDF입니다. 암호를 해제한 사본을 사용해 주세요.');
    if (error instanceof Error && error.name === 'InvalidPDFException') throw new Error('손상되었거나 읽을 수 없는 PDF입니다. 다른 사본을 사용해 주세요.');
    if (error instanceof Error && /40쪽|브라우저/.test(error.message)) throw error;
    throw new Error('PDF 또는 OCR 엔진을 읽지 못했습니다. 파일 상태와 연결을 확인하거나 텍스트를 직접 입력해 주세요.');
  } finally {
    signal.removeEventListener('abort', cancel);
    if (worker) await worker.terminate().catch(() => undefined);
    await task.destroy().catch(() => undefined);
  }
}
