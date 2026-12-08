-- Use private transaction-scoped staging rows so static database lint can verify the importer.
create table private.library_import_rows(actor uuid not null, title text not null, payload jsonb not null, primary key(actor,title));
alter table private.library_import_rows enable row level security;
revoke all on private.library_import_rows from public,anon,authenticated;
create or replace function public.library_import(p_actor uuid,p_catalog jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare old_count integer; incoming integer; new_count integer; removed integer; titles jsonb; result jsonb;
begin
  if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
  perform 1 from private.source_policy_clock where singleton for update;
  delete from private.library_import_rows where actor=p_actor; insert into private.library_import_rows(actor,title,payload) select p_actor,x->>'title',x from jsonb_array_elements(p_catalog->'works') x;

  select count(*) into incoming from private.library_import_rows where actor=p_actor;select count(*) into old_count from public.library_works where active;
  if incoming<1 or incoming<old_count*0.8 or jsonb_array_length(p_catalog->'categories')<1 then raise exception 'Empty or suspiciously truncated catalog; previous catalog retained' using errcode='22023'; end if;
  select count(*),coalesce(jsonb_agg(n.title order by n.title),'[]') into new_count,titles from private.library_import_rows n left join public.library_works w on w.title=n.title where w.id is null and n.actor=p_actor;
  select count(*) into removed from public.library_works w where w.active and not exists(select 1 from private.library_import_rows n where n.title=w.title and n.actor=p_actor);
  update public.library_categories set active=false where active;
  insert into public.library_categories(key,parent_key,path,title,he_title,position,active)
    select x->>'key',x->>'parent_key',array(select jsonb_array_elements_text(x->'path')),x->>'title',x->>'he_title',(x->>'position')::integer,true from jsonb_array_elements(p_catalog->'categories') x
    on conflict(key) do update set parent_key=excluded.parent_key,path=excluded.path,title=excluded.title,he_title=excluded.he_title,position=excluded.position,active=true;
  update public.library_works w set active=false,current_approval_id=null where w.active and not exists(select 1 from private.library_import_rows n where n.title=w.title and n.actor=p_actor);
  insert into public.library_works(title,he_title,paths,policy_category_keys,authors,metadata)
    select title,payload->>'he_title',payload->'paths',array(select jsonb_array_elements_text(payload->'policy_category_keys')),payload->'authors',payload->'metadata' from private.library_import_rows where actor=p_actor
    on conflict(title) do update set he_title=excluded.he_title,paths=excluded.paths,policy_category_keys=excluded.policy_category_keys,authors=excluded.authors,metadata=excluded.metadata,active=true,synced_at=now();
  delete from public.library_memberships where work_id is not null;
  insert into public.library_memberships(work_id,category_key) select w.id,k.key from private.library_import_rows n join public.library_works w on w.title=n.title cross join lateral jsonb_array_elements_text(n.payload->'category_keys') k(key) where n.actor=p_actor;
  insert into public.library_sync_runs(admin_id,work_count,new_count,removed_count,new_titles) values(p_actor,incoming,new_count,removed,titles) returning to_jsonb(library_sync_runs.*) into result;
  update private.source_policy_clock set revision=revision+1 where singleton;
  delete from private.library_import_rows where actor=p_actor;
  return result;
end;
$$;
