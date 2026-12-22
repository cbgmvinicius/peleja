// Header sections on screen: navigation, both rankings, filters and labels, and who sees Preparatório, Pomodoro and Cursos extras.
const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../next/directions'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),wait=(ms=30)=>new Promise(r=>setTimeout(r,ms));
async function open({hash='',old=false,extras=false,role='member',period=8}={}){
 const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost:8786/directions/'+hash}),w=dom.window,calls=[];
 w.structuredClone=structuredClone;w.TextEncoder=TextEncoder;Object.defineProperty(w,'crypto',{value:require('crypto').webcrypto});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const question=id=>[{id,number:1,correctAnswer:'A',area:''}];
 const remote={revision:1,catalog_revision:1,catalog:{materials:[{id:'m7',title:'P01',subject:'Pediatria',period:'7'},{id:'m8',title:'P01',subject:'Saúde Mental',period:'8'}],exams:[{id:'e7',subject:'Pediatria',type:'PR1',date:'2026-10-01',materialIds:['m7'],period:'7'},{id:'e8',subject:'Saúde Mental',type:'PR2',date:null,materialIds:['m8'],period:'8'},{id:'e8b',subject:'Emergências',type:'PR1',date:null,materialIds:[],period:'8'}],simulations:[{id:'a',name:'IAMSPE',date:'2026-11-01',questions:question('qa')},{id:'b',name:'Perito PI',date:'2026-10-01',questions:question('qb')}]},payload:{materials:[],exams:[],simulations:[],courses:[{id:'x'}],questionSessions:[]}};
 const labels=[{key:'res::a',kind:'residencia',board:null,year:2026},{key:'res::b',kind:'concurso',board:'FGV',year:2024}];
 const result=(user_id,exam_key,total,correct)=>({user_id,exam_key,exam_name:'',exam_date:null,area:'Outra / Interdisciplinar',total,correct,wrong:total-correct});
 const tables={profiles:[{id:'me',display_name:'Eu'},{id:'ana',display_name:'Ana'}],simulation_catalog:labels.map(l=>({key:l.key,name:l.key==='res::a'?'IAMSPE':'Perito PI',date:'2026-11-01'})),simulation_questions:labels.map(l=>({simulation_key:l.key,question_number:1,official_answer:'A',accepted_area:''})),
  university_results:[result('me','fac::e7',10,1),result('me','fac::e8',10,8),result('ana','fac::e8',10,9),result('ana','fac::e8b',10,2)]};
 const material=(user_id,subject,period,exam_type,total,correct)=>({user_id,subject,period,exam_type,total,correct,wrong:total-correct});
 const query=t=>{let columns='';const q={select:c=>(columns=c,q),eq:()=>q,order:()=>q,
  range:async()=>columns.includes('kind')?(old?{error:Error('column does not exist')}:{data:labels}):{data:tables[t]||[]},
  maybeSingle:async()=>columns==='extra_courses'?(old?{error:Error('column does not exist'),data:null}:{data:{extra_courses:extras}}):{data:{id:'me',display_name:'Eu',role}}};return q;};
 const client={auth:{onAuthStateChange:fn=>fn('INITIAL_SESSION',{user:{id:'me'}})},from:query,rpc:async(name,args)=>{calls.push([name,args]);
  if(name==='has_peleja_access')return {data:true};if(name==='get_workspace')return {data:structuredClone(remote)};if(name==='study_period')return {data:{period,options:[7,8]}};
  if(name==='study_period_set'){period=args.p_period;return {data:{period,options:[7,8]}};}
  if(name==='save_workspace'){remote.payload=structuredClone(args.p_payload);if(args.p_publish_catalog)remote.catalog_revision++;remote.revision++;return {data:{revision:remote.revision,catalog_revision:remote.catalog_revision}};}
  if(name==='simulation_labels_set'){Object.assign(labels.find(l=>l.key===args.p_key),{kind:args.p_kind,board:args.p_board,year:args.p_year});return {data:null};}
  if(name==='faculty_material_results')return old?{error:Error('no function')}:{data:[material('me','Pediatria','7',null,30,3),material('me','Saúde Mental','8',null,20,10),material('me','Saúde Mental','8','PR2',5,5)]};
  if(name==='simulation_bases')return {data:{}};return {data:[]};}};
 const append=w.document.head.append.bind(w.document.head);
 w.document.head.append=el=>{append(el);if(el.tagName==='SCRIPT')setTimeout(()=>{try{if(el.src.startsWith('https:'))w.supabase={createClient:()=>client};else w.eval(fs.readFileSync(path.join(root,'..',new URL(el.src).pathname.replace(/^\//,'')),'utf8'));el.onload();}catch(e){console.error(e);el.onerror();}},0);};
 w.eval([...html.matchAll(/<script src="([^"?]+)[^"]*"/g)].map(m=>fs.readFileSync(path.join(root,m[1]),'utf8')).join('\n'));
 for(const t0=Date.now();w.document.documentElement.classList.contains('connected-loading')&&Date.now()-t0<5000;)await wait(20);
 const $=id=>w.document.getElementById(id);assert.equal(w.document.documentElement.classList.contains('connected-loading'),false,$('connectionGate').textContent);await wait();
 return {w,$,calls,q:s=>w.document.querySelector(s),pick:(id,v)=>{$(id).value=v;assert.equal($(id).value,v,id);$(id).dispatchEvent(new w.Event('change',{bubbles:true}));}};
}
const shown=$=>['dashboardPage','libraryPage','facultyPage','collegeRankingPage','mockPage','performancePage','pomodoroPage','extraPage'].filter(id=>!$(id).hidden).join();
(async()=>{
 // Navigation for who has every section: one page at a time, each with its address; Preparatório opens on its last page.
 const names=w=>[...w.document.querySelectorAll('header nav button')].filter(b=>!b.hidden).map(b=>b.textContent),bar=w=>[...w.document.querySelectorAll('.mobile-tabs button')].filter(b=>!b.hidden).map(b=>b.textContent);
 {const {w,$,q}=await open({extras:true});
 assert.deepEqual(names(w),['Painel','Biblioteca','Provas','Ranking','Preparatório','Pomodoro','Cursos extras']);assert.deepEqual(bar(w),['Painel','Biblioteca','Provas','Ranking','Mais']);
 for(const [id,page,hash,nav] of [['navLibrary','libraryPage','#biblioteca'],['navFaculty','facultyPage','#provas'],['navCollegeRanking','collegeRankingPage','#ranking-faculdade'],['navPrep','mockPage','#simulados','navPrep'],['navPerformance','performancePage','#ranking','navPrep'],['navPomodoro','pomodoroPage','#pomodoro'],['navPrep','performancePage','#ranking','navPrep'],['navCourses','extraPage','#cursos'],['navDashboard','dashboardPage','#painel']]){
  $(id).click();await wait();assert.equal(shown($),page,id);assert.equal(w.location.hash,hash);assert.equal($('sectionTabs').hidden,!nav,id);
  assert.deepEqual([...w.document.querySelectorAll('header nav button.selected')].map(b=>b.id),[nav||id]);
  const phone=q(`.mobile-tabs [data-target=${nav||id}]`);if(phone)assert.equal(phone.getAttribute('aria-current'),'true');assert.equal(q('.mobile-tabs [data-more]').classList.contains('is-active'),!phone,id);
 }
 q('.mobile-sheet [data-target=navPrep]').click();await wait();assert.equal(shown($),'performancePage');assert.equal($('pomodoroSettingsEdit').hidden,false);
 assert.deepEqual([...w.PELEJA_MOBILE_NAV.order()],['navDashboard','navLibrary','navFaculty','navCollegeRanking','navMocks','navPerformance','navPomodoro']);
 // Losing the access while on one of them goes back to the Painel.
 w.PELEJA_SECTIONS.allow(false);await wait();assert.equal(shown($),'dashboardPage');assert.equal(q('.mobile-tabs [data-more]').hidden,true);w.close();}
 // For everyone else: four tabs, and the addresses of the hidden sections go to the Painel.
 for(const hash of ['#simulados','#ranking','#pomodoro','#cursos']){const {w,$}=await open({hash});assert.equal(shown($),'dashboardPage',hash);
  assert.deepEqual(names(w),['Painel','Biblioteca','Provas','Ranking']);assert.deepEqual(bar(w),['Painel','Biblioteca','Provas','Ranking']);
  assert.deepEqual([...w.PELEJA_MOBILE_NAV.order()],['navDashboard','navLibrary','navFaculty','navCollegeRanking']);assert.equal($('pomodoroSettingsEdit').hidden,true);
  // A session already on keeps its mini player, so it can be finished; it does not open the hidden page.
  if(hash==='#pomodoro'){w.PELEJA_POMODORO.actions.toggle();await wait();assert.equal($('pomoMini').hidden,false);$('pomoMini').querySelector('.pomo-mini-info').click();await wait();assert.equal(shown($),'dashboardPage');}
  w.close();}
 // Ranking of the college: the period only, undated exams included, exams and handouts apart, by discipline.
 {const {w,$,q}=await open({hash:'#ranking-faculdade'}),text=()=>$('collegeRankingContent').textContent,subject=s=>q(`[data-college-subject="${s}"]`);
 assert.equal(shown($),'collegeRankingPage','the address opens the page');assert.equal($('collegeRankingTitle').textContent,'8º período');
 assert.deepEqual([...$('collegeRankingSubjects').children].map(b=>b.textContent),['Todas as disciplinas','Emergências','Saúde Mental']);
 const order=()=>[...$('collegeRankingContent').querySelectorAll('[data-ranking-person]')].map(r=>r.dataset.rankingPerson).join();
 assert.equal(order(),'Eu,Ana');assert.match(text(),/80%/);assert.match(text(),/55%/);assert.doesNotMatch(text(),/45%/,'the 7th stays out');
 subject('Saúde Mental').click();assert.equal(order(),'Ana,Eu');subject('Emergências').click();assert.equal(order(),'Ana');
 q('[data-college-kind=materials]').click();assert.match(text(),/Ainda não há questões de apostila de Emergências/);assert.equal($('collegeRankingExamFilter').hidden,false);
 subject('all').click();assert.match(text(),/50%/);$('collegeRankingExam').value='PR2';$('collegeRankingExam').dispatchEvent(new w.Event('change',{bubbles:true}));assert.match(text(),/100%/);
 // Changing the period redraws it.
 q('#periodPanel [data-period="7"]').click();await wait(60);assert.equal($('collegeRankingTitle').textContent,'7º período');assert.equal(q('[data-college-subject="Saúde Mental"]'),null);assert.match(text(),/10%/);w.close();}
 // Preparatório: filters from what exists; the administrator labels an exam; grande área only in this ranking.
 {const {w,$,q,pick,calls}=await open({hash:'#simulados',role:'admin',extras:true}),list=()=>[...w.document.querySelectorAll('#mockList h3')].map(h=>h.textContent).join();
 assert.equal($('navCourses').hidden,false);assert.equal($('mockFilters').hidden,false);assert.equal(list(),'IAMSPE,Perito PI');assert.match($('mockList').textContent,/Concurso · FGV · 2024/);
 pick('mockKindFilter','concurso');assert.equal(list(),'Perito PI');pick('mockYearFilter','2026');assert.equal(list(),'');assert.equal($('mockFilterEmpty').hidden,false);assert.equal($('mockEmpty').hidden,true);$('mockFilterClear').click();assert.equal(list(),'IAMSPE,Perito PI');
 q('[data-mock-menu]').click();$('mockEdit').click();assert.equal($('mockKind').value,'residencia');$('mockBoard').value=' VUNESP ';$('mockForm').dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}));await wait(80);
 assert.deepEqual({...calls.find(c=>c[0]==='simulation_labels_set')[1]},{p_key:'res::a',p_kind:'residencia',p_board:'VUNESP',p_year:2026});pick('mockBoardFilter','VUNESP');assert.equal(list(),'IAMSPE');
 $('navPerformance').click();assert.ok(q('#performancePage [data-ranking-area="Pediatria"]'));assert.equal(q('#collegeRankingPage [data-ranking-area]'),null);w.close();}
 // Before the SQL runs: everything else works, Cursos extras stays, labels stay out, handouts say so.
 {const {w,$,q}=await open({old:true,role:'admin',hash:'#simulados'});assert.equal($('navCourses').hidden,false);assert.equal(w.document.querySelectorAll('#mockList h3').length,2);assert.equal($('mockFilters').hidden,true);
 q('[data-mock-menu]').click();$('mockEdit').click();assert.equal($('mockLabels').hidden,true);$('mockDialog').close();
 $('navCollegeRanking').click();assert.match($('collegeRankingContent').textContent,/80%/);q('[data-college-kind=materials]').click();assert.match($('collegeRankingContent').textContent,/ainda não está disponível/);w.close();}
 console.log('PASS sections: navigation, ranking per discipline of the period, labels and filters, Preparatório/Pomodoro/Cursos extras only for some, works before the SQL');
})().catch(e=>{console.error(e);process.exit(1);});
