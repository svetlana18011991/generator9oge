(()=>{
const $=id=>document.getElementById(id);
const controls=()=>[...document.querySelectorAll('input,select')].filter(e=>['number','checkbox','radio','select-one','range'].includes(e.type)&&!e.closest('#passwordGate,#output-section')&&e.id!=='oge-active-variant');
const read=e=>/checkbox|radio/.test(e.type)?+e.checked:e.value;
let defaults;
const whenReady=async()=>{for(let i=0;i<600;i++){if(document.querySelector('.oge-fast-btn:not(:disabled)'))return;await new Promise(r=>setTimeout(r,100))}throw Error('Не загрузились все задания')};
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function run(n,fn){
 const orig=Math.random;
 Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
 try{return fn()}finally{Math.random=orig}
}
const digest=()=>{let h=2166136261;for(const b of window.ogeVariantSnapshot)for(const t of b.tasks){const str=JSON.stringify([b.tid,t.text,t.displayText,t.answer,t.examNumber,t.__ogeScenarioMeta?.groupId]);for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619)}return h>>>0};
let recipe;
window.ogeStartBatch=(full,count)=>{
 const changes=[];
 controls().forEach((el,i)=>{if(read(el)!==defaults?.[i])changes.push([i,read(el)])});
 recipe={full,count,changes,custom:!!window.ogeScenarioFiltersCustomized,seeds:[],edits:[]};
};
window.ogeDraw=(opts)=>{const n=seed();recipe.seeds.push(n);run(n,()=>generateVariant(opts))};
const replace=window.replaceOgeVariantTask;
window.replaceOgeVariantTask=(b,i,m='inside')=>{let n=seed();run(n,()=>replace(b,i,m));recipe?.edits.push([window.ogeActiveVariantIndex||0,b,i,m,n])};
async function zip(data,unpack=false){
 const stream=new Blob([data]).stream().pipeThrough(unpack?new DecompressionStream('deflate'):new CompressionStream('deflate'));
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
window.ogeLink=async()=>{
 try{
 if(!recipe||!window.ogeVariantSnapshot)throw Error('Сначала создайте вариант');
 const index=window.ogeActiveVariantIndex||0;
 const obj={...recipe,index,hash:digest(),until:Date.now()+1814400000};
 const bytes=await zip(JSON.stringify(obj));
 if(bytes.length>8000)throw Error('Слишком большая выборка. Скачайте интерактивный файл.');
 const url=new URL('v.html',location.href);
 url.hash=(window.ogeVersion||'preview')+'.'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const box=$('oge-linkbox'), field=$('oge-url');
 field.value=url.href;
 $('oge-note').textContent='Ссылка на этот интерактивный вариант · 21 день';
 let actions=$('oge-link-actions');
 if(!actions){
  actions=document.createElement('div');actions.id='oge-link-actions';
  actions.style.cssText='display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:14px';
  const copy=document.createElement('button');copy.type='button';copy.className='btn-dl btn-html';copy.textContent='Скопировать ссылку';
  const open=document.createElement('a');open.id='oge-link-open';open.target='_blank';open.rel='noopener noreferrer';open.textContent='Проверить в новой вкладке';open.style.cssText='color:inherit;text-decoration:underline;font-weight:600';
  const close=document.createElement('button');close.type='button';close.className='btn-dl btn-pdf';close.textContent='Закрыть';close.onclick=()=>box.close();
  const status=document.createElement('div');status.id='oge-link-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style.cssText='font-size:13px;margin-top:10px';
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(field.value);status.textContent='Ссылка скопирована.'}
   catch{field.focus();field.select();let ok=false;try{ok=document.execCommand('copy')}catch{} status.textContent=ok?'Ссылка скопирована.':'Выделите ссылку и нажмите Ctrl+C.'}
  };
  actions.append(copy,open,close);box.querySelector('p')?.remove();box.append(actions,status);
 }
 $('oge-link-open').href=url.href;$('oge-link-status').textContent='Отправьте ссылку ученику или откройте её для проверки.';
 if(!box.open)box.showModal();
 field.select();
 }catch(e){alert(e.message)}
};
async function replay(token){
 if(token.length>12000)throw Error('Некорректная ссылка');
 const a=JSON.parse(new TextDecoder().decode(await zip(Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)),true)));
 if(!(a.until>Date.now()))throw Error('Срок ссылки истёк. Попросите учителя создать новую.');
 if(!Number.isInteger(a.count)||a.count<1||a.count>40||!Number.isInteger(a.index)||a.index<0||a.index>=a.count||a.edits.length>500)throw Error('Проверьте ссылку');
 const c=controls();
 for(const [i,v] of a.changes){
 const el=c[i];if(!Number.isInteger(i)||!el)throw Error('Настройки изменились');
 if(/checkbox|radio/.test(el.type))el.checked=!!v;
 else if(el.type==='select-one'){if([...el.options].some(o=>o.value===v))el.value=v}
 else if(Number.isFinite(+v)&&+v>=0&&+v<=10000)el.value=String(+v);
 }
 window.ogeScenarioFiltersCustomized=!!a.custom;
 window.ogeGenerationMode=a.full?'full':'manual';
 const usageCounts=new Map(),fullPrototypeDecks=a.full?new Map():null;
 window.ogeVariantBatch=[];window.ogeActiveVariantIndex=0;
 for(let i=0;i<a.count;i++){
 run(a.seeds[i],()=>generateVariant({silent:true,usageCounts,autoFull:!!a.full,fullPrototypeDecks}));
 window.ogeVariantBatch.push(ogeBuildBatchEntry());ogeRecordUsage(window.ogeVariantSnapshot,usageCounts)
 }
 for(const [k,b,i,m,n] of a.edits){ogeSelectVariant(k);run(n,()=>replace(b,i,m))}
 // The last generated variant is already current; do not generate it twice.
 if(a.edits.length || a.index!==a.count-1)ogeSelectVariant(a.index);
 window.ogeActiveVariantIndex=a.index;
 if(digest()!==a.hash)ogeSelectVariant(a.index);
 if(digest()!==a.hash)throw Error('Не удалось восстановить именно этот вариант. Попросите учителя прислать файл.');
 studentStatus('Подготавливаем формулы и чертежи…');
 const blob=await ogePrepareStudentHTML(true);
 if(!blob)throw Error('Не удалось открыть задания');
 const html=await blob.text();
 document.open();document.write(html);document.close();
}
// Do not display the teacher's access menu during a student's link recovery.
function studentStatus(message){
 document.documentElement.classList.add('oge-student-opening');
 let status=$('oge-student-status');
 if(!status){
  status=document.createElement('div');status.id='oge-student-status';status.setAttribute('role','status');
  status.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#061827;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:600 19px/1.5 Arial,sans-serif';
  document.body.appendChild(status);
 }
 status.textContent=message;
}
let studentJob=false, lastStudentToken='';
async function openStudent(){
 const token=location.hash.slice(9);
 if(!location.hash.startsWith('#student=')||studentJob||token===lastStudentToken)return;
 studentJob=true;lastStudentToken=token;
 studentStatus('Открываем задания…');
 try{
  await whenReady();
  studentStatus('Восстанавливаем ваш вариант…');
  await replay(token);
 }catch(e){
  console.error('Ученическая ссылка:',e);
  const reason=typeof e?.message==='string'?e.message:'';
  const understandable=/^(Срок ссылки|Не удалось восстановить|Некорректная ссылка|Проверьте ссылку|Настройки изменились|Не загрузились все задания|Не удалось открыть задания)/.test(reason);
  studentStatus(understandable?reason:'Не удалось загрузить вариант. Обновите страницу или попросите учителя прислать файл.');
  studentJob=false;
 }
}
function initialStudent(){
 // Give all synchronous DOMContentLoaded initializers time to finish.
 if(location.hash.startsWith('#student='))setTimeout(openStudent,0);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialStudent,{once:true});
else initialStudent();
window.addEventListener('hashchange',openStudent);
window.addEventListener('load',async()=>{
 if(location.hash.startsWith('#student=')){if(!studentJob)openStudent();return;}
 try{await whenReady();defaults=controls().map(read)}catch(e){console.error(e)}
});
})();
