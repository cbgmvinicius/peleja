// Form windows: outside tap and pull-down ask to cancel (unsaved changes still confirm), and a visible save needs no popup.
const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../next/directions'),read=n=>fs.readFileSync(path.join(root,n),'utf8'),html=read('index.html');
const w=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost:8786/directions/'}).window,$=id=>w.document.getElementById(id);
w.structuredClone=structuredClone;w.matchMedia=q=>({matches:q.includes('760px'),addEventListener(){}});
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
const taps=[];w.navigator.vibrate=ms=>taps.push(ms);
w.eval([...html.matchAll(/<script src="([^"?]+)[^"]*"/g)].map(m=>m[1]).filter(n=>!/^connected|release-check/.test(n)).map(read).join('\n')+';globalThis.T={openQuestions,acknowledge,SHEETS};');
const dialog=$('questionsDialog');dialog.getBoundingClientRect=()=>({left:0,right:390,top:300,bottom:800});Object.defineProperty(dialog,'offsetHeight',{value:500});
const press=(type,target,x,y)=>target.dispatchEvent(new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:y}));
const tap=(target,x,y)=>{press('pointerdown',target,x,y);press('click',target,x,y);};
const touch=(type,target,y)=>{const e=new w.Event(type,{bubbles:true,cancelable:true});e.touches=type==='touchend'?[]:[{clientX:100,clientY:y}];target.dispatchEvent(e);};
const pull=(target,by)=>{touch('touchstart',target,320);touch('touchmove',target,330);touch('touchmove',target,320+by);touch('touchend',target);};
const open=()=>{w.T.openQuestions();assert.ok(dialog.open);},title=$('questionsTitle');

open();tap(dialog,100,500);assert.ok(dialog.open,'a tap inside keeps it open');
press('pointerdown',$('questionsTotal'),100,500);press('click',dialog,100,100);assert.ok(dialog.open,'a press that started inside is not an outside tap');
tap(dialog,100,100);assert.equal(dialog.open,false,'a tap outside closes');

open();pull(title,20);assert.ok(dialog.open,'a short pull springs back');assert.equal(dialog.style.transform,'');
pull($('questionsTotal'),300);assert.ok(dialog.open,'a pull on a field does nothing');
dialog.scrollTop=50;pull(title,300);assert.ok(dialog.open,'scrolled down: the finger scrolls');dialog.scrollTop=0;
pull(title,300);assert.equal(dialog.open,false,'a long pull closes');

open();$('questionsTotal').value='10';pull(title,300);
assert.ok(dialog.open,'unsaved changes: still open');assert.ok($('confirmDialog').open,'and it asks first');assert.equal(dialog.style.transform,'','the panel comes back');
$('confirmAccept').click();assert.equal(dialog.open,false);

w.document.querySelector('[data-more]').click();const panel=w.document.querySelector('.mobile-sheet-panel');pull(panel.firstElementChild,300);
assert.equal(w.document.querySelector('.mobile-sheet').hidden,true,'"Mais" can be pulled down too');

w.T.acknowledge('Prova salva');assert.ok($('toast').hidden,'visible result: no popup');assert.equal($('announcer').textContent,'Prova salva');assert.equal(taps.length,1);
w.T.acknowledge('Assunto salvo','edit',false);assert.equal($('toast').hidden,false,'out of sight: the toast says it');assert.equal(taps.length,1);

// The list of windows lives in app.js (SHEETS) and in sheets.css: they must agree.
const css=read('sheets.css'),lists=[...css.matchAll(/:is\((#subjectDialog[^{]*?\]\))\)/g)].map(m=>m[1]);
assert.ok(lists.length>4);for(const list of lists)assert.equal(list,w.T.SHEETS);
console.log('PASS sheets: outside tap, pull-down, unsaved changes, "Mais", quiet confirmations, same window list in CSS and JS');w.close();
