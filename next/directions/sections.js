// Header sections. Preparatório holds two pages (Simulados e provas, Ranking), each with its own button; the header
// button opens the one last used. Preparatório, Pomodoro and Cursos extras are only for some members (allow).
(()=>{
 const SECTIONS={navPrep:['navMocks','navPerformance']},RESTRICTED={navPrep:['mockPage','performancePage'],navPomodoro:['pomodoroPage'],navCourses:['extraPage']};
 const last={},tabs=$('sectionTabs');
 let allowed=true;
 const activePage=ids=>ids.find(id=>$(id).classList.contains('selected'));
 function sync(){
  let any=false;
  for(const [section,ids] of Object.entries(SECTIONS)){
   const page=activePage(ids),on=!!page;if(page)last[section]=page;any||=on;
   $(section).classList.toggle('selected',on);
   if(on)$(section).setAttribute('aria-current','true');else $(section).removeAttribute('aria-current');
   tabs.querySelector(`[data-section=${section}]`).hidden=!on;
  }
  tabs.hidden=!any;
 }
 const target=id=>SECTIONS[id]?last[id]||SECTIONS[id][0]:id;
 // The header button of a page: its own, or the one of its section.
 const owner=id=>Object.keys(SECTIONS).find(section=>SECTIONS[section].includes(id))||id;
 // Only hides the way in: what the member saved in these sections stays in the account.
 function allow(value){
  allowed=value;
  for(const id of Object.keys(RESTRICTED))$(id).hidden=!value;
  if($('pomodoroSettingsEdit'))$('pomodoroSettingsEdit').hidden=!value;
  if(!value&&Object.values(RESTRICTED).flat().some(id=>$(id)&&!$(id).hidden))showDashboard();
 }
 for(const section of Object.keys(SECTIONS))$(section).onclick=()=>$(target(section)).click();
 const observer=new MutationObserver(sync);
 for(const host of [tabs,app.querySelector('header nav')])observer.observe(host,{subtree:true,attributes:true,attributeFilter:['class']});
 sync();
 globalThis.PELEJA_SECTIONS={target,sync,allow,visible:id=>!$(owner(id)).hidden,opens:page=>allowed||!Object.values(RESTRICTED).flat().includes(page)};
})();
