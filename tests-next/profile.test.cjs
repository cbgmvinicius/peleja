const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict');
const dom=new JSDOM('<div id="app"><button id="profile"></button><button id="profileSettings"></button><dialog id="settingsDialog"><button id="settingsClose"></button><section class="settings-section"></section></dialog></div>',{runScripts:'outside-only',url:'https://example.com/next/directions/'}),w=dom.window;
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.$=id=>w.document.getElementById(id);w.app=w.$('app');w.svg=()=>'';w.motion=()=>null;w.toast=()=>{};w.acknowledge=()=>{};
let name='Ana',photo=null,reauth=false,fail=false,updates=[],reloads=0;const session={user:{id:'own',email:'ana@example.com'}};
const client={from:table=>{let update;const q={select:()=>q,eq:(key,id)=>{assert.equal(id,'own');return q},update:value=>{update=value;return q},single:async()=>{if(fail)return {error:{}};assert.deepEqual(Object.keys(update),['display_name']);return {data:{id:'own',...update}}},maybeSingle:async()=>({data:photo?{image_data:photo}:null})};return q},rpc:async(name,args)=>{assert.equal(name,'save_profile_photo');photo=args.image_data;return {}},auth:{signInWithPassword:async args=>{reauth=true;return args.password==='correct'?{}:{error:{}}},updateUser:async args=>{assert.ok(reauth);updates.push(args);return {data:{user:session.user}}}}};
w.eval("var closed=0,confirms=[],previewPrefs={dark:false};function closeSettings(){closed++}function openSettings(){}function applyPreviewPrefs(){}function savePreviewPrefs(){}function confirmPeleja(t,a,o){confirms.push([t,a,o])}");
w.eval(fs.readFileSync(require('path').join(__dirname,'../next/directions/connected-profile.js'),'utf8'));
const profile=w.PELEJA_INSTALL_PROFILE({client,getSession:()=>session,getName:()=>name,onName:value=>name=value,onReload:()=>reloads++});const tick=()=>new Promise(r=>setTimeout(r,10));
(async()=>{w.$('accountEdit').click();await tick();w.$('accountNameEdit').value='Ana Silva';w.$('accountProfileForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();assert.equal(name,'Ana Silva');assert.equal(reloads,1);
fail=true;w.$('accountNameEdit').value='Falha';w.$('accountProfileForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();assert.equal(name,'Ana Silva');assert.match(w.$('accountFeedback').textContent,/Não foi possível/);fail=false;
w.$('accountOldPassword').value='correct';w.$('accountNewPassword').value='new-test-password';w.$('accountConfirmPassword').value='different';w.$('accountPasswordForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();assert.equal(updates.length,0);
w.$('accountConfirmPassword').value='new-test-password';w.$('accountPasswordForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();assert.equal(updates[0].password,'new-test-password');assert.equal(w.$('accountNewPassword').value,'');
w.$('accountEmail').value='new@example.com';w.$('accountEmailPassword').value='wrong';w.$('accountEmailForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();assert.equal(updates.length,1);
w.$('accountEmailPassword').value='correct';w.$('accountEmailForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();assert.equal(updates[1].email,'new@example.com');assert.match(w.$('accountFeedback').textContent,/Confirme/);
// Closing: autofilled fields are not changes; discarding also undoes an appearance change.
w.openSettings();await tick();w.$('accountOldPassword').value='autofilled';w.previewPrefs.dark=true;w.closeSettings();assert.equal(w.eval('confirms.length'),0);assert.equal(w.eval('closed'),1);assert.equal(w.previewPrefs.dark,true);
w.previewPrefs.dark=false;w.openSettings();await tick();const field=w.$('accountNameEdit');field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'x',bubbles:true}));field.value='Outro';w.closeSettings();assert.equal(w.eval('confirms.length'),1);assert.equal(w.eval('closed'),1);
w.previewPrefs.dark=true;w.closeSettings();const [title,discard,options]=w.eval('confirms[1]');assert.match(title,/Descartar/);assert.match(options.description,/aparência/);discard();assert.equal(w.previewPrefs.dark,false);assert.equal(w.eval('closed'),2);
console.log('PASS settings close ignores autofill, asks only after typing, and discarding reverts appearance');
// Photo: saved as soon as it is chosen; any image the browser can open (HEIC with an empty type too); a format it
// cannot open says so; removing saves right away.
w.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},drawImage(){},set fillStyle(v){}});w.HTMLCanvasElement.prototype.toDataURL=()=>'data:image/jpeg;base64,QUJD';
const pick=async file=>{Object.defineProperty(w.$('accountPhotoFile'),'files',{value:[file],configurable:true});w.$('accountPhotoFile').dispatchEvent(new w.Event('change'));await tick();await tick();};
w.createImageBitmap=async()=>({width:400,height:300,close(){}});photo=null;
await pick(new w.File(['x'],'IMG_0001.HEIC',{type:''}));
assert.equal(photo,'data:image/jpeg;base64,QUJD','saved without pressing Salvar');assert.match(w.$('accountFeedback').textContent,/Foto atualizada/);
w.createImageBitmap=async()=>{throw Error('no')};w.Image=class{set src(v){}decode(){return Promise.reject(Error('no'))}};photo='before';
await pick(new w.File(['x'],'foto.heic',{type:'image/heic'}));
assert.equal(photo,'before','nothing saved');assert.match(w.$('accountFeedback').textContent,/não abre esse formato/);
w.$('accountRemovePhoto').click();await tick();assert.equal(photo,null,'removing saves right away');assert.match(w.$('accountFeedback').textContent,/Foto removida/);
console.log('PASS profile photo: saved on choose, HEIC/empty type accepted when it decodes, clear message when it cannot, remove saves');
profile.reset();assert.equal(w.$('accountDialog').hidden,true);assert.equal(w.$('accountEmail').value,'');console.log('PASS own profile save/failure, password confirmation, current-password check, email confirmation, logout cleanup');w.close();})().catch(e=>{console.error(e);w.close();process.exitCode=1});
