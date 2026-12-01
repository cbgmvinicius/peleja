-- Question sets of a simulado (aba Simulado): the whole exam, with alternatives and comments, answered in
-- "Resolver questões". A set belongs to exactly one material, one faculty exam OR one simulado; deleting the
-- simulado removes its sets (and their sessions). Run after supabase-question-bank.sql and supabase-quiz-counted.sql.
alter table public.question_sets add column if not exists simulation_key text references public.simulation_catalog(key) on delete cascade;
alter table public.question_sets drop constraint if exists question_sets_target_check;
alter table public.question_sets add constraint question_sets_target_check check(num_nonnulls(material_id,exam_id,simulation_key)=1);
create index if not exists question_sets_simulation_idx on public.question_sets(simulation_key);

-- The set must match the simulado: same number of questions and, question by question, the option marked
-- correct is the official answer (an annulled question accepts any option). Administrator only.
create or replace function public.save_simulation_question_set(p_simulation_key text,p_title text,p_source_url text,p_questions jsonb,p_fingerprint text) returns uuid language plpgsql security definer set search_path='' as $$
declare v_title text; v_count integer; v_mismatch integer; result uuid;
begin
 if auth.uid() is null or not public.is_peleja_admin() then raise exception 'Acesso negado';end if;
 if p_simulation_key is null or not exists(select 1 from public.simulation_catalog where key=p_simulation_key) then raise exception 'Simulado não encontrado';end if;
 v_title:=private.question_set_checked_title(p_title,p_source_url,p_questions,p_fingerprint);
 select count(*) into v_count from public.simulation_questions where simulation_key=p_simulation_key;
 if v_count<>jsonb_array_length(p_questions) then raise exception 'O simulado tem % questões',v_count;end if;
 select min(q.question_number) into v_mismatch from public.simulation_questions q
  where q.simulation_key=p_simulation_key and q.official_answer in ('A','B','C','D','E')
   and (select (o.ordinality-1)::integer from jsonb_array_elements(p_questions->(q.question_number-1)->'answerOptions') with ordinality o where (o.value->>'isCorrect')::boolean) is distinct from ascii(q.official_answer)-65;
 if v_mismatch is not null then raise exception 'Questão %: a alternativa correta não bate com o gabarito do simulado',v_mismatch;end if;
 insert into public.question_sets(simulation_key,title,source_url,questions,question_count,fingerprint,created_by)
 values(p_simulation_key,v_title,coalesce(p_source_url,''),p_questions,jsonb_array_length(p_questions),p_fingerprint,auth.uid())
 on conflict(fingerprint) do nothing returning id into result;
 if result is null then raise exception 'Este conjunto já está no Peleja';end if;
 return result;
end;$$;

create or replace function public.question_sets_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.has_peleja_access() then raise exception 'Acesso negado';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'materialId',material_id,'examId',exam_id,'simulationKey',simulation_key,'title',title,'sourceUrl',source_url,'count',question_count,'fingerprint',fingerprint,'createdAt',created_at) order by created_at desc),'[]') from public.question_sets);
end;$$;

create or replace function public.question_set(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.has_peleja_access() then raise exception 'Acesso negado';end if;
 return (select jsonb_build_object('id',id,'materialId',material_id,'examId',exam_id,'simulationKey',simulation_key,'title',title,'sourceUrl',source_url,'questions',questions,'createdAt',created_at) from public.question_sets where id=p_id);
end;$$;

-- Counted attempts feed the statistics of a material or an exam; a simulado's result goes to the simulado itself.
create or replace function public.quiz_sessions_counted() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.has_peleja_access() then raise exception 'Acesso negado';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'setId',s.set_id,'materialId',q.material_id,'examId',q.exam_id,'answered',s.answered,'correct',s.correct,'finishedAt',s.finished_at) order by s.finished_at),'[]'::jsonb)
  from public.quiz_sessions s join public.question_sets q on q.id=s.set_id where s.user_id=auth.uid() and s.status='done' and s.counted and q.simulation_key is null);
end;$$;

revoke all on function public.save_simulation_question_set(text,text,text,jsonb,text) from public,anon;
grant execute on function public.save_simulation_question_set(text,text,text,jsonb,text) to authenticated;
