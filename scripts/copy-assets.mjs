import {mkdir,cp,readdir,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const root=resolve('public/ocr');await mkdir(root,{recursive:true});
await copyFile('node_modules/tesseract.js/dist/worker.min.js',join(root,'worker.min.js'));
await cp('node_modules/tesseract.js-core',join(root,'core'),{recursive:true});
await mkdir(join(root,'lang'),{recursive:true});
for(const lang of ['kor','eng']){
 const base=resolve('node_modules/@tesseract.js-data',lang);
 async function find(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory()){const f=await find(p);if(f)return f;}else if(e.name===lang+'.traineddata.gz')return p;}}
 const source=await find(base);if(!source)throw Error('Missing OCR language '+lang);
 await copyFile(source,join(root,'lang',lang+'.traineddata.gz'));
}
console.log('Local OCR assets ready (kor + eng).');

