(function(root){
'use strict';
const areaName=s=>s==='Medicina Preventiva / Saúde Coletiva'?'Medicina Preventiva':s;
function projectSimulations(source,userId){
 const names=new Map(source.profiles.map(p=>[p.id,p.display_name||'Usuário'])),photos=new Map((source.photos||[]).map(p=>[p.user_id,p.image_data]));
 const areas=stats=>Object.entries(stats||{}).map(([name,s])=>({name:areaName(name),q:s.answered,c:s.correct,w:s.wrong}));
 return source.catalogs.map(e=>{
  const questions=source.questions.filter(q=>q.simulation_key===e.key).sort((a,b)=>a.question_number-b.question_number),own=source.results.find(r=>r.simulation_key===e.key&&r.user_id===userId),answers=new Map(source.answers.filter(a=>a.simulation_key===e.key).map(a=>[a.question_number,a.answer]));
  const stale=(source.manual||[]).find(r=>r.simulation_key===e.key&&r.basis!==source.bases[e.key]);
  const ready=questions.length>0&&questions.every(q=>/^(A|B|C|D|E|X|ANULADA|ANULADO|ANUL)$/.test(q.official_answer||''));
  const label=(source.labels||[]).find(l=>l.key===e.key);
  return {kind:label?.kind||null,board:label?.board||null,year:label?.year||null,id:'s-'+Array.from(e.key,c=>c.codePointAt(0).toString(16)).join('-'),sourceKey:e.key,name:e.name,date:e.date,q:own?.total??questions.length,c:own?.correct??null,areas:areas(own?.area_stats),manualAreas:own?.mode==='quick',answers:own?.mode==='answers'?questions.map(q=>answers.get(q.question_number)||'-').join(''):null,answerKey:ready?questions.map(q=>/^(X|ANUL)/.test(q.official_answer)?'X':q.official_answer).join(''):'',questionAreas:questions.map(q=>areaName(q.accepted_area||'')),questionNumbers:questions.map(q=>q.question_number),basis:source.bases[e.key],staleQuick:stale?{correct:stale.correct,areas:areas(stale.area_stats)}:null,participants:source.results.filter(r=>r.simulation_key===e.key).map(r=>({userId:r.user_id,name:names.get(r.user_id)||'Usuário',photo:photos.get(r.user_id),q:r.total,c:r.correct,w:r.wrong,areas:areas(r.area_stats),me:r.user_id===userId}))};
 });
}
// Members who asked to be anonymous or out of the rankings (a member always sees their own row).
function applyRankingPrivacy(source,userId,privacy){
 const mode=new Map((privacy||[]).map(p=>[p.userId,p.mode])),hidden=id=>id!==userId&&mode.get(id)==='hidden',anon=id=>id!==userId&&mode.get(id)==='anonymous';
 const keep=rows=>(rows||[]).filter(r=>!hidden(r.user_id));
 source.profiles=source.profiles.filter(p=>!hidden(p.id)).map(p=>anon(p.id)?{...p,display_name:'Anônimo'}:p);
 source.photos=(source.photos||[]).filter(p=>!hidden(p.user_id)&&!anon(p.user_id));
 source.results=keep(source.results);source.university=keep(source.university);if(source.facultyMaterials)source.facultyMaterials=keep(source.facultyMaterials);
 return source;
}
// labels and facultyMaterials come from supabase-umbrellas.sql: null while it has not run, and the rest still loads.
async function loadSimulationData(client,userId){
 const pages=async(table,columns,order,own=false)=>{const result=[];for(let offset=0;;offset+=500){let query=client.from(table).select(columns);for(const field of order)query=query.order(field);if(own)query=query.eq('user_id',userId);const response=await query.range(offset,offset+499);if(response.error)throw response.error;result.push(...response.data);if(response.data.length<500)return result;}};
 const [profiles,catalogs,questions,answers,results,bases,photos,university,manual,labels,facultyMaterials]=await Promise.all([pages('profiles','id,display_name',['id']),pages('simulation_catalog','key,name,date',['key']),pages('simulation_questions','simulation_key,question_number,official_answer,accepted_area',['simulation_key','question_number']),pages('simulation_user_answers','simulation_key,question_number,answer',['simulation_key','question_number'],true),client.rpc('simulation_results_next'),client.rpc('simulation_bases'),pages('profile_photos','user_id,image_data',['user_id']).catch(()=>[]),pages('university_results','user_id,exam_key,exam_name,exam_date,area,total,correct,wrong',['user_id','exam_key']),pages('simulation_manual_results','user_id,simulation_key,total,correct,wrong,area_stats,basis',['user_id','simulation_key'],true),pages('simulation_catalog','key,kind,board,year',['key']).catch(()=>null),Promise.resolve(client.rpc('faculty_material_results')).then(r=>Array.isArray(r?.data)?r.data:null,()=>null)]);
 if(results.error)throw results.error;if(bases.error)throw bases.error;const privacy=await Promise.resolve(client.rpc('ranking_privacy_list')).catch(()=>({data:[]}));
 return applyRankingPrivacy({profiles,catalogs,questions,answers,results:results.data||[],bases:bases.data||{},photos,university,manual,labels,facultyMaterials},userId,Array.isArray(privacy?.data)?privacy.data:[]);
}
if(typeof module!=='undefined')module.exports={projectSimulations,loadSimulationData,applyRankingPrivacy};else root.PELEJA_SIMULATIONS={projectSimulations,loadSimulationData,applyRankingPrivacy};
})(globalThis);
