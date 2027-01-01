// Study period: which one the member is in, the question on first access and the panel in Configurações.
// The server (study_period) says the current one and which can be chosen; the screens filter by it.
globalThis.PELEJA_INSTALL_PERIOD=({client,getUser,ready,onChange})=>{
 let current=null,options=[],loaded=false,busy=false;
 const ordinal=n=>`${n}º período`;
 app.insertAdjacentHTML('beforeend',`<dialog id="periodDialog" class="settings-dialog" aria-labelledby="periodTitle"><div class="settings-heading"><h2 id="periodTitle">Em que período você está?</h2></div><p id="periodNote"></p><div class="privacy-options" role="radiogroup" aria-labelledby="periodTitle"></div><p class="privacy-feedback" role="status"></p></dialog>`);
 const dialog=$('periodDialog'),panel=document.createElement('section');
 panel.id='periodPanel';panel.hidden=true;panel.className='settings-section';
 panel.innerHTML='<h2 class="settings-panel-title">Período</h2><div class="settings-card"><h3>Seu período</h3><p class="settings-card-note">Biblioteca, Provas e Ranking mostram só este período. Seu histórico dos outros continua salvo: volte a eles por aqui.</p><div class="privacy-options" role="radiogroup" aria-label="Seu período"></div><p class="privacy-feedback" role="status"></p></div>';
 globalThis.PELEJA_PERIOD_SETTINGS=panel;
 const hosts=[dialog,panel];
 const feedback=text=>hosts.forEach(h=>{h.querySelector('.privacy-feedback').textContent=text;});
 function draw(){
  for(const host of hosts)host.querySelector('.privacy-options').replaceChildren(...options.map(n=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(n===current));b.dataset.period=n;b.disabled=busy;b.innerHTML='<span class="privacy-dot" aria-hidden="true"></span><span><strong></strong></span>';b.querySelector('strong').textContent=ordinal(n);return b;}));
  $('periodNote').textContent=(options.length===1?`Por enquanto, só o ${ordinal(options[0])} tem material. `:'')+'Biblioteca, Provas e Ranking mostram só o período escolhido. Dá para mudar em Configurações.';
  document.querySelector('#subjectForm .editor-kicker').textContent='BIBLIOTECA'+(current?` · ${ordinal(current).toUpperCase()}`:'');
  document.querySelector('#facultyForm .editor-kicker').textContent='FACULDADE'+(current?` · ${ordinal(current).toUpperCase()}`:'');
 }
 function load(value){
  if(!value||!Array.isArray(value.options))return; // not answered: keep what was known (nothing known = no filter)
  current=Number.isInteger(value.period)?value.period:null;options=value.options.filter(Number.isInteger);loaded=true;draw();
 }
 async function choose(n){
  if(busy||(n===current&&!dialog.open))return;
  if(!ready()){feedback('Aguarde o salvamento terminar e tente de novo.');return;}
  const owner=getUser();busy=true;feedback('');draw();
  try{
   const r=await client.rpc('study_period_set',{p_period:n});if(r.error)throw r.error;
   if(owner!==getUser())return;
   load(r.data);if(dialog.open)dialog.close();onChange();acknowledge(`Mostrando o ${ordinal(n)}`);
  }catch{if(owner===getUser())feedback('Não foi possível salvar. Tente novamente.');}
  finally{busy=false;draw();}
 }
 for(const host of hosts)host.querySelector('.privacy-options').onclick=event=>{const b=event.target.closest('[data-period]');if(b)choose(Number(b.dataset.period));};
 dialog.addEventListener('cancel',event=>event.preventDefault());
 // An empty period says so, instead of blaming the filters.
 const empty=$('empty'),filterText=empty.firstChild.textContent,clearText=$('emptyClear').textContent;
 const baseContent=renderContent;renderContent=function(){baseContent();const none=!!current&&!data.length;empty.firstChild.textContent=none?`Ainda não há assuntos do ${ordinal(current)}. `:filterText;$('emptyClear').textContent=none?'Trocar período':clearText;};
 const clear=$('emptyClear').onclick;$('emptyClear').onclick=event=>{if(current&&!data.length){openSettings();$('periodSettingsEdit').click();$('settingsDialog').dataset.view='panel';}else clear(event);};
 const baseFaculty=renderFacultyPage;renderFacultyPage=function(){baseFaculty();if(current&&!facultyRecords.length)$('facultyEmpty').querySelector('p').textContent=`Ainda não há provas do ${ordinal(current)}.`;};
 draw();
 return {
  get current(){return current;},load,
  // Untagged items (from before the periods) show everywhere, so nothing disappears silently.
  shows:value=>!current||!/^\d{1,2}$/.test(value??'')||Number(value)===current,
  ask(){if(loaded&&!current&&options.length&&!dialog.open)dialog.showModal();},
  reset(){current=null;options=[];loaded=false;busy=false;feedback('');if(dialog.open)dialog.close();draw();}
 };
};
