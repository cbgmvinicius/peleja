// Simulado sets: "Resolver questões" on the simulado card, the figure of a question, and a whole-list
// Prova round becoming the member's result in the simulado (once; a result already there stays).
const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../next/directions'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const opt=(text,isCorrect)=>({text,isCorrect,rationale:'Por que '+text});
const FIG='data:image/png;base64,iVBORw0KGgo=';
const questions=[
 {question:'Q1 sinal?',answerOptions:[opt('Murphy',true),opt('Blumberg',false)],hint:'',topic:'Cirurgia'},
 {question:'Q2 exame?',answerOptions:[opt('Bile',false),opt('Gadolínio',true)],hint:'',topic:'Cirurgia',image:FIG}];
const KEY='res::sim-1';

async function app({ownResult=false}={}){
 const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost:8786/directions/#simulados'}),w=dom.window;
 w.structuredClone=structuredClone;w.TextEncoder=TextEncoder;Object.defineProperty(w,'crypto',{value:require('crypto').webcrypto});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const remote={revision:1,catalog_revision:1,catalog:{materials:[],simulations:[{id:'sim-1',name:'IAMSPE 2026',date:'2026-11-01',questions:[{id:'a',number:1,correctAnswer:'A',area:'Cirurgia'},{id:'b',number:2,correctAnswer:'B',area:'Cirurgia'}]},{id:'sim-2',name:'Sem questões',date:'2026-10-01',questions:[{id:'c',number:1,correctAnswer:'A',area:''}]}],exams:[]},
  payload:{materials:[],exams:[],simulations:[],courses:[],questionSessions:[]}};
 const calls=[],state={sessions:[]};
 const tables={simulation_catalog:[{key:KEY,name:'IAMSPE 2026',date:'2026-11-01'},{key:'res::sim-2',name:'Sem questões',date:'2026-10-01'}],
  simulation_questions:[{simulation_key:KEY,question_number:1,official_answer:'A',accepted_area:'Cirurgia'},{simulation_key:KEY,question_number:2,official_answer:'B',accepted_area:'Cirurgia'},{simulation_key:'res::sim-2',question_number:1,official_answer:'A',accepted_area:null}],
  simulation_user_answers:ownResult?[{simulation_key:KEY,question_number:1,answer:'B'},{simulation_key:KEY,question_number:2,answer:'B'}]:[]};
 const client={auth:{onAuthStateChange:fn=>fn('INITIAL_SESSION',{user:{id:'student'}}),signOut:async()=>({})},rpc:async(name,args)=>{calls.push([name,structuredClone(args)]);
  if(name==='get_workspace')return {data:remote};if(name==='extra_course_catalog')return {data:[]};if(name==='material_exam_results')return {data:{types:[],rows:[]}};
  if(name==='simulation_results_next')return {data:ownResult?[{user_id:'student',simulation_key:KEY,total:2,correct:1,wrong:1,area_stats:{}}]:[]};if(name==='simulation_bases')return {data:{[KEY]:'base-1','res::sim-2':'base-2'}};
  if(name==='question_sets_list')return {data:[{id:'set-sim',simulationKey:KEY,title:'IAMSPE 2026 · questões',count:2,fingerprint:'f',createdAt:'2026-11-01T00:00:00Z'}]};
  if(name==='question_set')return {data:{id:'set-sim',simulationKey:KEY,questions}};
  if(name==='quiz_sessions_counted')return {data:[]};
  if(name==='quiz_sessions_mine')return {data:structuredClone(state.sessions)};
  if(name==='quiz_session_start'){const s={id:'s'+(state.sessions.length+1),setId:args.p_set,mode:args.p_mode,clock:args.p_clock,timerSeconds:args.p_timer,layout:args.p_layout,answers:{},elapsedMs:0,status:'active',createdAt:new Date().toISOString()};state.sessions.push(s);return {data:s.id};}
  if(name==='quiz_session_save'){const s=state.sessions.find(x=>x.id===args.p_id);s.answers=args.p_answers;let answered=0,correct=0;for(const [k,a] of Object.entries(args.p_answers))if(a.o!=null){answered++;if(questions[k].answerOptions[a.o].isCorrect)correct++;}if(args.p_finish)Object.assign(s,{status:'done',answered,correct,counted:true,finishedAt:new Date().toISOString()});return {data:{answered,correct,counted:!!args.p_finish}};}
  if(name==='save_simulation_attempt_next')return {data:{saved:true}};
  return {data:true};},
  from:table=>{const b={select:()=>b,eq:()=>b,order:()=>b,range:async()=>({data:structuredClone(tables[table]||[])}),maybeSingle:async()=>({data:{display_name:'Aluno',role:'participant'}})};return b;}};
 const append=w.document.head.append.bind(w.document.head);
 w.document.head.append=el=>{append(el);if(el.tagName==='SCRIPT')setTimeout(()=>{try{if(el.src.startsWith('https:'))w.supabase={createClient:()=>client};else w.eval(fs.readFileSync(path.join(root,'..',new URL(el.src).pathname.replace(/^\//,'')),'utf8'));el.onload();}catch(e){console.error(e);el.onerror?.();}},0);};
 w.eval([...html.matchAll(/<script src="([^"?]+)[^"]*"/g)].map(m=>fs.readFileSync(path.join(root,m[1]),'utf8')).join('\n'));
 await tick(300);
 const $=id=>w.document.getElementById(id);
 $('navMocks').click();await tick(200);
 return {w,$,calls,state,q:sel=>w.document.querySelector(sel),qa:sel=>[...w.document.querySelectorAll(sel)]};
}
const radio=(p,name,value)=>{const r=p.q(`input[name=${name}][value=${value}]`);r.checked=true;r.closest('fieldset').dispatchEvent(new p.w.Event('change',{bubbles:true}));};
const optionText=li=>li.querySelector('.solver-text').textContent;

(async()=>{
 {const p=await app();const {$,q,qa,calls}=p;
  const cards=qa('#mockList .mock-card');assert.equal(cards.length,2);
  const withSet=cards.find(c=>c.querySelector('h3').textContent==='IAMSPE 2026'),without=cards.find(c=>c!==withSet);
  const live=withSet.querySelector('[data-solve-mock]'),dim=without.querySelector('[data-solve-mock]');
  assert.ok(live,'the simulado with a list shows Resolver questões');assert.equal(live.getAttribute('aria-disabled'),'false');assert.ok(!live.classList.contains('is-empty'));
  assert.ok(dim,'the simulado without a list shows the button too');assert.equal(dim.getAttribute('aria-disabled'),'true');assert.ok(dim.classList.contains('is-empty'));assert.equal(dim.title,'Ainda não há questões deste simulado');
  dim.click();await tick(60);assert.equal($('solverDialog').open,false,'a dimmed button does not open the solver');
  withSet.querySelector('[data-solve-mock]').click();await tick(120);
  assert.equal($('solverDialog').open,true);assert.equal($('solverTitle').textContent,'Simulado · IAMSPE 2026');
  radio(p,'solverMode','prova');
  await tick();$('solverStart').click();await tick(100);
  const start=calls.find(([n])=>n==='quiz_session_start')[1];assert.equal(start.p_set,'set-sim');
  // Answer both in the order the session shows them; Q2 (with the figure) wrong.
  for(let i=0;i<2;i++){
   const stem=q('.solver-stem').textContent,fig=q('.solver-figure');
   if(stem==='Q2 exame?'){assert.ok(fig,'the figure is shown');assert.equal(fig.getAttribute('src'),FIG);qa('.solver-option').find(li=>optionText(li)==='Bile').querySelector('.solver-pick').click();}
   else{assert.equal(fig,null);qa('.solver-option').find(li=>optionText(li)==='Murphy').querySelector('.solver-pick').click();}
   await tick();$('solverConfirm')&&!$('solverConfirm').disabled&&$('solverConfirm').click();await tick();
   const next=(qa('#solverFoot button').find(b=>b.textContent==='Próxima')||qa('#solverFoot button').find(b=>b.textContent.startsWith('Finalizar')));next.click();await tick(120);
  }
  if($('confirmDialog').open){$('confirmAccept').click();await tick(150);}
  const saved=calls.filter(([n])=>n==='save_simulation_attempt_next');assert.equal(saved.length,1,'the round became the simulado result');
  assert.deepEqual(saved[0][1],{p_key:KEY,p_mode:'answers',p_answers:{'1':'A','2':'A'},p_correct:null,p_areas:{},p_basis:'base-1',p_owner:'student'});
  assert.match(q('.solver-note').textContent,/virou o seu resultado no simulado/);
  assert.equal(calls.filter(([n])=>n==='save_workspace').length,0,'no material or exam statistics');
 }
 {const p=await app({ownResult:true});const {$,q,qa,calls}=p;
  q('[data-solve-mock][aria-disabled="false"]').click();await tick(120);
  radio(p,'solverMode','prova');
  await tick();$('solverStart').click();await tick(100);
  for(let i=0;i<2;i++){qa('.solver-pick')[0].click();await tick();$('solverConfirm')&&!$('solverConfirm').disabled&&$('solverConfirm').click();await tick();(qa('#solverFoot button').find(b=>b.textContent==='Próxima')||qa('#solverFoot button').find(b=>b.textContent.startsWith('Finalizar'))).click();await tick(120);}
  if($('confirmDialog').open){$('confirmAccept').click();await tick(150);}
  assert.equal(calls.filter(([n])=>n==='save_simulation_attempt_next').length,0,'a result already there is never replaced');
 }
 console.log('PASS Simulado sets: solve button on every simulado (dimmed without a list), figure shown, Prova round becomes the simulado result once');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>setTimeout(()=>process.exit(),50));
