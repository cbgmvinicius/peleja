-- Study period ("período" of the course): each member sees only the subjects and exams of their own period.
-- The first run tags the whole catalog as the 7th period (all of it is from there) and moves every existing
-- member to the 8th. Later runs change neither. Whoever joins afterwards has no period and is asked on first access.
-- Run after supabase-cardio-due.sql and before publishing the screen that uses it. Re-runnable.
begin;
do $$
begin
  if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='period') then
    -- max_period: the furthest period the member reached, so they can go back to an old one and return.
    alter table public.profiles add column period smallint check(period between 1 and 12),
      add column max_period smallint check(max_period between 1 and 12);
    update public.profiles set period=8,max_period=8;
    -- "period" held the calendar term ("2026.2") in part of the items and nothing in the rest; no screen read it.
    update public.academic_catalog c set revision=revision+1,updated_at=now(),payload=c.payload||jsonb_build_object(
      'materials',(select coalesce(jsonb_agg(m||'{"period":"7"}' order by n),'[]') from jsonb_array_elements(c.payload->'materials') with ordinality x(m,n)),
      'exams',(select coalesce(jsonb_agg(e||'{"period":"7"}' order by n),'[]') from jsonb_array_elements(c.payload->'exams') with ordinality x(e,n)))
      where id and jsonb_typeof(c.payload->'materials')='array' and jsonb_typeof(c.payload->'exams')='array';
  end if;
end $$;

-- The member's period and the ones they may choose: those with material, plus any they have already been in.
create or replace function public.study_period() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_period smallint; v_max smallint; v_options jsonb;
begin
  if not public.has_peleja_access() then raise exception 'Acesso negado'; end if;
  select period,max_period into v_period,v_max from public.profiles where id=auth.uid();
  select coalesce(jsonb_agg(o order by o),'[]') into v_options from (
    select (m->>'period')::int o from public.academic_catalog c cross join lateral jsonb_array_elements(c.payload->'materials') m
      where c.id and m->>'period' in ('1','2','3','4','5','6','7','8','9','10','11','12')
    union select v_period where v_period is not null
    union select v_max where v_max is not null) x;
  return jsonb_build_object('period',v_period,'options',v_options);
end;$$;
create or replace function public.study_period_set(p_period integer) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if p_period is null or not (public.study_period()->'options' @> to_jsonb(p_period)) then raise exception 'Período indisponível'; end if;
  update public.profiles set period=p_period,max_period=greatest(max_period,p_period),updated_at=now() where id=auth.uid();
  return public.study_period();
end;$$;
revoke all on function public.study_period() from public,anon;
revoke all on function public.study_period_set(integer) from public,anon;
grant execute on function public.study_period() to authenticated;
grant execute on function public.study_period_set(integer) to authenticated;

-- Painel comparison (from supabase-cardio-due.sql): each member's goal counts only the exams of their period.
CREATE OR REPLACE FUNCTION public.study_progress_next(p_day date,p_due text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  if not public.has_peleja_access() then raise exception 'Acesso negado'; end if;
  if p_day is null then raise exception 'Data obrigatória'; end if;
  if p_due is null or cardinality(p_due)>1000 then raise exception 'Aulas inválidas'; end if;
  with due as (
    select distinct id from unnest(p_due) id where id is not null and length(id) between 1 and 80
), members as (
    select h.user_id,coalesce(p.display_name,h.username) as name,w.payload,w.updated_at,p.period
    from public.account_handles h left join public.profiles p on p.id=h.user_id
    left join public.user_workspace w on w.user_id=h.user_id where h.active
  ), catalog as (
    select payload from public.academic_catalog where id
  ), pending as (
    select m.user_id,e->>'id' id,e->>'date' exam_day,e->>'subject' subject,e->>'type' type,e->'materialIds' materials
    from members m cross join catalog c cross join lateral jsonb_array_elements(c.payload->'exams') e
    where (coalesce(e->>'date','')='' or e->>'date'>=p_day::text)
    -- only the exams of the member's own period (an untagged exam, or a member still to choose, counts all)
    and (m.period is null or coalesce(e->>'period','') !~ '^[0-9]{1,2}$' or e->>'period'=m.period::text)
    and not exists (
      select 1 from jsonb_array_elements(coalesce(m.payload->'exams','[]')) own
      where own->>'id'=e->>'id' and (
        case when jsonb_typeof(own->'grade')='number' then (own->>'grade')::numeric between 0 and 10 else false end
        or case when jsonb_typeof(own->'total')='number' and jsonb_typeof(own->'correct')='number' and jsonb_typeof(own->'wrong')='number'
          then (own->>'total')::numeric>0 and (own->>'correct')::numeric+(own->>'wrong')::numeric=(own->>'total')::numeric else false end
      )
    )
  ), nearest as (
    select user_id,min(nullif(exam_day,'')) exam_day from pending group by user_id
  ), material_sets as (
    select distinct p.user_id,ids.value #>> '{}' as material_id,
      n.exam_day is not null and p.exam_day=n.exam_day as is_next
    from pending p left join nearest n using(user_id)
    cross join lateral jsonb_array_elements(coalesce(p.materials,'[]')) ids
    where exists(select 1 from catalog c,jsonb_array_elements(c.payload->'materials') item where item->>'id'=ids.value #>> '{}')
  ), material_ids as (
    select user_id,material_id,bool_or(is_next) is_next from material_sets group by user_id,material_id
  ), counts as (
    select m.*,
      (select count(*) from material_ids i where i.user_id=m.user_id) total,
      (select count(*) from material_ids i where i.user_id=m.user_id and i.is_next) next_total,
      (select count(*) from material_ids i where i.user_id=m.user_id and exists(
        select 1 from jsonb_array_elements(coalesce(m.payload->'materials','[]')) own where own->>'id'=i.material_id and own->'read'='true'::jsonb)) done,
      (select count(*) from material_ids i where i.user_id=m.user_id and i.is_next and exists(
        select 1 from jsonb_array_elements(coalesce(m.payload->'materials','[]')) own where own->>'id'=i.material_id and own->'read'='true'::jsonb)) next_done,
      (select count(distinct x->>'id') from jsonb_array_elements(coalesce(m.payload->'courses','[]')) x
        where exists(select 1 from due d where d.id=x->>'id')) course_done
    from members m
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',c.user_id,'name',c.name,'period',c.period,'has_data',c.payload is not null,'updated_at',c.updated_at,
    'materials',jsonb_build_object('done',c.done,'total',c.total),
    'next',jsonb_build_object('done',c.next_done,'total',c.next_total,'date',n.exam_day,
      'exams',(select coalesce(jsonb_agg(p.subject||' · '||p.type order by p.subject,p.type),'[]') from pending p where p.user_id=c.user_id and p.exam_day=n.exam_day)),
    'courses',jsonb_build_object('done',c.course_done,'total',(select count(*) from due))
  ) order by c.name),'[]') into result from counts c left join nearest n using(user_id);
  return result;
end;
$function$
;

revoke all on function public.study_progress_next(date,text[]) from public, anon;
grant execute on function public.study_progress_next(date,text[]) to authenticated;
commit;
