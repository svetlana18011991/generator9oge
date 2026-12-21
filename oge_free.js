(function ogeFree() {
  'use strict';
  const $=id=>document.getElementById(id);
  const paper=$('freePaper'),tasks=$('freeTasks'),results=$('freeResults'),answers=$('freeAnswers'),answerList=$('answerList'),dialog=$('freeCheckDialog');
  const generate=$('generateFree'),another=$('generateAnother'),interactive=$('topInteractive'),checkBtn=$('checkFree'),pdfBtns=[$('topPrint'),$('bottomPrint')],keysBtn=$('printKeys'),modes=[...document.querySelectorAll('[name="freeMode"]')];
  const status=$('variantStatus'),error=$('freeError'),timer=$('solveTimer');
  const cache=new Map(), lastByMode=new Map();
  const topics=['','Практическая задача','Практическая задача','Практическая задача','Практическая задача','Практическая задача','Дроби и степени','Координатная прямая','Степени и корни','Уравнения','Вероятность','Графики функций','Расчёты по формулам','Неравенства','Прогрессии','Треугольники','Окружность','Четырёхугольники','Фигуры на клетчатой бумаге','Геометрические утверждения'];
  let selected=[], scenario=null, busy=false, checkMode='final', variantMode='full', signature='', serial=0, started=0, elapsed=0, ticking=0;
  const mode=()=>modes.find(e=>e.checked)?.value||'full';
  const range=m=>m==='first'?[1,19]:m==='second'?[20,25]:[1,25];
  const label=m=>m==='first'?'Первая часть (1–19)':m==='second'?'Вторая часть (20–25)':'Полный вариант (1–25)';
  const rand=list=>list[Math.floor(Math.random()*list.length)];
  function setError(msg=''){error.textContent=msg;error.hidden=!msg;}
  function setBusy(value){busy=value;for(const btn of [generate,another,interactive,...pdfBtns,keysBtn,checkBtn,$('changeFreeCheck'),...modes])btn.disabled=value;}
  function mathHTML(value){return String(value??'').replace(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$[^$]*\$)/g,m=>m.replace(/</g,'&lt;').replace(/>/g,'&gt;'));}
  function clearTypeset(root){try{window.MathJax?.typesetClear?.([root]);}catch(e){}}
  async function typeset(root){if(window.MathJax?.startup?.promise)await MathJax.startup.promise;if(typeof window.MathJax?.typesetPromise!=='function')throw Error('Не загрузились математические формулы. Обновите страницу.');await MathJax.typesetPromise([root]);if(root.querySelector('mjx-merror'))throw Error('Некоторые математические формулы не отобразились.');}
  function normalize(value){const s=String(value??'').trim().replace(/\u2212/g,'-').replace(/,/g,'.');return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&Number.isFinite(Number(s))?Number(s):s;}
  function matching(input,correct){return String(correct).split(/\s+(?:или|or)\s+|\s*;\s*(?=[+-]?\d+(?:[.,]\d+)?$)/i).some(a=>normalize(a)===normalize(input));}
  function updateTimer(){const seconds=Math.floor((elapsed+(started?Date.now()-started:0))/1000),h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;timer.textContent='⏱ '+(h?String(h).padStart(2,'0')+':':'')+[m,s].map(x=>String(x).padStart(2,'0')).join(':');}
  function startTimer(){if(started)return;started=Date.now();timer.hidden=false;ticking=setInterval(updateTimer,250);updateTimer();}
  function stopTimer(){if(started){elapsed+=Date.now()-started;started=0;}clearInterval(ticking);ticking=0;updateTimer();}
  function resetTimer(){stopTimer();elapsed=0;timer.hidden=true;updateTimer();}
  function cleanTask(node){
    const copy=node.cloneNode(true);
    copy.querySelectorAll('script,.oge-image-grid-solution,.task-print-answer,.btn-settings,.btn-help,button,input,textarea,[style*="height:66px;border-bottom:1px dotted"]').forEach(x=>x.remove());
    copy.querySelectorAll('img').forEach(img=>{img.loading='eager';img.decoding='async';});
    // Empty layout wrappers left after removing print-only answer grids.
    copy.querySelectorAll('.oge-image-grid-layout').forEach(el=>{if(!el.children.length)el.remove();});
    copy.classList.add('task-print-block');
    return copy;
  }
  async function loadSource(i){
    if(cache.has(i))return cache.get(i);
    const response=await fetch('demo/'+i+'.json');
    if(!response.ok)throw Error('Не удалось загрузить бесплатный комплект. Попробуйте ещё раз.');
    const data=await response.json(), template=document.createElement('template');template.innerHTML=mathHTML(data.html);
    const first=[...template.content.querySelectorAll('.task-print-block')],second=[...template.content.querySelectorAll('.task20-part2-item')],intro=template.content.querySelector('.oge-print-scenario-intro');
    if(first.length!==19||second.length!==6||!intro||!Array.isArray(data.keys)||data.keys.length!==25||data.keys.some((t,k)=>Number(t.num)!==k+1||!String(t.answer??'').trim()))throw Error('Бесплатный комплект повреждён. Попробуйте создать другой вариант.');
    const bank={id:i,intro:intro.cloneNode(true),items:[...first,...second].map((n,k)=>({num:k+1,node:cleanTask(n),answer:String(data.keys[k].answer),source:i}))};
    cache.set(i,bank);return bank;
  }
  async function draw(){
    if(busy)return;setBusy(true);setError('');status.textContent='Подбираем задания…';
    const currentMode=mode();
    try{
      // Load one original demo on each new generation; the current session accumulates
      // source tasks in memory without duplicating repository images or loading the paid bank.
      const missing=[0,1,2,3,4,5].filter(i=>!cache.has(i));
      if(missing.length){try{await loadSource(rand(missing));}catch(e){if(!cache.size)throw e;}}
      const pool=[...cache.values()];if(!pool.length)throw Error('Бесплатный банк недоступен.');
      const [from,to]=range(currentMode);let next,intro,token;
      for(let attempt=0;attempt<20;attempt++){
        const scenarioSource=rand(pool);intro=from===1?scenarioSource.intro:null;
        next=[];for(let n=from;n<=to;n++){const source=n<=5?scenarioSource:rand(pool);next.push(source.items[n-1]);}
        token=next.map(t=>t.source).join(',');
        if(token!==lastByMode.get(currentMode)||pool.length===1)break;
      }
      lastByMode.set(currentMode,token);variantMode=currentMode;signature=token;selected=next;scenario=intro;serial++;resetTimer();checkMode='final';
      clearTypeset(tasks);clearTypeset(answerList);answers.hidden=true;answerList.replaceChildren();results.hidden=true;results.replaceChildren();window.mainCanvases={};
      drawTasks();paper.hidden=false;$('variantTitle').textContent=label(variantMode);setInteractive(false);
      status.textContent='Оформляем формулы и чертежи…';
      await typeset(tasks);
      for(const b of [interactive,...pdfBtns,keysBtn])b.hidden=false;
      generate.textContent='Сгенерировать новый вариант';status.textContent='Готово: '+selected.length+' заданий.';
    }catch(e){setError(e.message||'Не удалось создать вариант.');status.textContent='';if(!selected.length)paper.hidden=true}
    finally{setBusy(false);}
  }
  function heading(text,note){const frag=document.createDocumentFragment(),h=document.createElement('h3'),p=document.createElement('p');h.className='part-title';h.textContent=text;frag.append(h);if(note){p.className='part-note';p.textContent=note;frag.append(p);}return frag;}
  function addDraft(article,item){
    const draft=document.createElement('div');draft.className='free-draft';const toggle=document.createElement('button');toggle.type='button';toggle.className='free-draft-toggle';toggle.textContent='✏️ Черновик';toggle.setAttribute('aria-expanded','false');
    const id='oge-free-'+item.num;toggle.setAttribute('aria-controls','draw-wrapper-'+id);draft.append(toggle);
    const figure=item.node.querySelector('.task-print-img img,.task-print-img svg,img,svg') || (item.num<=5?scenario?.querySelector('img,svg'):null);
    const source=figure?.outerHTML||'';
    toggle.addEventListener('click',()=>{
      if(typeof window.freeScratchpadHTML!=='function'){setError('Черновик не загрузился. Обновите страницу.');return;}
      let wrap=$('draw-wrapper-'+id);if(!wrap){draft.insertAdjacentHTML('beforeend',window.freeScratchpadHTML(id,item.num>=20,source));wrap=$('draw-wrapper-'+id);const hint=document.createElement('p');hint.className='draft-hint';hint.textContent='Поле прокручивается вниз. На телефоне используйте режим прокрутки, затем карандаш для записи.';wrap.append(hint);}
      const active=wrap.style.display==='none'||!wrap.style.display;window.toggleCanvas(id);toggle.setAttribute('aria-expanded',String(active));toggle.textContent=active?'✏️ Свернуть черновик':'✏️ Черновик';
    });
    article.append(draft);
  }
  function drawTasks(){
    const frag=document.createDocumentFragment();
    for(const item of selected){
      const n=item.num;
      if(n===1){frag.append(heading('Часть 1. Задания с кратким ответом','Запишите ответ к каждому заданию.'));frag.append(scenario.cloneNode(true));}
      if(n===20)frag.append(heading('Часть 2. Задания с развёрнутым ответом','Решение должно содержать полное обоснование. Автоматически оценивается только первая часть.'));
      const article=document.createElement('article');article.className='task';article.dataset.number=n;
      article.append(item.node.cloneNode(true));
      if(n<=19){
        const entry=document.createElement('div');entry.className='answer-entry';
        const input=document.createElement('input');input.type='text';input.className='ans-box';input.id='free-answer-'+n;input.placeholder='Ответ...';input.inputMode='decimal';input.autocomplete='off';input.setAttribute('aria-label','Ответ на задание '+n);
        const feedback=document.createElement('span');feedback.className='answer-feedback';feedback.setAttribute('aria-live','polite');
        const single=document.createElement('button');single.type='button';single.className='instant-check';single.textContent='✓ Проверить';
        single.addEventListener('click',()=>{if(!busy&&checkMode==='instant')checkOne(item);});
        input.addEventListener('keydown',e=>{if(e.key==='Enter'&&checkMode==='instant'){e.preventDefault();if(!busy)checkOne(item);}});
        input.addEventListener('input',()=>{delete input.dataset.status;delete feedback.dataset.status;feedback.textContent='';results.hidden=true;answers.hidden=true;if(paper.classList.contains('interactive'))startTimer();});
        entry.append(input,single,feedback);article.append(entry);
      }else{
        const entry=document.createElement('div');entry.className='answer-entry';
        const show=document.createElement('button');show.type='button';show.className='manual-check';show.textContent='Показать ответ';
        const value=document.createElement('div');value.className='manual-answer';value.hidden=true;
        show.addEventListener('click',async()=>{if(busy||checkMode!=='instant')return;value.hidden=!value.hidden;show.textContent=value.hidden?'Показать ответ':'Скрыть ответ';if(!value.hidden){clearTypeset(value);value.textContent=item.answer;try{await typeset(value)}catch(e){setError(e.message)}}});
        entry.append(show,value);article.append(entry);
      }
      addDraft(article,item);frag.append(article);
    }
    tasks.replaceChildren(frag);
  }
  function checkOne(item){
    const input=$('free-answer-'+item.num),feedback=input.parentElement.querySelector('.answer-feedback');
    const result=!input.value.trim()?'empty':matching(input.value,item.answer)?'correct':'wrong';
    input.dataset.status=feedback.dataset.status=result;feedback.textContent={correct:'✓ Верно',wrong:'✗ Неверно',empty:'Не решено'}[result];return result;
  }
  function setInteractive(active){paper.classList.toggle('interactive',active);paper.classList.toggle('instant-mode',active&&checkMode==='instant');interactive.setAttribute('aria-pressed',String(active));checkBtn.hidden=!active;$('freeCheckBar').hidden=!active;$('freeCheckLabel').textContent=checkMode==='instant'?'Режим: мгновенная проверка':'Режим: проверка всего варианта в конце';checkBtn.textContent=selected.some(t=>t.num<=19)?'Проверить ответы':'Завершить и посмотреть ответы';if(active)startTimer();else{results.hidden=true;answers.hidden=true;}}
  function openInteractive(){if(!busy&&selected.length)dialog.showModal();}
  function chooseCheckMode(next){
    if(busy)return;const changed=next!==checkMode;checkMode=next;if(changed){results.hidden=true;answers.hidden=true;for(const input of tasks.querySelectorAll('.ans-box')){delete input.dataset.status;const f=input.parentElement.querySelector('.answer-feedback');delete f.dataset.status;f.textContent='';}for(const v of tasks.querySelectorAll('.manual-answer')){v.hidden=true;v.previousElementSibling.textContent='Показать ответ';}}dialog.close();setInteractive(true);paper.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function answersFragment(items){
    const frag=document.createDocumentFragment();for(const t of items){const row=document.createElement('div');row.className='answer-row';const n=document.createElement('div');n.className='answer-num';n.textContent=t.num+'.';const value=document.createElement('div');value.className='answer-value';value.textContent=t.answer;row.append(n,value);frag.append(row);}return frag;
  }
  async function checkAll(){
    if(busy||!selected.length)return;stopTimer();const lists={correct:[],wrong:[],empty:[],manual:[]}, states=[];
    for(const item of selected){const state=item.num<=19?checkOne(item):'manual';lists[state].push(item.num);states.push([item.num,state]);}
    const total=selected.length-lists.manual.length, title=document.createElement('h3');title.textContent=total?'Результат: '+lists.correct.length+' из '+total+' заданий первой части':'Вторая часть — самопроверка по ответам';results.replaceChildren(title);
    const grid=document.createElement('div');grid.className='diag-grid';const marks={correct:'✓',wrong:'✗',empty:'—',manual:'Р'},names={correct:'Верно',wrong:'Неверно',empty:'Не решено',manual:'Ручная проверка'};
    for(const [n,state] of states){const cell=document.createElement('div');cell.className='diag-cell';cell.dataset.status=state;cell.title='№ '+n+': '+names[state];cell.textContent=n+' '+marks[state];grid.append(cell);}results.append(grid);
    for(const [key,name] of Object.entries(names)){if(key==='manual'&&!lists.manual.length||key!=='manual'&&!total)continue;const p=document.createElement('p');p.textContent=name+': '+(lists[key].join(', ')||'—');results.append(p);}
    const time=document.createElement('p');time.textContent='Время решения: '+timer.textContent.replace('⏱ ','');results.append(time);
    const missed=[...lists.wrong,...lists.empty].sort((a,b)=>a-b);if(missed.length){const h=document.createElement('h3');h.textContent='Рекомендуем повторить';const ul=document.createElement('ul');ul.className='diag-topics';for(const n of missed){const li=document.createElement('li');li.textContent='№ '+n+' — '+topics[n];ul.append(li);}results.append(h,ul);}
    if(lists.manual.length){const note=document.createElement('p');note.textContent='Вторая часть проверяется по полному решению учителем. Ответы ниже — только для самопроверки, автоматические баллы за № 20–25 не выставляются.';results.append(note);}
    clearTypeset(answerList);answerList.replaceChildren(answersFragment(selected));answers.hidden=false;results.hidden=false;results.scrollIntoView({behavior:'smooth',block:'nearest'});try{await typeset(answerList)}catch(e){setError(e.message);}
  }
  function printableHTML(keys){
    const box=document.createElement('div');
    if(keys){const frag=answersFragment(selected);for(const row of frag.children)row.classList.add('task-print-block');box.append(frag);}
    else{
      for(const item of selected){
        if(item.num===1){
          const h=document.createElement('h3');h.textContent='Часть 1. Задания с кратким ответом';box.append(h);
          const title=scenario?.querySelector('h3');if(title){const h=document.createElement('h3');h.textContent=title.textContent;box.append(h);}
          const body=scenario?.querySelector('.oge-print-scenario-body');
          for(const node of body?.children||[]){
            if(node.getAttribute('style')?.includes('clear:both')&&!node.textContent.trim()&&!node.children.length)continue;
            const unit=document.createElement('div');unit.className='task-print-block oge-scenario-print';unit.append(node.cloneNode(true));box.append(unit);
          }
        }
        if(item.num===20){const h=document.createElement('h3');h.textContent='Часть 2. Задания с развёрнутым ответом';box.append(h);}
        const unit=item.node.cloneNode(true);unit.classList.add('task-print-block');
        if(item.num<=5&&scenario){const common=[...scenario.querySelectorAll('img')].map(img=>img.getAttribute('src'));for(const img of unit.querySelectorAll('img')){if(common.includes(img.getAttribute('src'))){const figure=img.closest('.oge-image-grid-figure');if(figure&&figure.querySelectorAll('img,svg').length===1)figure.remove();else img.remove();}}}
        const line=document.createElement('div');line.className='print-answer-line';line.textContent=item.num<=19?'Ответ: __________________________':'Решение запишите с полным обоснованием.';unit.append(line);box.append(unit);
      }
    }
    const base=document.createElement('base');base.href=location.href;
    const cfg=String.raw`<script>window.MathJax={tex:{inlineMath:[['$','$'],['\\(','\\)']],processEscapes:true,macros:{tg:'\\operatorname{tg}',ctg:'\\operatorname{ctg}',arctg:'\\operatorname{arctg}',arcctg:'\\operatorname{arcctg}'}},svg:{fontCache:'local'}};</script><script defer src="mathjax-tex-mml-svg.js?v=3.2.2"></script>`;
    return '<!doctype html><html lang="ru"><head><meta charset="utf-8">'+base.outerHTML+cfg+`<style>
    *{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#111;font:11pt/1.35 Arial,sans-serif}
    main.print-page{width:186mm;margin:auto}.print-header{text-align:center;font-size:15pt;font-weight:600;border-bottom:1px solid #bbb;padding-bottom:3mm;margin:0 0 3mm}
    h3{margin:4mm 0 2mm;font:600 12pt Arial;color:#111}.task-print-block{margin:0;padding:2mm 0 3mm;border-bottom:1px solid #ddd;break-inside:avoid;display:flow-root;overflow-wrap:break-word}
    .task-print-flex{display:flex;gap:3mm;align-items:flex-start}.task-print-num{min-width:6mm;flex-shrink:0;font-weight:600}.task-print-text{flex:1;min-width:0}.task-print-img{flex:0 1 43%;max-width:70mm!important;min-width:0}
    img,svg:not(mjx-container svg){max-width:100%!important;height:auto;object-fit:contain;max-height:92mm}.task-print-block mjx-container svg{max-width:none!important;max-height:none!important}
    .task-print-block .oge-image-grid-figure{flex:0 1 100%!important;max-width:125mm!important}.oge-image-grid-layout{display:block!important}
    .oge-scenario-print{border:0;padding:1mm 0}.oge-scenario-print img,.oge-scenario-print svg:not(mjx-container svg){display:block;max-height:140mm!important;width:auto!important;max-width:100%!important;margin:2mm auto}
    .task-print-block p{margin:1.5mm 0}.task-print-block table{width:100%;border-collapse:collapse;font:10pt Arial;max-width:100%}.task-print-block td,.task-print-block th{border:1px solid #555;padding:2mm;text-align:center}
    .print-answer-line{font:10.5pt Arial;margin:2mm 0 0}.task20-part2-item{padding:2mm 0!important;margin:0!important}.answer-row{display:flex;gap:3mm;align-items:baseline;padding:2mm 0}.answer-num{min-width:7mm;font-weight:600}.answer-value{min-width:0;flex:1}
    .oge-image-grid-solution,.free-draft,button,input,textarea{display:none!important}.oge-print-question{font-size:11pt!important}
    #print-footer-fixed{color:#777;font:9pt Arial;text-align:center}
    </style></head><body data-free-pdf="1"><main class="print-page"><header class="print-header">ОГЭ. Математика — `+(keys?'ответы к варианту':label(variantMode))+'</header>'+box.innerHTML+'</main><div id="print-footer-fixed">Шкатулка математических интерактивов · oge.sistema-math.ru</div></body></html>';
  }
  async function exportPDF(keys){
    if(busy||!selected.length)return;setBusy(true);setError('');const prev=status.textContent;status.textContent=keys?'Подготавливаем PDF с ответами…':'Подготавливаем PDF с заданиями…';
    try{if(typeof window.egeDownloadReadyPrintPdf!=='function')throw Error('Модуль PDF не загрузился. Обновите страницу.');await window.egeDownloadReadyPrintPdf(printableHTML(keys),keys?'ОГЭ_ответы.pdf':'ОГЭ_вариант.pdf');status.textContent='PDF готов.';}
    catch(e){setError(e.message||'Не удалось сохранить PDF.');status.textContent=prev;}
    finally{setBusy(false)}
  }
  generate.addEventListener('click',draw);another.addEventListener('click',draw);interactive.addEventListener('click',openInteractive);$('changeFreeCheck').addEventListener('click',openInteractive);document.querySelectorAll('[data-check-mode]').forEach(b=>b.addEventListener('click',()=>chooseCheckMode(b.dataset.checkMode)));checkBtn.addEventListener('click',checkAll);pdfBtns.forEach(btn=>btn.addEventListener('click',()=>exportPDF(false)));keysBtn.addEventListener('click',()=>exportPDF(true));
})();
