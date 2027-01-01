// Form windows (SHEETS in app.js): tapping outside closes them, and on the phone they are pulled down to close.
// Both ask the window to cancel, the same road as Esc, so unsaved changes are still confirmed first.
(()=>{
 const outside=(dialog,event)=>{const box=dialog.getBoundingClientRect();return event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom;};
 function requestClose(dialog){
  if(dialog.dispatchEvent(new Event('cancel',{cancelable:true}))&&dialog.open)dialog.close();
 }
 // The press must also start outside: selecting text and letting go outside is not a request to close.
 let pressed=null;
 document.addEventListener('pointerdown',event=>{const d=event.target;pressed=d.matches?.(SHEETS)&&outside(d,event)?d:null;},true);
 document.addEventListener('click',event=>{const d=event.target;if(d===pressed&&d.open&&outside(d,event))requestClose(d);pressed=null;});

 const panelOf=target=>target.closest?.('.mobile-sheet-panel')||(isSheet(target.closest?.('dialog'))?target.closest('dialog'):null);
 const own='input,textarea,select,[contenteditable=true],.date-calendar,.filter-options-popup';
 // Only from the top of what scrolls: otherwise the finger is scrolling back up.
 const atTop=(target,panel)=>{for(let n=target;n;n=n.parentElement){if(n.scrollTop>0)return false;if(n===panel)return true;}return true;};
 let pull=null;
 function release(panel){panel.classList.remove('is-pulled');panel.style.transform='';}
 document.addEventListener('touchstart',event=>{
  pull=null;const panel=panelOf(event.target);
  if(!panel||event.touches.length!==1||event.target.closest(own)||!atTop(event.target,panel))return;
  pull={panel,x:event.touches[0].clientX,y:event.touches[0].clientY,time:Date.now(),by:0,on:false};
 },{passive:true});
 document.addEventListener('touchmove',event=>{
  if(!pull)return;const dx=event.touches[0].clientX-pull.x,dy=event.touches[0].clientY-pull.y;
  if(!pull.on){
   if(Math.hypot(dx,dy)<4)return;
   if(dy<=Math.abs(dx)||event.touches.length!==1){pull=null;return;}
   pull.on=true;pull.panel.classList.add('is-pulled');
  }
  if(event.cancelable)event.preventDefault();
  pull.by=Math.max(0,dy);pull.panel.style.transform=`translateY(${pull.by}px)`;
 },{passive:false});
 function end(cancelled){
  const p=pull;pull=null;if(!p?.on)return;
  const speed=p.by/Math.max(1,Date.now()-p.time),far=!cancelled&&(p.by>Math.min(140,p.panel.offsetHeight*.3)||(speed>.5&&p.by>30));
  if(!far){release(p.panel);return;}
  p.panel.classList.remove('is-pulled');void p.panel.offsetHeight; // its transition must be back on before it closes, or it just vanishes
  if(p.panel.matches('dialog'))requestClose(p.panel);else p.panel.dispatchEvent(new CustomEvent('sheet-close',{bubbles:true}));
  release(p.panel); // closed: it slides out from here; still open (confirming, saving): it comes back
 }
 document.addEventListener('touchend',()=>end(false));document.addEventListener('touchcancel',()=>end(true));

 // The keyboard covers the bottom of the page: the panel stands on top of it.
 const view=globalThis.visualViewport;
 view?.addEventListener('resize',()=>{const hidden=innerHeight-view.height*view.scale;document.documentElement.style.setProperty('--sheet-keyboard',(view.scale===1&&hidden>80?Math.round(hidden):0)+'px');});
})();
