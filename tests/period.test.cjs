// Study period: first run moves members to the 8th and tags the catalog as the 7th; later runs keep every choice.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8'),A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
(async()=>{const db=new PGlite();try{
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;grant usage on schema public,auth to authenticated,anon,service_role;`);
for(const f of ['supabase-schema.sql','supabase-upgrade.sql','supabase-cardio-due.sql'])await db.exec(read(f));
const one=async(sql,args)=>(await db.query(sql,args)).rows[0]?.r,as=id=>db.query("select set_config('request.uid',$1,false)",[id]);
const join=async(id,name)=>{await db.query("insert into public.access_allowlist(email,desired_role,active) values($1,'member',true) on conflict do nothing",[name+'@peleja.invalid']);await db.query('insert into auth.users(id,email) values($1,$2)',[id,name+'@peleja.invalid']);await db.query('insert into public.profiles(id,display_name,role) values($1,$2,$3) on conflict do nothing',[id,name,'member']);await db.query('insert into public.account_handles values($1,$2,true)',[id,name]);await db.query("insert into public.user_workspace(user_id,payload) values($1,'{\"materials\":[{\"id\":\"m7\",\"read\":true}],\"exams\":[]}')",[id]);};
await join(A,'vinicius');
const catalog={materials:[{id:'m7',subject:'HMP VII',period:'2026.2'},{id:'m7b',subject:'HMP VII'}],exams:[{id:'e7',subject:'HMP VII',type:'PR1',date:'2026-12-30',materialIds:['m7','m7b'],period:null}],simulations:[{id:'s1'}]};
await db.query('insert into public.academic_catalog(id,revision,payload) values(true,5,$1) on conflict(id) do update set revision=5,payload=excluded.payload',[JSON.stringify(catalog)]);
await db.exec(read('supabase-period.sql'));
let c=(await db.query('select * from public.academic_catalog')).rows[0];
assert.equal(Number(c.revision),6);assert.deepEqual(c.payload.materials,catalog.materials.map(m=>({...m,period:'7'})));assert.equal(c.payload.exams[0].period,'7');assert.deepEqual(c.payload.exams[0].materialIds,['m7','m7b']);assert.deepEqual(c.payload.simulations,catalog.simulations);
await join(B,'wilton');await as(A);await db.exec('set role authenticated');
assert.deepEqual(await one('select public.study_period() r'),{period:8,options:[7,8]});
assert.deepEqual(await one('select public.study_period_set(7) r'),{period:7,options:[7,8]},'back to the 7th, and the 8th is still there');
await assert.rejects(()=>db.query('select public.study_period_set(9)'),/Período indisponível/);
await assert.rejects(()=>db.query("update public.profiles set period=9 where id=$1",[A]),/permission denied/);
await one('select public.study_period_set(8) r');
await as(B);assert.deepEqual(await one('select public.study_period() r'),{period:null,options:[7]},'a newcomer is asked, with the 7th only');
await assert.rejects(()=>db.query('select public.study_period_set(8)'),/Período indisponível/);
assert.equal((await one('select public.study_period_set(7) r')).period,7);
// The Painel goal counts only the member's own period; the 8th has no exam yet.
const rows=await one("select public.study_progress_next('2026-12-22',array['x']) r"),row=id=>rows.find(r=>r.user_id===id);
assert.deepEqual([row(A).period,row(A).next.total,row(A).materials.total],[8,0,0]);
assert.deepEqual([row(B).period,row(B).next.total,row(B).next.done],[7,2,1]);
await db.exec('reset role');await db.exec(read('supabase-period.sql'));
assert.deepEqual((await db.query('select period,max_period from public.profiles order by id')).rows,[{period:8,max_period:8},{period:7,max_period:7}],'a second run moves nobody');
assert.equal(Number((await db.query('select revision from public.academic_catalog')).rows[0].revision),6);
await db.exec('set role anon');for(const f of ['study_period()','study_period_set(7)'])await assert.rejects(()=>db.query('select public.'+f),/permission denied/);
console.log('PASS study period: members to the 8th once, catalog tagged 7th, newcomer offered the 7th only, own choice only, Painel goal per period, repeat application');
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
