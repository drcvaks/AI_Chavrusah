-- Metadata snapshots never grant source or edition approval.
create table public.library_shortlist_snapshots (
 id uuid primary key default gen_random_uuid(),
 work_id uuid not null references public.library_works(id),
 actor_id uuid not null references public.profiles(id),
 observed_at timestamptz not null default now(),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<100000)
);
alter table public.library_shortlist_snapshots enable row level security;
revoke all on public.library_shortlist_snapshots from public,anon,authenticated;
create index library_shortlist_work_time on public.library_shortlist_snapshots(work_id,observed_at desc);

create function public.library_shortlist_snapshot(p_actor uuid,p_work uuid,p_data jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare snapshot public.library_shortlist_snapshots;
begin
 if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 if not exists(select 1 from public.library_works where id=p_work and active) then raise exception 'Work unavailable' using errcode='22023'; end if;
 if p_data is not null then
  if jsonb_typeof(p_data) is distinct from 'object' or p_data->>'status' not in ('AVAILABLE','NOT_LISTED') or jsonb_typeof(p_data->'editions') is distinct from 'array' or jsonb_array_length(p_data->'editions')>100 or octet_length(p_data::text)>90000 then raise exception 'Invalid shortlist metadata' using errcode='22023'; end if;
  insert into public.library_shortlist_snapshots(work_id,actor_id,data) values(p_work,p_actor,p_data) returning * into snapshot;
 else select * into snapshot from public.library_shortlist_snapshots where work_id=p_work order by observed_at desc,id desc limit 1;
 end if;
 if snapshot.id is null then return null; end if;
 return jsonb_build_object('id',snapshot.id,'observed_at',snapshot.observed_at,'data',snapshot.data);
end;
$$;
revoke all on function public.library_shortlist_snapshot(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.library_shortlist_snapshot(uuid,uuid,jsonb) to service_role;

-- Connected-source metadata is filtered through each work's own edition gate.
create function public.library_link_candidates(p_actor uuid,p_session uuid,p_titles text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare w record; allowed jsonb; result jsonb:='[]'::jsonb;
begin
 perform 1 from private.source_policy_clock where singleton for share;
 if not exists(select 1 from public.learning_sessions where id=p_session and user_id=p_actor) then raise exception 'Session unavailable' using errcode='42501'; end if;
 if p_titles is null or cardinality(p_titles)>100 then raise exception 'Too many connected works' using errcode='22023'; end if;
 for w in select id,title,he_title from public.library_works where active and title=any(p_titles) order by title loop
  if (public.library_decide(p_actor,p_session,w.id)->>'allowed')::boolean is true then
   allowed:=public.library_allowed_editions(p_actor,p_session,w.id);
   if jsonb_array_length(allowed)>0 then result:=result||jsonb_build_array(jsonb_build_object('id',w.id,'title',w.title,'he_title',w.he_title,'editions',allowed)); end if;
  end if;
 end loop;
 return result;
end;
$$;
revoke all on function public.library_link_candidates(uuid,uuid,text[]) from public,anon,authenticated;
grant execute on function public.library_link_candidates(uuid,uuid,text[]) to service_role;
