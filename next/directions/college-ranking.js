// Ranking of the Faculdade: only the member's period, split into exams and handouts, by discipline.
// The rows come from connected-simulations.js; here is the page and how the rows become a classification.
let collegeRankingKind='exams',collegeRankingSubject='all',collegeRankingExam='all';
app.querySelector('main').insertAdjacentHTML('beforeend',`<section id="collegeRankingPage" aria-label="Ranking da Faculdade" hidden><div class="ranking-shell"><div class="ranking-header"><h2 id="collegeRankingTitle">Classificação</h2><div id="collegeRankingKinds" class="sliding-tabs" role="group" aria-label="Origem dos resultados"><span class="sliding-thumb" aria-hidden="true"></span><button type="button" data-college-kind="exams">Provas</button><button type="button" data-college-kind="materials">Apostilas</button></div></div><div id="collegeRankingSubjects" class="ranking-areas" role="group" aria-label="Disciplina"></div><div id="collegeRankingExamFilter" class="filters college-exam-filter" hidden><select id="collegeRankingExam" aria-label="Prova dos assuntos"></select></div><div id="collegeRankingContent"></div></div></section>`);
// {ready,period,subjects,examTypes,exams:[row],materials:[row]|null}; row: {userId,name,photo,me,subject,examType,unit,q,c,w}
let collegeRankingData=()=>({ready:true,period:null,subjects:[],examTypes:[],exams:[],materials:[]});
function aggregateCollegeRanking(rows,{subject='all',exam=undefined}={}){
 const people=new Map();
 for(const row of rows){
  if(!(row.q>0)||(subject!=='all'&&row.subject!==subject)||(exam!==undefined&&(row.examType??null)!==exam))continue;
  const p=people.get(row.userId)||{userId:row.userId,name:row.name,photo:row.photo,me:row.me,q:0,c:0,w:0,units:new Set()};
  p.q+=row.q;p.c+=row.c;p.w+=row.w;p.units.add(row.unit);p.count=p.units.size;people.set(row.userId,p);
 }
 return [...people.values()];
}
function renderCollegeRanking(){
 const source=collegeRankingData(),materials=collegeRankingKind==='materials';
 if(!source.subjects.includes(collegeRankingSubject))collegeRankingSubject='all';
 if(!source.examTypes.includes(collegeRankingExam))collegeRankingExam='all';
 $('collegeRankingTitle').textContent=source.period?`${source.period}º período`:'Classificação';
 syncSlidingTabs($('collegeRankingKinds'),'collegeKind',collegeRankingKind);
 $('collegeRankingSubjects').innerHTML=[['all','Todas as disciplinas'],...source.subjects.map(s=>[s,s])].map(([id,label])=>`<button type="button" data-college-subject="${escapeHtml(id)}" aria-pressed="${id===collegeRankingSubject}">${escapeHtml(label)}</button>`).join('');
 $('collegeRankingSubjects').hidden=!source.subjects.length;
 $('collegeRankingExam').replaceChildren(new Option('Assuntos de todas as provas','all'),...source.examTypes.map(t=>new Option('Assuntos da '+t,t)));$('collegeRankingExam').value=collegeRankingExam;
 $('collegeRankingExamFilter').hidden=!materials||!source.examTypes.length;
 if(!source.ready)return;
 const host=$('collegeRankingContent'),rows=materials?source.materials:source.exams,before=captureListMotion(host,'[data-ranking-person]','data-ranking-person');
 const people=rows?aggregateCollegeRanking(rows,{subject:collegeRankingSubject,...(materials?{exam:collegeRankingExam==='all'?null:collegeRankingExam}:{})}):[];
 const where=collegeRankingSubject==='all'?(source.period?` do ${source.period}º período`:''):` de ${collegeRankingSubject}`;
 host.innerHTML=people.length?mockClassification(people,true,null,materials?'Disciplinas':'Provas'):`<p class="performance-missing">${rows?escapeHtml(`Ainda não há ${materials?'questões de apostila':'resultados de prova'}${where}.`):'O ranking de apostilas ainda não está disponível.'}</p>`;
 playListMotion(host,'[data-ranking-person]','data-ranking-person',before);
}
function showCollegeRanking(){showMockView('collegeRankingPage','navCollegeRanking');renderCollegeRanking();}
$('collegeRankingKinds').onclick=event=>{const b=event.target.closest('[data-college-kind]');if(b){collegeRankingKind=b.dataset.collegeKind;renderCollegeRanking();}};
$('collegeRankingSubjects').onclick=event=>{
 const b=event.target.closest('[data-college-subject]');if(!b)return;
 const left=$('collegeRankingSubjects').scrollLeft;collegeRankingSubject=b.dataset.collegeSubject;renderCollegeRanking();
 $('collegeRankingSubjects').scrollLeft=left; // the chips are redrawn: stay where the person was
 [...$('collegeRankingSubjects').children].find(x=>x.dataset.collegeSubject===collegeRankingSubject)?.focus({preventScroll:true});
};
$('collegeRankingExam').onchange=()=>{collegeRankingExam=$('collegeRankingExam').value;renderCollegeRanking();};
$('navCollegeRanking').onclick=()=>showCollegeRanking();
