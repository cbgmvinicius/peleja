window.PELEJA_INSTALL_SIMULATIONS=({client,writer,getUser,allowed,saveChange,setSaving,refreshAccount,getPeriod=()=>({current:null,shows:()=>true})})=>{
 let generation=0,loaded=false,loading=null,recovery=null,rankingSource=null,loadedRevision=null;
 const canManage=e=>allowed()&&e?.sourceKey?.startsWith('res::')&&writer.snapshot?.catalog?.simulations?.some(s=>s.id===e.sourceKey.slice(5));
 const originalRender=renderMocks;
 renderMocks=()=>{originalRender();document.querySelectorAll('[data-mock-menu]').forEach(b=>b.hidden=!canManage(mockExams.find(e=>e.id===b.dataset.mockMenu)));document.querySelectorAll('[data-mock-result]').forEach(b=>b.disabled=writer.busy||writer.blocked);};
 mockParticipants=e=>e.participants||[];
 mockPersonAvatar=p=>/^data:image\/(png|jpeg|webp);base64,/.test(p.photo||'')?`<img class="ranking-avatar" src="${escapeHtml(p.photo)}" alt="" width="36" height="36">`:`<span class="ranking-avatar avatar-initial" aria-hidden="true">${escapeHtml(p.name.trim().charAt(0))}</span>`;
 function reset(){generation++;loaded=false;rankingSource=null;recovery=null;recover.hidden=true;loading=null;mockExams=[];mockAdminView=false;performanceId=null;$('mockList').replaceChildren();$('rankingContent').replaceChildren();$('collegeRankingContent').replaceChildren();$('performanceContent').replaceChildren();}
 async function load(){
  if(loading)return loading;const ticket=generation,owner=getUser(),revision=writer.snapshot?.revision;if(!owner)return;
  loading=(async()=>{try{const source=await PELEJA_SIMULATIONS.loadSimulationData(client,owner);if(ticket!==generation||owner!==getUser())return;
   rankingSource=source;mockExams=PELEJA_SIMULATIONS.projectSimulations(source,owner);mockLabelsReady=!!source.labels;mockAdminView=allowed();loaded=true;loadedRevision=revision;renderMocks();renderGeneralRanking();renderCollegeRanking();return true;
  }catch(error){if(ticket===generation&&owner===getUser()){loaded=false;for(const id of ['mockList','rankingContent','collegeRankingContent'])$(id).innerHTML='<p class="performance-missing">Não foi possível carregar. Use Atualizar para tentar novamente.</p>';toast('Não foi possível carregar os simulados','info');}return false;}finally{if(ticket===generation)loading=null;}})();return loading;
 }
 // Faculdade: results of the member's period, each with the discipline its exam or handout has in the catalog.
 collegeRankingData=()=>{
  const period=getPeriod(),catalog=(globalThis.PELEJA_CATALOG_EXAMS||[]).filter(e=>period.shows(e.period));
  const base={ready:loaded,period:period.current,subjects:[...new Set([...catalog.map(e=>e.subject),...data.map(m=>m.subject)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')),examTypes:[...new Set(catalog.map(e=>String(e.type||'').trim().toUpperCase()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true})),exams:[],materials:[]};
  const source=rankingSource;if(!source)return base;
  const names=new Map(source.profiles.map(p=>[p.id,p.display_name])),photos=new Map(source.photos.map(p=>[p.user_id,p.image_data])),byKey=new Map(catalog.map(e=>['fac::'+e.id,e]));
  const row=(r,extra)=>({userId:r.user_id,name:names.get(r.user_id)||'Usuário',photo:photos.get(r.user_id),me:r.user_id===getUser(),q:Number(r.total),c:Number(r.correct),w:Number(r.wrong),...extra});
  // An exam without a date still counts: the period is the time frame here.
  base.exams=source.university.filter(r=>byKey.has(r.exam_key)).map(r=>row(r,{subject:byKey.get(r.exam_key).subject,unit:r.exam_key}));
  base.materials=source.facultyMaterials?source.facultyMaterials.filter(r=>period.shows(r.period)).map(r=>row(r,{subject:r.subject,examType:r.exam_type??null,unit:r.subject})):null;
  return base;
 };
 const localShowMocks=showMocks,localShowRanking=showGeneralRanking,localShowCollege=showCollegeRanking;
 showMocks=()=>{localShowMocks();if(!loaded){$('mockList').innerHTML='<p class="performance-missing">Carregando…</p>';load();}};
 showGeneralRanking=()=>{localShowRanking();if(!loaded){$('rankingContent').innerHTML='<p class="performance-missing">Carregando…</p>';load();}};
 // A result or round saved since the last load is not in the totals yet: draw what there is and fetch again.
 showCollegeRanking=()=>{localShowCollege();if(!loaded)$('collegeRankingContent').innerHTML='<p class="performance-missing">Carregando…</p>';if(!loaded||(!writer.busy&&writer.snapshot?.revision!==loadedRevision))load();};
 $('navMocks').onclick=showMocks;$('navPerformance').onclick=showGeneralRanking;
 const baseOpen=openMock;openMock=(id=null,resultOnly=false)=>{if((!allowed()&&!resultOnly)||(!loaded&&resultOnly))return;baseOpen(id,resultOnly);const e=mockExams.find(x=>x.id===id);if(resultOnly&&e){$('mockTotal').value=e.questionNumbers.length;$('mockTotal').readOnly=true;updateMockWrong();if(e.staleQuick){$('mockCorrect').value=e.staleQuick.correct;$('mockError').textContent='O gabarito ou as áreas mudaram. Confira o resultado anterior e salve novamente.';$('mockError').hidden=false;}}remove.hidden=!resultOnly||e?.c==null;mockInitial=mockSnapshot();};
 const remove=document.createElement('button');remove.type='button';remove.className='editor-cancel danger-text';remove.textContent='Excluir meu resultado';remove.id='mockDeleteResult';remove.hidden=true;$('mockForm').querySelector('.editor-footer').prepend(remove);
 const recover=document.createElement('button');recover.type='button';recover.textContent='Recuperar resultado';recover.hidden=true;document.querySelector('.connection-notice').append(recover);
 recover.onclick=async()=>{if(!recovery||recovery.owner!==getUser())return;const draft=recovery;await refreshAccount();await load();if(getUser()!==draft.owner)return;const e=mockExams.find(e=>e.sourceKey===draft.key);if(!e)return;showMocks();openMock(e.id,true);setMockResultMode(draft.mode);$('mockAnswers').value=draft.answers;$('mockCorrect').value=draft.correct;draft.inputs.forEach((value,i)=>$('mockQuickAreas').querySelectorAll('input')[i].value=value);updateMockWrong();};
 async function send(e,args,optimistic,draft=null){
  if(writer.busy||writer.blocked)return;const owner=getUser(),ticket=generation,before=structuredClone(mockExams);let failed=false;
  optimistic();renderMocks();renderGeneralRanking();closeMock(true,()=>{if(!failed&&owner===getUser()&&ticket===generation){showMocks();if(args.p_mode==='delete')acknowledge('Resultado excluído');else celebrateMock(e,before.find(x=>x.id===e.id)?.c!=null);}});
  try{const request=writer.remote('save_simulation_attempt_next',args);setSaving(true);await request;if(owner!==getUser()||ticket!==generation)return;recovery=null;recover.hidden=true;loaded=false;await load();}
  catch(error){if(owner!==getUser()||ticket!==generation)return;failed=true;clearQuestionCelebration();mockExams=before;renderMocks();renderGeneralRanking();if(draft){recovery={...draft,owner,key:e.sourceKey};recover.hidden=false;}toast('Não foi possível confirmar o resultado. Atualize antes de tentar novamente.','info');}
  finally{if(owner===getUser()&&ticket===generation)setSaving(false);}
 }
 const rpcArgs=(e,mode)=>({p_key:e.sourceKey,p_mode:mode,p_answers:{},p_correct:null,p_areas:{},p_basis:e.basis});
 remove.onclick=()=>{const e=mockExams.find(x=>x.id===mockId);if(!e)return;confirmPeleja('Excluir meu resultado?',()=>send(e,rpcArgs(e,'delete'),()=>{e.c=null;e.areas=[];e.answers=null;e.participants=e.participants.filter(p=>!p.me);}),{description:'Somente o teu resultado deste simulado será removido.',accept:'Excluir',destructive:true});};
 const toBackendArea=name=>name==='Medicina Preventiva'?'Medicina Preventiva / Saúde Coletiva':name;
 async function saveLabels(id,labels){
  if(!labels||!mockLabelsReady)return true;
  const result=await client.rpc('simulation_labels_set',{p_key:'res::'+id,p_kind:labels.kind,p_board:labels.board,p_year:labels.year});return !result.error;
 }
 function catalogChange(kind,e,record,labels=null){
  if(!allowed()||(e&&!canManage(e))||writer.busy||writer.blocked)return;const before=structuredClone(mockExams),id=e?.sourceKey?.replace(/^res::/,'')||crypto.randomUUID(),change={kind:'catalog-'+kind,id,record};
  try{writer.previewCatalog(change);}catch(error){toast(error.message,'info');return;}
  closeMock(true);if($('mockKeyDialog').open)closeMockKey(true);
  if(kind==='delete-mock')mockExams=mockExams.filter(x=>x!==e);else if(!e){mockExams.push({id:'pending-'+id,sourceKey:'res::'+id,name:record.name,date:record.date,q:record.questions.length,c:null,areas:[],participants:[],questionNumbers:record.questions.map((_,i)=>i+1),questionAreas:[],answerKey:'',...labels});}else if(e){Object.assign(e,labels);e.name=record.name;e.date=record.date;e.q=record.questions.length;e.answerKey=record.questions.every(q=>q.correctAnswer)?record.questions.map(q=>q.correctAnswer==='ANULADA'?'X':q.correctAnswer).join(''):'';e.questionAreas=record.questions.map(q=>cleanMockArea(q.area));}
  renderMocks();saveChange(change,async()=>{const owner=getUser(),labelled=await saveLabels(id,labels).catch(()=>false);if(owner!==getUser())return;loaded=false;load();if(!labelled)toast('Prova salva, mas sem o tipo, a banca e o ano · tente editar de novo','info');else acknowledge(kind==='delete-mock'?'Prova excluída':'Prova salva','edit',onScreen($('mockList')));},null,()=>{mockExams=before;renderMocks();});
 }
 $('mockForm').onsubmit=event=>{
  event.preventDefault();if(writer.busy||writer.blocked||mockClosing||!$('mockForm').reportValidity())return;const e=mockExams.find(x=>x.id===mockId);
  if(!mockResultOnly){const q=Number($('mockTotal').value);if(!Number.isInteger(q)||q<1||q>1000){$('mockError').textContent='Use de 1 a 1000 questões.';$('mockError').hidden=false;return;}catalogChange('mock',e,{name:$('mockName').value.trim(),date:$('mockDate').value,questions:Array.from({length:q},(_,i)=>({correctAnswer:e?.answerKey?.[i]==='X'?'ANULADA':e?.answerKey?.[i]||'',area:toBackendArea(e?.questionAreas?.[i]||'')}))},{kind:$('mockKind').value||null,board:$('mockBoard').value.trim()||null,year:Number($('mockYear').value)||null});return;}
  if(!e)return;const detail=collectMockAnswers();if(detail?.error){$('mockError').textContent=detail.error;$('mockError').hidden=false;return;}
  const q=e.questionNumbers.length,c=detail?.c??Number($('mockCorrect').value);if(!Number.isInteger(c)||c<0||c>q)return;
  const args=rpcArgs(e,mockResultMode),areas=detail?.areas||[];
  if(mockResultMode==='answers')e.questionNumbers.forEach((n,i)=>args.p_answers[n]=detail.answers[i]);else{args.p_correct=c;for(const area of areas)args.p_areas[toBackendArea(area.name)]={total:area.q,correct:area.c};}
  const draft={mode:mockResultMode,answers:$('mockAnswers').value,correct:$('mockCorrect').value,inputs:[...$('mockQuickAreas').querySelectorAll('input')].map(x=>x.value)};
  send(e,args,()=>{e.q=q;e.c=c;e.areas=areas;e.answers=detail?.answers||null;e.manualAreas=mockResultMode==='quick';const own=e.participants.find(p=>p.me);e.participants=e.participants.filter(p=>!p.me).concat([{userId:getUser(),name:own?.name||$('profile').getAttribute('aria-label').replace('Perfil de ',''),photo:own?.photo,q,c,w:q-c,me:true,areas}]);},draft);
 };
 $('mockDelete').onclick=()=>{const e=mockExams.find(x=>x.id===mockMenuId);if(!allowed()||!e)return;confirmPeleja('Excluir prova?',()=>catalogChange('delete-mock',e),{description:'A prova e seus resultados serão removidos para todos.',accept:'Excluir',destructive:true});};
 $('mockKeyForm').onsubmit=event=>{event.preventDefault();if(!allowed()||!applyKeySequence())return;const e=mockExams.find(x=>x.id===keyExamId);if(!e)return;catalogChange('mock',e,{name:e.name,date:e.date,questions:keyDraft.map(q=>({correctAnswer:q.answer==='X'?'ANULADA':q.answer,area:toBackendArea(q.area)}))});};
 reset();return {reset,load};
};
