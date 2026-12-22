globalThis.PELEJA_INSTALL_COURSES=({writer,allowed,saveChange,client,getUser})=>{
 let lastRemote=null,visible=true;
 const ids={};function indexCourses(){for(const key of Object.keys(ids))delete ids[key];for(const [key,c] of Object.entries(extraCatalog)){ids[key]=new Set(c.modules.flatMap(m=>m.lessons.map(l=>l.id)));extraWatched[key]??=new Set();}}
 function restoreChecks(){indexCourses();for(const key of Object.keys(ids)){extraWatched[key].clear();for(const row of lastRemote?.payload?.courses||[])if(ids[key].has(row.id))extraWatched[key].add(row.id);}}
 const catalog=PELEJA_INSTALL_COURSE_CATALOG({client,allowed,getUser,writer,saveChange,onCatalog:restoreChecks});
 // Without the section, no course is on: the Painel drops its cards too. Progress stays saved.
 const enrolledIn=extraAllowed;extraAllowed=key=>visible&&enrolledIn(key);
 indexCourses();
 const originalClick=$('extraPage').onclick;
 $('extraPage').onclick=event=>{
  const button=event.target.closest('[data-extra-check]');
  if(!button){originalClick(event);return;}
  const course=extraActive,id=button.dataset.extraCheck;
  if(writer.busy||writer.blocked||!extraAllowed(course)||!ids[course]?.has(id))return;
  const before=extraWatched[course].has(id);
  originalClick(event);
  saveChange({kind:'course',id,watched:!before},()=>{lastRemote=writer.snapshot;},null,()=>{
   before?extraWatched[course].add(id):extraWatched[course].delete(id);
   clearStudyEffects(button);
   if(!$('extraPage').hidden){if(extraActive===course)renderExtraModules();else if(!extraActive)renderExtraLanding();}
  });
 };
 return {
  load:()=>catalog.load(),
  get visible(){return visible;},
  show(value){visible=value;$('navCourses').hidden=!value;if(!value&&!$('extraPage').hidden)showDashboard();},
  reset(){catalog.reset();lastRemote=null;visible=true;$('navCourses').hidden=false;for(const watched of Object.values(extraWatched))watched.clear();extraActive=null;extraExpanded.clear();$('extraPage').replaceChildren();},
  hydrate(remote){
   lastRemote=remote;catalog.hydrate(remote);restoreChecks();
   if(!$('extraPage').hidden){if(extraActive)renderExtraModules();else renderExtraLanding();}
  }
 };
};
