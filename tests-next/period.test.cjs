// Study period on screen: filter, empty 8th, first-access question, settings, and new content tagged with the period.
const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../next/directions'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),wait=ms=>new Promise(r=>setTimeout(r,ms));
async function open(state){
 const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost:8786/directions/?account=real'}),w=dom.window;
 w.structuredClone=structuredClone;w.TextEncoder=TextEncoder;w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const remote=state.remote={revision:1,catalog_revision:1,catalog:{simulations:[],materials:[{id:'m7',title:'H01 SETIMO',subject:'HMP VII',classDate:'2026-10-10',period:'7'}],exams:[{id:'e7',subject:'HMP VII',type:'PR1',date:'2099-12-30',materialIds:['m7'],period:'7'}]},payload:{materials:[{id:'m7',read:true,questionEntries:[{id:'q1',questions:10,correct:7,wrong:3}]}],exams:[],simulations:[],courses:[],questionSessions:[]}};
 state.extra?.(remote.catalog);
 const query=data=>{const q={eq:()=>q,select:()=>q,maybeSingle:async()=>({data}),then:f=>Promise.resolve({data:[]}).then(f)};return q;};
 const client={auth:{onAuthStateChange:fn=>fn('INITIAL_SESSION',{user:{id:'me'}})},from:t=>query(t==='profiles'?{id:'me',display_name:'Eu',role:state.role||'member'}:null),rpc:async(name,args)=>{
  if(name==='has_peleja_access')return {data:true};if(name==='get_workspace')return {data:structuredClone(remote)};
  if(name==='study_period')return state.fail?{error:Error('x')}:{data:{period:state.period,options:state.options}};
  if(name==='study_period_set'){state.period=args.p_period;return {data:{period:state.period,options:state.options}};}
  if(name==='save_workspace'){remote.payload=structuredClone(args.p_payload);if(args.p_publish_catalog){state.published=args.p_payload;remote.catalog_revision++;}remote.revision++;return {data:{revision:remote.revision,catalog_revision:remote.catalog_revision}};}
  if(name==='study_progress_next')return {data:[7,8].map(p=>({user_id:'p'+p,name:'Colega '+p,period:p,has_data:true,materials:{done:1,total:2},next:{done:1,total:2},courses:{done:1,total:2}}))};
  return {data:[]};}};
 const append=w.document.head.append.bind(w.document.head);
 w.document.head.append=el=>{append(el);if(el.tagName==='SCRIPT')setTimeout(()=>{try{if(el.src.startsWith('https:'))w.supabase={createClient:()=>client};else w.eval(fs.readFileSync(path.join(root,'..',new URL(el.src).pathname.replace(/^\//,'')),'utf8'));el.onload();}catch(e){console.error(e);el.onerror();}},0);};
 w.eval([...html.matchAll(/<script src="([^"?]+)[^"]*"/g)].map(m=>fs.readFileSync(path.join(root,m[1]),'utf8')).join('\n'));
 for(const t0=Date.now();w.document.documentElement.classList.contains('connected-loading')&&Date.now()-t0<5000;)await wait(20);
 const $=id=>w.document.getElementById(id);assert.equal(w.document.documentElement.classList.contains('connected-loading'),false,$('connectionGate').textContent);
 return {w,$,submit:id=>$(id).dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true})),pick:(id,v)=>{$(id).value=v;assert.equal($(id).value,v,id);$(id).dispatchEvent(new w.Event('change',{bubbles:true}));}};
}
(async()=>{
 // Newcomer: asked once, only the 7th.
 {const state={period:null,options:[7]},{w,$}=await open(state);await wait(30);
 assert.equal($('periodDialog').open,true);assert.match($('periodNote').textContent,/só o 7º período tem material/);
 const buttons=$('periodDialog').querySelectorAll('[data-period]');assert.equal(buttons.length,1);buttons[0].click();await wait(40);
 assert.equal(state.period,7);assert.equal($('periodDialog').open,false);$('navLibrary').click();$('clear').click();assert.match($('library').textContent,/SETIMO/);w.close();}
 // 8th without material: says so, history untouched, back to the 7th from there; Painel compares inside the period.
 {const state={period:8,options:[7,8]},{w,$}=await open(state);await wait(30);
 assert.equal($('periodDialog').open,false);assert.match($('dashboardRanking').textContent,/Colega 8/);assert.doesNotMatch($('dashboardRanking').textContent,/Colega 7/);
 assert.equal(w.eval('cardioExamDates().join()'),'2099-12-30','the course schedule still follows every exam');
 $('navLibrary').click();$('clear').click();assert.equal($('library').textContent,'');assert.match($('empty').textContent,/Ainda não há assuntos do 8º período/);
 $('navFaculty').click();assert.match($('facultyEmpty').textContent,/Ainda não há provas do 8º período/);
 $('navLibrary').click();$('emptyClear').click();assert.equal($('settingsDialog').open,true);assert.equal($('periodPanel').hidden,false);
 $('periodPanel').querySelector('[data-period="7"]').click();await wait(40);assert.equal(state.period,7);$('clear').click();assert.match($('library').textContent,/SETIMO/);assert.match($('library').textContent,/Questões10/);assert.equal(state.remote.revision,1,'nothing personal rewritten');w.close();}
 // Administrator in the 8th: a new discipline and subject, then its exam, all tagged 8; the 7th stays in the catalog.
 {const state={period:8,options:[7,8],role:'admin'},{w,$,submit,pick}=await open(state);
 $('new').click();w.document.querySelector('[data-create=subject]').click();assert.match(w.document.querySelector('#subjectForm .editor-kicker').textContent,/8º PERÍODO/);
 assert.deepEqual([...$('editorSubject').options].map(o=>o.text),['Selecione','Nova disciplina…'],'no 7th disciplines offered');
 $('editorName').value='H01 OITAVO';pick('editorSubject','__new');assert.equal($('editorSubjectNewField').hidden,false);submit('subjectForm');assert.equal($('subjectDialog').open,true,'needs a name');
 $('editorSubjectNew').value=' HMP  VIII ';$('editorSubjectNew').dispatchEvent(new w.Event('input'));submit('subjectForm');await wait(40);
 let added=state.published.materials.find(m=>m.title==='H01 OITAVO');assert.deepEqual([added.subject,added.period,added.specialty],['HMP VIII','8','']);assert.equal(state.published.materials.find(m=>m.id==='m7').period,'7');assert.equal(state.published.materials.find(m=>m.id==='m7').read,true);
 $('new').click();w.document.querySelector('[data-create=college]').click();pick('facultyDiscipline','HMP VIII');pick('facultyType','PR1');$('facultySubjects').querySelector('input').checked=true;submit('facultyForm');await wait(40);
 assert.deepEqual(state.published.exams.map(e=>e.period),['7','8']);w.close();}
 // Subjects and exams without a date yet: listed as "Sem data", still ahead, editable without inventing one.
 {const state={period:8,options:[7,8],role:'admin',extra:c=>{c.materials.push({id:'m8',title:'DIP01 FEBRE',subject:'DIP',classDate:null,period:'8'});c.exams.push({id:'e8',subject:'DIP',type:'PR1.1',date:null,materialIds:['m8'],period:'8'});}},{w,$,submit}=await open(state);await wait(30);
 $('navLibrary').click();assert.equal($('exam').value,'next');assert.match($('library').textContent,/DIP01 FEBRE/,'the default filter is not empty');assert.match($('library').textContent,/Sem data/);
 const row=$('library').querySelector('[data-row]').dataset.row;$('navFaculty').click();const exam=$('facultyList').querySelector('[data-exam]').dataset.exam;assert.match($('facultyList').textContent,/Sem data/);assert.doesNotMatch(w.document.body.textContent,/Invalid Date/);
 assert.deepEqual(w.eval("orderedFaculty([{date:'',subject:'S'},{date:'2020-01-01',subject:'P'},{date:'2099-01-01',subject:'D'}],'2026-12-22').map(e=>e.subject)").join(''),'DSP','dated ahead, undated, past');
 w.openEditor(row);assert.equal($('editorDate').value,'');$('editorDrive').value='https://drive.google.com/file/d/abc/view';submit('subjectForm');await wait(40);
 const saved=state.published.materials.find(m=>m.id==='m8');assert.deepEqual([saved.classDate,saved.driveUrl,saved.period],[null,'https://drive.google.com/file/d/abc/view','8']);assert.deepEqual([...state.published.exams.find(e=>e.id==='e8').materialIds],['m8'],'still in its exam');
 w.openFaculty(exam);assert.equal($('facultyDate').value,'');$('facultyDate').value='2027-04-05';submit('facultyForm');await wait(40);assert.equal(state.published.exams.find(e=>e.id==='e8').date,'2027-04-05');w.close();}
 // No answer about the period (older database): everything shows and nobody is asked.
 {const {w,$}=await open({fail:true});await wait(30);assert.equal($('periodDialog').open,false);$('navLibrary').click();$('clear').click();assert.match($('library').textContent,/SETIMO/);w.close();}
 console.log('PASS study period on screen: first-access question, one period in Biblioteca/Provas/Painel, empty 8th, switch in settings, new content tagged, no filter without an answer');
})().catch(e=>{console.error(e);process.exit(1);});
