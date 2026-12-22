// Faculdade / Preparatório on the server: handout totals per period and discipline, exam labels, Cursos extras.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8'),A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333';
(async()=>{const db=new PGlite();try{
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;grant usage on schema public,auth to authenticated,anon,service_role;`);
for(const f of ['supabase-schema.sql','supabase-upgrade.sql'])await db.exec(read(f));
const as=id=>db.query("select set_config('request.uid',$1,false)",[id]);
const round=(questions,correct)=>({id:'r'+questions,date:'2026-12-01',questions,correct,wrong:questions-correct,notes:'PRIVATE'});
const join=async(id,name,role,payload)=>{await db.query("insert into public.access_allowlist(email,desired_role,active) values($1,$2,true) on conflict do nothing",[name+'@peleja.invalid',role]);await db.query('insert into auth.users(id,email) values($1,$2)',[id,name+'@peleja.invalid']);await db.query('insert into public.profiles(id,display_name,role) values($1,$2,$3) on conflict(id) do update set role=excluded.role',[id,name,role]);await db.query('insert into public.account_handles values($1,$2,true) on conflict do nothing',[id,name]);await db.query('insert into public.user_workspace(user_id,payload) values($1,$2) on conflict(user_id) do update set payload=excluded.payload',[id,JSON.stringify(payload)]);};
// "Pediatria" exists in both periods; h7 is in two exams of different types.
const catalog={simulations:[],materials:[{id:'h7',subject:'HMP VII',period:'7'},{id:'p7',subject:'Pediatria',period:'7'},{id:'p8',subject:'Pediatria',period:'8'}],exams:[{id:'e1',subject:'HMP VII',type:'PR1',period:'7',materialIds:['h7']},{id:'e2',subject:'HMP VII',type:' pf ',period:'7',materialIds:['h7']}]};
await db.query('insert into public.academic_catalog(id,revision,payload) values(true,1,$1) on conflict(id) do update set payload=excluded.payload',[JSON.stringify(catalog)]);
await join(A,'vinicius','admin',{materials:[{id:'h7',questionEntries:[round(10,7),round(5,5)]},{id:'p7',questionEntries:[round(4,1)]},{id:'p8',questionEntries:[round(6,6)]},{id:'gone',questionEntries:[round(99,9)]}],questionSessions:[{...round(20,10),subject:'HMP VII'},{...round(3,3),subject:'Pediatria'}]});
await join(B,'jonas','member',{materials:[{id:'h7',questionEntries:[round(8,8)]}]});
await db.query("insert into public.simulation_catalog(key,name,date,created_by) values('res::a','IAMSPE 2026 - ACESSO DIRETO','2026-11-29',$1),('res::b','SIMULADO 01 (UNIFACID/IDOMED)','2026-09-28',$1),('res::c','Outra prova','2026-09-28',$1)",[A]);
await db.exec(read('supabase-umbrellas.sql'));
const labels=async()=>(await db.query('select key,kind,board,year from public.simulation_catalog order by key')).rows;
assert.deepEqual(await labels(),[{key:'res::a',kind:'residencia',board:null,year:2026},{key:'res::b',kind:'simulado',board:'IDOMED',year:2026},{key:'res::c',kind:null,board:null,year:null}]);
const extras=async()=>(await db.query('select id,extra_courses e from public.profiles order by id')).rows.map(r=>r.e);
assert.deepEqual(await extras(),[true,false]);
await as(B);await db.exec('set role authenticated');
const load=async()=>(await db.query('select public.faculty_material_results() r')).rows[0].r;
const rows=await load(),pick=(u,subject,period,type)=>{const r=rows.filter(r=>r.user_id===u&&r.subject===subject&&r.period===period&&r.exam_type===type);assert.ok(r.length<=1);return r[0]&&[r[0].total,r[0].correct,r[0].wrong];};
assert.deepEqual(pick(A,'HMP VII','7',null),[35,22,13],'both rounds once, plus the standalone one');
assert.deepEqual(pick(A,'HMP VII','7','PR1'),[15,12,3]);assert.deepEqual(pick(A,'HMP VII','7','PF'),[15,12,3]);
assert.deepEqual(pick(A,'Pediatria','7',null),[4,1,3]);assert.deepEqual(pick(A,'Pediatria','8',null),[6,6,0],'same name, another period');
assert.deepEqual(pick(A,'Pediatria',null,null),[3,3,0],'a round that could be of either period says so');
assert.deepEqual(pick(B,'HMP VII','7',null),[8,8,0]);assert.ok(!JSON.stringify(rows).includes('PRIVATE'));
await assert.rejects(()=>db.query("select public.simulation_labels_set('res::c','concurso','FGV',2024)"),/Acesso negado/);
await assert.rejects(()=>db.query('update public.profiles set extra_courses=true'),/permission denied/);
await as(A);const set=(...a)=>db.query('select public.simulation_labels_set($1,$2,$3,$4)',a);
await set('res::c','concurso',' FGV ',2024);await set('res::b',null,'',null);
for(const [args,error] of [[['res::c','outro',null,null],/Tipo inválido/],[['res::c',null,null,1900],/Ano inválido/],[['res::x',null,null,null],/não encontrado/]])await assert.rejects(()=>set(...args),error);
await db.exec('reset role');await db.query('update public.profiles set extra_courses=(id=$1)',[B]);
// A second run keeps what people chose since.
await db.exec(read('supabase-umbrellas.sql'));assert.deepEqual((await labels())[2],{key:'res::c',kind:'concurso',board:'FGV',year:2024});assert.deepEqual(await extras(),[false,true]);
await join(C,'tiago','member',{});assert.equal((await extras())[2],false,'newcomers start without Cursos extras');
await db.exec('set role anon');await assert.rejects(load,/permission denied/);await assert.rejects(()=>set('res::c',null,null,null),/permission denied/);
console.log('PASS umbrellas on the server: handout totals per period and discipline, labels by the admin only, Cursos extras, repeat runs, anonymous denied');
}finally{await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
