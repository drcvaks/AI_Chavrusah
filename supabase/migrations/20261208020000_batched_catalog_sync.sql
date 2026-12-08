-- Upload a catalog in bounded batches, then publish the complete snapshot in
-- one transaction. No partially uploaded batch is visible to browsing/policy.
create table private.library_sync_staging (
  id uuid primary key default gen_random_uuid(), actor uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), categories jsonb not null
);
create table private.library_sync_batches (
  run_id uuid not null references private.library_sync_staging(id) on delete cascade,
  sequence integer not null check(sequence between 0 and 199), works jsonb not null, primary key(run_id,sequence)
);
alter table private.library_sync_staging enable row level security;
alter table private.library_sync_batches enable row level security;
revoke all on private.library_sync_staging,private.library_sync_batches from public,anon,authenticated;
create function public.library_sync_start(p_actor uuid,p_categories jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
  if jsonb_typeof(p_categories)<>'array' or jsonb_array_length(p_categories)>10000 then raise exception 'Invalid catalog categories' using errcode='22023'; end if;
  delete from private.library_sync_staging where created_at<now()-interval '1 day';
  insert into private.library_sync_staging(actor,categories) values(p_actor,p_categories) returning id into result;return result;
end;
$$;
create function public.library_sync_batch(p_actor uuid,p_run uuid,p_sequence integer,p_works jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from private.library_sync_staging s join public.profiles p on p.id=s.actor where s.id=p_run and s.actor=p_actor and p.role='GLOBAL_ADMIN') then raise exception 'Admin sync unavailable' using errcode='42501'; end if;
  if jsonb_typeof(p_works)<>'array' or jsonb_array_length(p_works)>100 then raise exception 'Invalid catalog batch' using errcode='22023'; end if;
  insert into private.library_sync_batches values(p_run,p_sequence,p_works) on conflict(run_id,sequence) do update set works=excluded.works;
end;
$$;
create or replace function public.library_import(p_actor uuid,p_catalog jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare old_count integer; incoming integer; new_count integer; removed integer; titles jsonb; result jsonb;
begin
  if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
  perform 1 from private.source_policy_clock where singleton for update;
  create temporary table library_incoming on commit drop as select x->>'title' title,x payload from jsonb_array_elements(p_catalog->'works') x;
  create unique index on library_incoming(title);
  select count(*) into incoming from pg_temp.library_incoming;select count(*) into old_count from public.library_works where active;
  if incoming<1 or incoming<old_count*0.8 or jsonb_array_length(p_catalog->'categories')<1 then raise exception 'Empty or suspiciously truncated catalog; previous catalog retained' using errcode='22023'; end if;
  select count(*),coalesce(jsonb_agg(n.title order by n.title),'[]') into new_count,titles from pg_temp.library_incoming n left join public.library_works w on w.title=n.title where w.id is null;
  select count(*) into removed from public.library_works w where w.active and not exists(select 1 from pg_temp.library_incoming n where n.title=w.title);
  update public.library_categories set active=false;
  insert into public.library_categories(key,parent_key,path,title,he_title,position,active)
    select x->>'key',x->>'parent_key',array(select jsonb_array_elements_text(x->'path')),x->>'title',x->>'he_title',(x->>'position')::integer,true from jsonb_array_elements(p_catalog->'categories') x
    on conflict(key) do update set parent_key=excluded.parent_key,path=excluded.path,title=excluded.title,he_title=excluded.he_title,position=excluded.position,active=true;
  update public.library_works w set active=false,current_approval_id=null where w.active and not exists(select 1 from pg_temp.library_incoming n where n.title=w.title);
  insert into public.library_works(title,he_title,paths,policy_category_keys,authors,metadata)
    select title,payload->>'he_title',payload->'paths',array(select jsonb_array_elements_text(payload->'policy_category_keys')),payload->'authors',payload->'metadata' from pg_temp.library_incoming
    on conflict(title) do update set he_title=excluded.he_title,paths=excluded.paths,policy_category_keys=excluded.policy_category_keys,authors=excluded.authors,metadata=excluded.metadata,active=true,synced_at=now();
  delete from public.library_memberships;
  insert into public.library_memberships(work_id,category_key) select w.id,k.key from pg_temp.library_incoming n join public.library_works w on w.title=n.title cross join lateral jsonb_array_elements_text(n.payload->'category_keys') k(key);
  insert into public.library_sync_runs(admin_id,work_count,new_count,removed_count,new_titles) values(p_actor,incoming,new_count,removed,titles) returning to_jsonb(library_sync_runs.*) into result;
  update private.source_policy_clock set revision=revision+1 where singleton;
  drop table pg_temp.library_incoming;
  return result;
end;
$$;
create function public.library_sync_commit(p_actor uuid,p_run uuid,p_count integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare categories jsonb; works jsonb; result jsonb;
begin
  select s.categories into categories from private.library_sync_staging s where s.id=p_run and s.actor=p_actor for update;
  if not found or p_count<1 or (select count(*) from private.library_sync_batches where run_id=p_run)<>p_count or (select max(sequence) from private.library_sync_batches where run_id=p_run)<>p_count-1 then raise exception 'Incomplete catalog upload' using errcode='22023'; end if;
  select jsonb_agg(x.work) into works from private.library_sync_batches b cross join lateral jsonb_array_elements(b.works) x(work) where b.run_id=p_run;
  result:=public.library_import(p_actor,jsonb_build_object('categories',categories,'works',works));
  delete from private.library_sync_staging where id=p_run;
  return result;
end;
$$;
create function public.library_sync_cancel(p_actor uuid,p_run uuid) returns void language sql security definer set search_path='' as $$
  delete from private.library_sync_staging where id=p_run and actor=p_actor;
$$;
revoke all on function public.library_sync_start(uuid,jsonb),public.library_sync_batch(uuid,uuid,integer,jsonb),public.library_sync_commit(uuid,uuid,integer),public.library_sync_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.library_sync_start(uuid,jsonb),public.library_sync_batch(uuid,uuid,integer,jsonb),public.library_sync_commit(uuid,uuid,integer),public.library_sync_cancel(uuid,uuid) to service_role;
