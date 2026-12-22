const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../next/directions'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const opt=(text,isCorrect)=>({text,isCorrect,rationale:'Por que '+text});
const questions=[
 {question:'Q1 <b>agente</b>?',answerOptions:[opt('Malassezia',true),opt('Candida',false),opt('Tinea',false)],hint:'Levedura',topic:''},
 {question:'Q2 tratamento?',answerOptions:[opt('Griseofulvina',true),opt('Nistatina',false)],hint:'',topic:''},
 {question:'Q3 transmissão?',answerOptions:[opt('Gato',true),opt('Mosquito',false)],hint:'',topic:''}];

async function app(){
 const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost:8786/directions/#biblioteca'}),w=dom.window;
 w.structuredClone=structuredClone;w.TextEncoder=TextEncoder;Object.defineProperty(w,'crypto',{value:require('crypto').webcrypto});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const remote={revision:1,catalog_revision:1,catalog:{materials:[
  {id:'derm:1',title:'D09 Micoses',subject:'Dermatologia',classDate:'2026-10-10'},
  {id:'derm:2',title:'D10 Acne',subject:'Dermatologia',classDate:'2026-10-11'}],simulations:[],exams:[{id:'e1',subject:'Dermatologia',type:'PR2.1',date:'2099-12-31',materialIds:['derm:1','derm:2']},{id:'e2',subject:'Dermatologia',type:'PR2.2',date:'2100-01-15',materialIds:['derm:2']}]},
  payload:{materials:[],exams:[],simulations:[],courses:[],questionSessions:[]}};
 const calls=[],state={sessions:[]};
 const score=answers=>{let answered=0,correct=0;for(const [k,a] of Object.entries(answers))if(a.o!=null){answered++;if(questions[k].answerOptions[a.o].isCorrect)correct++;}return {answered,correct};};
 const client={auth:{onAuthStateChange:fn=>fn('INITIAL_SESSION',{user:{id:'student'}}),signOut:async()=>({})},rpc:async(name,args)=>{calls.push([name,structuredClone(args)]);
  if(name==='get_workspace')return {data:remote};if(name==='extra_course_catalog')return {data:[]};if(name==='material_exam_results')return {data:{types:[],rows:[]}};if(name==='simulation_results_next')return {data:[]};if(name==='simulation_bases')return {data:{}};
  if(name==='question_sets_list')return {data:[{id:'set-1',materialId:'derm:1',title:'Micoses',count:3,fingerprint:'f',createdAt:'2026-11-01T00:00:00Z'},{id:'set-exam',examId:'e1',title:'PR2.1 tudo em um',count:3,fingerprint:'g',createdAt:'2026-11-02T00:00:00Z'}]};
  if(name==='question_set')return {data:{id:'set-1',questions}};
  if(name==='quiz_sessions_counted')return {data:structuredClone(state.counted||[])};
  if(name==='quiz_sessions_mine')return {data:structuredClone(state.sessions)};
  if(name==='quiz_session_start'){state.sessions=state.sessions.filter(s=>s.status!=='active');const s={id:'s'+(state.sessions.length+1)+'-'+Date.now(),setId:args.p_set,mode:args.p_mode,clock:args.p_clock,timerSeconds:args.p_timer,layout:args.p_layout,answers:{},elapsedMs:0,status:'active',createdAt:new Date().toISOString()};state.sessions.unshift(s);return {data:s.id};}
  if(name==='quiz_session_save'){const s=state.sessions.find(x=>x.id===args.p_id);s.answers=args.p_answers;s.elapsedMs=args.p_elapsed;const r=score(args.p_answers);if(args.p_finish){const first=!state.sessions.some(x=>x.status==='done'&&x.counted&&x.setId===s.setId);Object.assign(s,{status:'done',...r,counted:first&&r.answered>0,finishedAt:new Date().toISOString()});return {data:{...r,counted:s.counted}};}return {data:{...r,counted:false}};}
  if(name==='quiz_session_delete'){const s=state.sessions.find(x=>x.id===args.p_id);if(!s)return {error:{message:'Sessão não encontrada'}};state.sessions=state.sessions.filter(x=>x!==s);return {data:{status:s.status,counted:!!s.counted}};}
  if(name==='save_workspace'){remote.payload=structuredClone(args.p_payload);remote.revision++;return {data:{revision:remote.revision,catalog_revision:1}};}
  return {data:true};},
  from:()=>{const b={select:()=>b,eq:()=>b,order:()=>b,range:async()=>({data:[]}),maybeSingle:async()=>({data:{display_name:'Aluno',role:'participant'}})};return b;}};
 const append=w.document.head.append.bind(w.document.head);
 w.document.head.append=el=>{append(el);if(el.tagName==='SCRIPT')setTimeout(()=>{try{if(el.src.startsWith('https:'))w.supabase={createClient:()=>client};else w.eval(fs.readFileSync(path.join(root,'..',new URL(el.src).pathname.replace(/^\//,'')),'utf8'));el.onload();}catch(e){console.error(e);el.onerror()}},0)};
 w.eval([...html.matchAll(/<script src="([^"?]+)[^"]*"/g)].map(m=>fs.readFileSync(path.join(root,m[1]),'utf8')).join('\n'));
 await tick(300);
 const $=id=>w.document.getElementById(id);
 return {w,$,calls,state,remote,q:sel=>w.document.querySelector(sel),qa:sel=>[...w.document.querySelectorAll(sel)]};
}
const radio=(p,name,value)=>{const r=p.q(`input[name=${name}][value=${value}]`);r.checked=true;r.closest('fieldset').dispatchEvent(new p.w.Event('change',{bubbles:true}));};
const pickOpt=(p,name,value)=>{const r=p.q(`input[name=${name}][value=${value}]`);r.checked=true;r.dispatchEvent(new p.w.Event('change',{bubbles:true}));};
const optionText=li=>li.querySelector('.solver-text').textContent;

(async()=>{
 const p=await app();const {w,$,q,qa,calls,state,remote}=p;
 // Library: the material with questions shows "Resolver questões"; the other keeps the round target.
 const row1=q('[data-row] [data-solve]'),rows=qa('[data-row]');assert.ok(row1,'solve button');assert.equal(rows.length,2);
 assert.equal(rows[0].querySelector('[data-questions]'),null);assert.ok(rows[1].querySelector('[data-questions]'));
 // "Mais ações" opens for members with only "Registrar questões externas".
 const more=rows[0].querySelector('[data-edit-menu]');assert.equal(more.hidden,false);more.click();await tick();
 assert.equal($('rowMenu').hidden,false);assert.equal($('registerQuestions').hidden,false);assert.equal(w.getComputedStyle($('editSubject')).display,'none');
 $('registerQuestions').click();await tick();assert.equal($('questionsDialog').open,true);$('questionsClose').click();await tick();
 // Ranking / dashboard use "Apostilas".
 assert.match(fs.readFileSync(path.join(root,'college-ranking.js'),'utf8'),/data-college-kind="materials">Apostilas</);assert.match(fs.readFileSync(path.join(root,'dashboard.js'),'utf8'),/>Apostilas<\/button>/);

 // ---- Treino ----
 row1.click();await tick(80);
 assert.equal($('solverDialog').open,true);assert.equal($('solverTitle').textContent,'D09 Micoses');
 assert.equal(q('.solver-rename'),null,'members cannot rename');
 // Treino now marks on click; this run uses Personalizar > Com confirmação to cover that flow.
 assert.equal(q('input[name=solverOpt-confirm][value=false]').checked,true,'Treino marks on click by default');pickOpt(p,'solverOpt-confirm','true');
 $('solverStart').click();await tick(80);
 const start=calls.find(([n])=>n==='quiz_session_start')[1];
 assert.deepEqual(start.p_layout.questions,[0,1,2],'training keeps question order');
 for(const k of ['0','1','2'])assert.deepEqual([...start.p_layout.options[k]].sort(),questions[k].answerOptions.map((_,i)=>i),'options are a permutation');
 assert.equal(q('#solverKicker').textContent,'1 / 3');assert.equal(q('.solver-stem').textContent,'Q1 <b>agente</b>?','stem stays text');
 // Scissors: strike and lock an option, then bring it back.
 let options=qa('.solver-option');const wrongLi=options.find(li=>optionText(li)==='Candida');
 // Phones: the scissors keep the question where it was (no jump to the top) and the focus on the same scissors.
 let scrolled=0;Object.defineProperty($('solverBody'),'scrollTop',{configurable:true,get:()=>scrolled,set:v=>{scrolled=v;}});scrolled=180;
 wrongLi.querySelector('.solver-cut').focus();wrongLi.querySelector('.solver-cut').click();await tick();
 assert.equal(scrolled,180,'scissors keep the scroll');assert.ok(w.document.activeElement.classList.contains('solver-cut'),'focus stays on the scissors');
 let cut=qa('.solver-option').find(li=>optionText(li)==='Candida');assert.ok(cut.hasAttribute('data-cut'));assert.equal(cut.querySelector('.solver-pick').disabled,true);
 // Hint toggles.
 assert.equal(q('.solver-hint').hidden,true,'hint hidden until asked');q('.solver-hint-toggle').click();assert.equal(q('.solver-hint').hidden,false);
 // Answer correctly: key and every comment appear, and the answer is locked.
 qa('.solver-option').find(li=>optionText(li)==='Malassezia').querySelector('.solver-pick').click();await tick();
 // Marking is not answering: nothing is revealed until "Confirmar resposta".
 assert.equal(qa('.solver-option').find(li=>optionText(li)==='Malassezia').dataset.state,'chosen');assert.equal(q('.solver-why'),null);assert.equal(Object.keys(p.state.sessions[0].answers).length,0);
 assert.equal(q('.solver-hint').hidden,false,'open hint survives re-render');
 $('solverConfirm').click();await tick();
 options=qa('.solver-option');assert.equal(options.find(li=>optionText(li)==='Malassezia').dataset.state,'right');
 assert.equal(qa('.solver-why').length,3,'all comments shown');assert.ok(options.every(li=>li.querySelector('.solver-pick').disabled));assert.equal(q('.solver-cut'),null);
 // Q2 wrong, Q3 skipped.
 qa('#solverFoot button').find(b=>b.textContent==='Próxima').click();await tick();assert.equal(scrolled,0,'a new question starts at the top');
 assert.equal($('solverConfirm').disabled,true);qa('.solver-option').find(li=>optionText(li)==='Nistatina').querySelector('.solver-pick').click();await tick();$('solverConfirm').click();await tick();
 assert.equal(qa('.solver-option').find(li=>optionText(li)==='Nistatina').dataset.state,'wrong');assert.equal(qa('.solver-option').find(li=>optionText(li)==='Griseofulvina').dataset.state,'right');
 qa('#solverFoot button').find(b=>b.textContent==='Próxima').click();await tick();assert.equal(scrolled,0,'a new question starts at the top');
 assert.equal(q('#solverKicker').textContent,'3 / 3');
 qa('#solverFoot button').find(b=>b.textContent==='Finalizar').click();await tick();
 assert.equal($('confirmDialog').open,true,'skipped questions need confirmation');$('confirmAccept').click();await tick(120);
 // Result: 1/3, recorded once as a round of the material.
 assert.match(q('.solver-score strong').textContent,/^1\/3/);
 const counts=Object.fromEntries(qa('.solver-filters button').map(b=>[b.dataset.kind,b.querySelector('small').textContent]));assert.deepEqual(counts,{all:'3',right:'1',wrong:'1',skipped:'1'});
 const saves=calls.filter(([n])=>n==='save_workspace');assert.equal(saves.length,1);
 const entry=remote.payload.materials.find(m=>m.id==='derm:1').questionEntries.find(e=>e.id.startsWith('quiz-'));
 assert.equal(entry.questions,2);assert.equal(entry.correct,1);assert.equal(entry.wrong,1);
 // Review opens a question with the key.
 qa('.solver-review-list button')[1].click();await tick();assert.match(q('#solverKicker').textContent,/REVISÃO · 2 \/ 3/);assert.equal(qa('.solver-why').length,2);
 qa('#solverFoot button').find(b=>b.textContent==='Voltar ao resultado').click();await tick();
 // Redo missed: a new session with the wrong + skipped questions, not counted again.
 qa('#solverFoot button').find(b=>b.textContent==='Refazer erradas').click();await tick(80);
 const redo=calls.filter(([n])=>n==='quiz_session_start').at(-1)[1];assert.deepEqual(redo.p_layout.questions,[1,2]);
 assert.equal(q('#solverKicker').textContent,'1 / 2');
 // Pausing the clock: the question is covered and inert, the time stops; Continuar brings it back.
 q('#solverClock').click();await tick(60);
 assert.equal(q('#solverClock').dataset.paused,'true');assert.equal(q('#solverVeil').hidden,false);assert.equal(q('#solverBody').inert,true);assert.equal(q('#solverFoot').inert,true);
 const pausedAt=q('#solverClock').textContent;await tick(1100);assert.equal(q('#solverClock').textContent,pausedAt,'the time does not move while paused');
 const saved=calls.filter(([n])=>n==='quiz_session_save').at(-1)?.[1];assert.ok(saved&&saved.p_elapsed<1000,'the time is saved at the pause');
 q('#solverUnpause').click();await tick(60);
 assert.equal(q('#solverClock').dataset.paused,'false');assert.equal(q('#solverVeil').hidden,true);assert.equal(q('#solverBody').inert,false);
 qa('.solver-option').find(li=>optionText(li)==='Griseofulvina').querySelector('.solver-pick').click();await tick();$('solverConfirm').click();await tick();
 // Leaving before the end asks; "Continuar respondendo" goes back, "Guardar progresso" keeps it for later.
 $('solverClose').click();await tick(60);assert.equal($('solverLeave').open,true);assert.match($('solverLeaveText').textContent,/1 de 2/);
 $('solverStay').click();await tick();assert.equal($('solverLeave').open,false);assert.equal($('solverDialog').open,true);
 $('solverClose').click();await tick(60);$('solverKeep').click();await tick(120);assert.equal($('solverDialog').open,false);
 const open=state.sessions.find(s=>s.status==='active');assert.deepEqual(Object.keys(open.answers),['1']);
 q('[data-solve]').click();await tick(120);
 const resume=qa('.solver-resume button').find(b=>b.textContent==='Continuar');assert.ok(resume,'resume offered');
 // The session in progress comes first and is the main call; the rest steps back.
 assert.equal(q('#solverBody').firstElementChild.id,'solverResume','resume is the first block');
 assert.match(q('.solver-resume small').textContent,/^[^·]+ · /,'the list name opens the line');
 assert.equal(q('#solverAdvanced').open,false,'Personalizar stays closed');assert.equal(q('#solverNewTitle').hidden,false);
 assert.equal(q('#solverStart').textContent,'Começar nova');assert.ok(!q('#solverStart').classList.contains('primary'),'starting a new one is secondary');
 // Starting a new round over the one in progress asks first (the server would delete it); cancelling keeps it.
 const startsBefore=state.sessions.length;q('#solverStart').click();await tick(60);
 assert.equal(w.document.getElementById('confirmDialog').open,true,'asks before replacing');assert.match(w.document.getElementById('confirmDescription').textContent,/1 de 2 respondidas/);
 w.document.getElementById('confirmCancel').click();await tick(300);assert.equal(state.sessions.length,startsBefore);assert.ok(state.sessions.some(s=>s.status==='active'),'the round in progress stays');
 resume.click();await tick(80);assert.equal(q('#solverKicker').textContent,'2 / 2','resumes at the first unanswered question');
 // ... and "Descartar e recomeçar depois" deletes it.
 $('solverClose').click();await tick(60);$('solverDiscard').click();await tick(120);
 assert.equal($('solverDialog').open,false);assert.equal(state.sessions.some(s=>s.status==='active'),false);
 // Discard from the resume card.
 q('[data-solve]').click();await tick(120);$('solverStart').click();await tick(80);
 qa('.solver-pick')[0].click();await tick();$('solverConfirm').click();await tick();
 $('solverClose').click();await tick(60);$('solverKeep').click();await tick(120);
 q('[data-solve]').click();await tick(120);
 qa('.solver-resume button').find(b=>b.textContent==='Descartar').click();await tick();$('confirmAccept').click();await tick(150);
 assert.equal(state.sessions.some(s=>s.status==='active'),false);assert.equal(q('.solver-resume'),null,'resume card gone');
 // A past attempt opens its result screen; "Voltar" leads back to the setup.
 const firstDone=state.sessions.filter(s=>s.status==='done')[0];
 q('.solver-past-open').click();await tick(120);
 assert.match(q('#solverKicker').textContent,/^RESULTADO/);assert.ok(q('.solver-score'),'the result screen');assert.match(q('.solver-score strong').textContent,new RegExp(`^${firstDone.correct}/`));
 const back=qa('#solverFoot button').find(b=>b.textContent==='Voltar');assert.ok(back,'Voltar instead of Fechar');back.click();await tick(150);
 assert.match(q('#solverKicker').textContent,/RESOLVER QUESTÕES/);assert.ok(q('.solver-past-open'),'back on the setup');
 // Delete the attempt that counted: its round leaves the material.
 const counted=state.sessions.find(s=>s.counted);assert.ok(counted);
 const del=qa('.solver-past-delete');assert.equal(del.length,state.sessions.filter(s=>s.status==='done').length);
 del[qa('.solver-past').findIndex(row=>/conta nas estatísticas/.test(row.textContent))].click();await tick();
 assert.match($('confirmDescription').textContent,/estatísticas/);$('confirmAccept').click();await tick(200);
 assert.equal(state.sessions.some(s=>s.id===counted.id),false);
 assert.equal((remote.payload.materials.find(m=>m.id==='derm:1').questionEntries||[]).some(e=>e.id==='quiz-'+counted.id),false,'round removed from the statistics');
 // Closing with nothing answered keeps nothing.
 $('solverStart').click();await tick(80);const empty=state.sessions.find(s=>s.status==='active');assert.ok(empty);
 $('solverClose').click();await tick(80);assert.equal($('solverLeave').open,false);assert.equal(state.sessions.some(s=>s.id===empty.id),false);

 // ---- Prova ----
 q('[data-solve]').click();await tick(120);
 radio(p,'solverMode','prova');assert.equal(q('input[name=solverOpt-confirm][value=false]').checked,true,'Prova marks on click by default');pickOpt(p,'solverOpt-confirm','true');radio(p,'solverClock','timer');assert.equal(q('.solver-minutes').hidden,false);
 q('#solverMinutes').value='2';$('solverStart').click();await tick(80);
 const exam=calls.filter(([n])=>n==='quiz_session_start').at(-1)[1];assert.equal(exam.p_mode,'prova');assert.equal(exam.p_timer,120);
 assert.deepEqual([...exam.p_layout.questions].sort(),[0,1,2]);
 const first=exam.p_layout.questions[0];
 // Choosing does not reveal the key and can be changed.
 // Mark, confirm (records and moves on), then come back and change it.
 qa('.solver-pick')[0].click();await tick();assert.equal(qa('.solver-option')[0].dataset.state,'chosen');assert.equal(q('.solver-why'),null);
 $('solverConfirm').click();await tick();assert.equal(q('#solverKicker').textContent,'2 / 3');
 qa('#solverFoot button').find(b=>b.textContent==='Anterior').click();await tick();assert.equal(qa('.solver-option')[0].dataset.state,'marked');
 qa('.solver-pick')[1].click();await tick();assert.equal(qa('.solver-option')[1].dataset.state,'chosen');assert.equal(qa('.solver-option')[0].dataset.state,undefined);
 $('solverConfirm').click();await tick();
 assert.match(q('#solverClock').textContent,/^0[12]:[0-5]\d$/,'timer counts down');
 qa('#solverFoot button').find(b=>b.textContent==='Finalizar prova').click();await tick();$('confirmAccept').click();await tick(120);
 assert.match(q('#solverKicker').textContent,/RESULTADO DA PROVA/);
 const examSave=calls.filter(([n])=>n==='quiz_session_save').at(-1)[1];assert.equal(examSave.p_finish,true);
 assert.equal(examSave.p_answers[first].o,exam.p_layout.options[first][1]);
 // The counted attempt was deleted above, so this exam becomes the one that counts: still a single round.
 assert.equal(remote.payload.materials.find(m=>m.id==='derm:1').questionEntries.filter(e=>e.id.startsWith('quiz-')).length,1,'one solver round per material set');
 // ---- Whole exam on the Provas page: same button, result counts for the discipline ----
 $('solverClose').click();await tick(80);if($('solverLeave').open){$('solverDiscard').click();await tick(80);}
 w.location.hash='#provas';await tick(120);
 const examButtons=qa('#facultyList .faculty-card [data-solve-exam]');assert.equal(examButtons.length,2,'every exam card has the button');
 const emptyButton=examButtons.find(b=>b.getAttribute('aria-disabled')==='true');assert.ok(emptyButton);assert.equal(emptyButton.title,'Ainda não há questões desta prova');assert.ok(emptyButton.classList.contains('is-empty'));
 emptyButton.click();await tick();assert.equal($('solverDialog').open,false,'empty exam does not open');
 const examSolve=examButtons.find(b=>b.getAttribute('aria-disabled')==='false');assert.ok(examSolve,'exam with a set is ready');
 assert.equal(examSolve.parentElement.className,'faculty-actions');assert.ok(examSolve.previousElementSibling.matches('[data-exam-menu]'),'below Mais ações');assert.ok(examSolve.nextElementSibling.matches('[data-exam-result]'),'above the result target');
 examSolve.click();await tick(120);assert.equal($('solverTitle').textContent,'Prova inteira · PR2.1 · Dermatologia');
 // the last choice (Prova) is remembered; this one goes back to Treino
 assert.equal(q('input[name=solverOpt-reveal][value=end]').checked,true,'last choices remembered');assert.equal(q('input[name=solverOpt-confirm][value=true]').checked,true);radio(p,'solverMode','treino'); const before=state.sessions.length;$('solverStart').click();await tick(80);
 assert.equal(calls.filter(([n])=>n==='quiz_session_start').at(-1)[1].p_set,'set-exam');
 qa('.solver-option').find(li=>optionText(li)==='Malassezia').querySelector('.solver-pick').click();await tick();assert.equal($('solverConfirm'),null,'Treino: a tap answers');
 qa('#solverFoot button').find(b=>b.textContent==='Finalizar').click();await tick();$('confirmAccept').click();await tick(150);
 const sessionRound=(remote.payload.questionSessions||[]).find(r=>r.id.startsWith('quiz-'));
 assert.ok(sessionRound,'recorded as a round of the discipline');assert.equal(sessionRound.subject,'Dermatologia');assert.equal(sessionRound.questions,1);assert.equal(sessionRound.correct,1);
 assert.match(q('.solver-score .solver-note').textContent,/estatísticas da disciplina/);
 // Phone navigation: bottom tabs drive the same pages; "Mais" opens a sheet for the rest.
 $('solverClose').click();await tick(60);if($('solverLeave').open){$('solverDiscard').click();await tick(80);}
 const tab=t=>q(`.mobile-tabs [data-target=${t}]`);assert.equal(qa('.mobile-tabs button').length,5);
 $('navLibrary').click();await tick();$('navDashboard').click();await tick();tab('navCollege').click();await tick(60);assert.equal($('libraryPage').hidden,false);assert.equal(tab('navCollege').getAttribute('aria-current'),'true');
 q('.mobile-tabs [data-more]').click();await tick();assert.equal(q('.mobile-sheet').hidden,false);assert.equal(q('.mobile-tabs [data-more]').getAttribute('aria-expanded'),'true');
 q('.mobile-sheet [data-target=navCourses]').click();await tick(300);assert.equal($('extraPage').hidden,false);assert.ok(q('.mobile-tabs [data-more]').classList.contains('is-active'),'Mais marks Cursos extras');assert.equal(q('.mobile-sheet').hidden,true);
 q('.mobile-tabs [data-more]').click();await tick();q('.mobile-sheet [data-settings]').click();await tick(300);assert.equal($('settingsDialog').open,true);
 // Coming back to an app kept in memory (tablets): the latest catalog arrives without a click.
 if($('settingsDialog').open)$('settingsDialog').close();
 remote.catalog.materials.push({id:'neuro:9',title:'N14 Epilepsia',subject:'Dermatologia',classDate:'2026-11-04'});remote.catalog.exams[0].materialIds.push('neuro:9');remote.catalog_revision++;
 const reads=()=>calls.filter(([n])=>n==='get_workspace').length,readsBefore=reads();
 const shown=new w.Event('pageshow');Object.defineProperty(shown,'persisted',{value:true});w.dispatchEvent(shown);await tick(300);
 assert.equal(reads(),readsBefore+1,'restored page syncs');
 tab('navCollege').click();await tick(80);assert.match($('library').textContent,/N14 EPILEPSIA/i,'new material shows up');
 // Never over an open form.
 w.document.querySelector('[data-create=questions]').click();await tick(60);assert.equal($('questionsDialog').open,true);
 w.PELEJA_AUTO_SYNC(true);await tick(100);assert.equal(reads(),readsBefore+1,'no sync while a dialog is open');
 $('questionsDialog').close();
 // A counted attempt missing from the statistics (save lost on another device) is added on load, once.
 state.counted=[{id:'lost-1',setId:'set-1',materialId:'derm:2',examId:null,answered:3,correct:2,finishedAt:'2026-11-05T13:05:33Z'}];
 const wsSaves=()=>calls.filter(([n])=>n==='save_workspace').length,wsBefore=wsSaves();
 await w.PELEJA_REFRESH_SOLVER();await tick(300);
 const m2=remote.payload.materials.find(m=>m.id==='derm:2');assert.ok(m2?.questionEntries?.some(e=>e.id==='quiz-lost-1'&&e.questions===3&&e.correct===2),'the lost round is back');
 await w.PELEJA_REFRESH_SOLVER();await tick(300);assert.equal(wsSaves(),wsBefore+1,'only once');
 console.log('PASS solver: solve button and menu, training reveal/lock/scissors/hint, result + stats round once, review, redo missed, resume, exam shuffle/change/timer');
 w.close();
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>setTimeout(()=>process.exit(),50));
