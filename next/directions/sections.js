// The two umbrellas of the header: Faculdade (Biblioteca, Provas, Ranking) and Preparatório (Simulados e provas,
// Ranking). Each page keeps its own button; the header button opens the page last used in its section.
(()=>{
 const SECTIONS={navCollege:['navLibrary','navFaculty','navCollegeRanking'],navPrep:['navMocks','navPerformance']};
 const last={},tabs=$('sectionTabs');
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
 for(const section of Object.keys(SECTIONS))$(section).onclick=()=>$(target(section)).click();
 const observer=new MutationObserver(sync);
 for(const host of [tabs,app.querySelector('header nav')])observer.observe(host,{subtree:true,attributes:true,attributeFilter:['class']});
 sync();
 globalThis.PELEJA_SECTIONS={target,sync};
})();
