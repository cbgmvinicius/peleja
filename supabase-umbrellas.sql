-- Faculdade / Preparatório: what the two sections need from the server. Additive: no existing function changes.
--  1. Handout questions per discipline of a period (ranking of the Faculdade).
--  2. Kind, board and year of each simulado or exam (filters of the Preparatório).
--  3. Who sees "Cursos extras".
-- Run after supabase-period.sql. The screens work before it runs: without it the handout ranking says it is
-- unavailable, the filters stay out and Cursos extras shows for everyone. Re-runnable.
begin;
create schema if not exists private;
grant usage on schema private to authenticated;

-- Only totals leave the server, never the private entries. exam_type null = every question of the discipline once;
-- the other rows repeat a subject in each exam type it belongs to. Standalone rounds only enter the null rows.
create or replace function private.faculty_material_results()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not public.has_peleja_access() then raise exception 'Acesso negado'; end if;
  with catalog as (
    select payload from public.academic_catalog where id
  ), materials as (
    select m->>'id' id,m->>'subject' subject,m->>'period' period
    from catalog c cross join lateral jsonb_array_elements(c.payload->'materials') m
  ), links as (
    select distinct ids.value #>> '{}' material_id,upper(btrim(e->>'type')) exam_type
    from catalog c cross join lateral jsonb_array_elements(c.payload->'exams') e
    cross join lateral jsonb_array_elements(coalesce(e->'materialIds','[]')) ids
    where coalesce(btrim(e->>'type'),'')<>''
  ), subject_periods as (
    -- a standalone round only has the discipline: its period is known when the name exists in a single one
    select subject,case when count(distinct period)=1 then min(period) end period from materials group by subject
  ), entries as (
    select h.user_id,m.id material_id,m.subject,m.period,q
    from public.account_handles h join public.user_workspace w on w.user_id=h.user_id
    cross join lateral jsonb_array_elements(coalesce(w.payload->'materials','[]')) own
    join materials m on m.id=own->>'id'
    cross join lateral jsonb_array_elements(coalesce(own->'questionEntries','[]')) q
    where h.active
  ), sessions as (
    select h.user_id,q->>'subject' subject,p.period,q
    from public.account_handles h join public.user_workspace w on w.user_id=h.user_id
    cross join lateral jsonb_array_elements(coalesce(w.payload->'questionSessions','[]')) q
    left join subject_periods p on p.subject=q->>'subject'
    where h.active
  ), counted as (
    select user_id,subject,period,null::text exam_type,q from entries
    union all select user_id,subject,period,null,q from sessions
    union all select e.user_id,e.subject,e.period,l.exam_type,e.q from entries e join links l using(material_id)
  ), totals as (
    select user_id,subject,period,exam_type,sum((q->>'questions')::bigint) total,
      sum((q->>'correct')::bigint) correct,sum((q->>'wrong')::bigint) wrong
    from counted group by user_id,subject,period,exam_type
  )
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into result from totals t where total>0;
  return result;
end;
$$;
revoke all on function private.faculty_material_results() from public,anon;
grant execute on function private.faculty_material_results() to authenticated;
create or replace function public.faculty_material_results()
returns jsonb language sql stable security invoker set search_path=''
as $$ select private.faculty_material_results(); $$;
revoke all on function public.faculty_material_results() from public,anon;
grant execute on function public.faculty_material_results() to authenticated;

-- save_workspace only writes name and date of a simulado, so these columns survive every save.
alter table public.simulation_catalog
  add column if not exists kind text check(kind in ('simulado','residencia','concurso')),
  add column if not exists board text check(length(board) between 1 and 80),
  add column if not exists year smallint check(year between 1980 and 2100);
create or replace function public.simulation_labels_set(p_key text,p_kind text,p_board text,p_year integer)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not public.is_peleja_admin() then raise exception 'Acesso negado'; end if;
  if p_kind is not null and p_kind not in ('simulado','residencia','concurso') then raise exception 'Tipo inválido'; end if;
  if length(btrim(p_board))>80 then raise exception 'Banca longa demais'; end if;
  if p_year is not null and p_year not between 1980 and 2100 then raise exception 'Ano inválido'; end if;
  update public.simulation_catalog set kind=p_kind,board=nullif(btrim(p_board),''),year=p_year where key=p_key;
  if not found then raise exception 'Simulado não encontrado'; end if;
end;
$$;
revoke all on function public.simulation_labels_set(text,text,text,integer) from public,anon;
grant execute on function public.simulation_labels_set(text,text,text,integer) to authenticated;
-- The ones already registered, from what their names say. What a person already chose is never overwritten.
update public.simulation_catalog set year=2026,
  kind=case when name ilike 'IAMSPE%' then 'residencia' else 'simulado' end,
  board=case when name ilike '%HARDWORK%' then 'Hardwork' when name ilike '%IDOMED%' then 'IDOMED' end
  where kind is null and board is null and year is null
    and (name ilike 'IAMSPE 2026%' or name ilike '%HARDWORK%' or name ilike '%IDOMED%' or name ilike '2CH PROVA NACIONAL%2026%');

-- Preparatório, Pomodoro and Cursos extras: shown only to members with extra_courses, off for whoever joins.
-- What was saved in them is kept either way.
do $$
begin
  if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='extra_courses') then
    alter table public.profiles add column extra_courses boolean not null default false;
    update public.profiles p set extra_courses=true from public.account_handles h
      where h.user_id=p.id and h.username in ('vinicius','wilton','ulisses','jonas');
  end if;
end $$;
commit;
