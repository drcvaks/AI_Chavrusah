-- Positive, snapshot-based work approval. No real work is seeded as approved.
create table public.library_categories (
  key text primary key, parent_key text, path text[] not null, title text not null, he_title text not null default '', position integer not null, active boolean not null default true
);
create table public.library_works (
  id uuid primary key default gen_random_uuid(), title text not null unique, he_title text not null default '',
  paths jsonb not null, policy_category_keys text[] not null, authors jsonb not null default '[]', metadata jsonb not null,
  index_metadata jsonb, metadata_fetched_at timestamptz, active boolean not null default true,
  first_seen_at timestamptz not null default now(), synced_at timestamptz not null default now(), current_approval_id uuid
);
create table public.library_memberships (
  work_id uuid not null references public.library_works(id) on delete cascade,
  category_key text not null references public.library_categories(key), primary key(work_id,category_key)
);
create index library_membership_category on public.library_memberships(category_key,work_id);
create table public.library_approval_events (
  id uuid primary key default gen_random_uuid(), work_id uuid not null references public.library_works(id), approved boolean not null,
  revision bigint not null, admin_id uuid references public.profiles(id) on delete set null, admin_name text not null,
  created_at timestamptz not null default now()
);
alter table public.library_works add constraint library_current_approval foreign key(current_approval_id) references public.library_approval_events(id);
create table public.library_sync_runs (
  id uuid primary key default gen_random_uuid(), synced_at timestamptz not null default now(), admin_id uuid references public.profiles(id) on delete set null,
  work_count integer not null, new_count integer not null, removed_count integer not null, new_titles jsonb not null
);
alter table public.library_categories enable row level security;
alter table public.library_works enable row level security;
alter table public.library_memberships enable row level security;
alter table public.library_approval_events enable row level security;
alter table public.library_sync_runs enable row level security;
revoke all on public.library_categories,public.library_works,public.library_memberships,public.library_approval_events,public.library_sync_runs from public,anon,authenticated;
grant select on public.library_categories,public.library_works,public.library_memberships,public.library_approval_events,public.library_sync_runs to authenticated;
grant all on public.library_categories,public.library_works,public.library_memberships,public.library_approval_events,public.library_sync_runs to service_role;
create policy library_categories_admin on public.library_categories for select to authenticated using ((select public.is_global_admin()));
create policy library_works_admin on public.library_works for select to authenticated using ((select public.is_global_admin()));
create policy library_memberships_admin on public.library_memberships for select to authenticated using ((select public.is_global_admin()));
create policy library_approval_admin on public.library_approval_events for select to authenticated using ((select public.is_global_admin()));
create policy library_sync_admin on public.library_sync_runs for select to authenticated using ((select public.is_global_admin()));

create function private.library_search(value text) returns text language sql immutable set search_path = '' as $$
  select lower(regexp_replace(normalize(coalesce(value,''),NFKD),'[֑-ׇ]','','g'));
$$;
revoke all on function private.library_search(text) from public,anon,authenticated;
create function private.library_excluded(w public.library_works) returns boolean language sql stable set search_path = '' as $$
  select exists(select 1 from public.source_policy_rules r where r.active and r.state = 'EXCLUDED' and (
    (r.scope_type = 'WORK' and r.scope_key = 'sefaria:work:'||w.id::text) or
    (r.scope_type = 'CATEGORY' and r.scope_key = any(w.policy_category_keys)) or
    (r.scope_type = 'AUTHOR' and r.scope_key in (select 'sefaria:author:'||lower(a->>'slug') from jsonb_array_elements(w.authors) a))));
$$;
revoke all on function private.library_excluded(public.library_works) from public,anon,authenticated;

create function public.library_import(p_actor uuid,p_catalog jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare old_count integer; incoming integer; new_count integer; removed integer; titles jsonb; result jsonb;
begin
  if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
  perform 1 from private.source_policy_clock where singleton for update;
  incoming := jsonb_array_length(p_catalog->'works'); select count(*) into old_count from public.library_works where active;
  if incoming is null or incoming < 1 or incoming < old_count*0.8 or jsonb_array_length(p_catalog->'categories') < 1 then raise exception 'Empty or suspiciously truncated catalog; previous catalog retained' using errcode='22023'; end if;
  select count(*),coalesce(jsonb_agg(title order by title),'[]') into new_count,titles from (
    select x->>'title' title from jsonb_array_elements(p_catalog->'works') x where not exists(select 1 from public.library_works w where w.title=x->>'title')
  ) n;
  select count(*) into removed from public.library_works w where w.active and not exists(select 1 from jsonb_array_elements(p_catalog->'works') x where x->>'title'=w.title);
  update public.library_categories set active=false;
  insert into public.library_categories(key,parent_key,path,title,he_title,position,active)
    select x->>'key',x->>'parent_key',array(select jsonb_array_elements_text(x->'path')),x->>'title',x->>'he_title',(x->>'position')::integer,true from jsonb_array_elements(p_catalog->'categories') x
    on conflict(key) do update set parent_key=excluded.parent_key,path=excluded.path,title=excluded.title,he_title=excluded.he_title,position=excluded.position,active=true;
  update public.library_works set active=false,current_approval_id=null where active and not exists(select 1 from jsonb_array_elements(p_catalog->'works') x where x->>'title'=library_works.title);
  insert into public.library_works(title,he_title,paths,policy_category_keys,authors,metadata)
    select x->>'title',x->>'he_title',x->'paths',array(select jsonb_array_elements_text(x->'policy_category_keys')),x->'authors',x->'metadata' from jsonb_array_elements(p_catalog->'works') x
    on conflict(title) do update set he_title=excluded.he_title,paths=excluded.paths,policy_category_keys=excluded.policy_category_keys,authors=excluded.authors,metadata=excluded.metadata,active=true,synced_at=now();
  delete from public.library_memberships;
  insert into public.library_memberships(work_id,category_key)
    select w.id,k.key from jsonb_array_elements(p_catalog->'works') x join public.library_works w on w.title=x->>'title'
    cross join lateral jsonb_array_elements_text(x->'category_keys') k(key);
  insert into public.library_sync_runs(admin_id,work_count,new_count,removed_count,new_titles) values(p_actor,incoming,new_count,removed,titles) returning to_jsonb(library_sync_runs.*) into result;
  update private.source_policy_clock set revision=revision+1 where singleton;
  return result;
end;
$$;
revoke all on function public.library_import(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.library_import(uuid,jsonb) to service_role;

create function public.library_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  return jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),
    'sync',(select to_jsonb(s) from public.library_sync_runs s order by synced_at desc limit 1),
    'total',(select count(*) from public.library_works where active),
    'approved',(select count(*) from public.library_works w join public.library_approval_events a on a.id=w.current_approval_id where w.active and a.approved),
    'categories',coalesce((select jsonb_agg(to_jsonb(t) order by position) from (
      select c.*,count(w.id)::integer total,count(w.id) filter(where a.approved)::integer approved
      from public.library_categories c left join public.library_memberships m on m.category_key=c.key
      left join public.library_works w on w.id=m.work_id and w.active left join public.library_approval_events a on a.id=w.current_approval_id
      where c.active group by c.key
    ) t),'[]'));
end;
$$;
create function public.library_page(p_query text default '',p_category text default null,p_status text default 'ALL',p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  if p_status not in ('ALL','APPROVED','UNAPPROVED','REVIEW') or p_offset<0 or length(p_query)>200 then raise exception 'Invalid filter' using errcode='22023'; end if;
  with matches as (
    select w.*,coalesce(a.approved,false) approved,private.library_excluded(w) excluded,
      coalesce((select jsonb_agg(m.category_key) from public.library_memberships m where m.work_id=w.id),'[]') category_keys
    from public.library_works w left join public.library_approval_events a on a.id=w.current_approval_id where w.active
      and (p_category is null or exists(select 1 from public.library_memberships m where m.work_id=w.id and m.category_key=p_category))
      and (p_status='ALL' or (p_status='APPROVED' and a.approved) or (p_status='UNAPPROVED' and not coalesce(a.approved,false)) or (p_status='REVIEW' and w.current_approval_id is null))
      and (p_query='' or position(private.library_search(p_query) in private.library_search(w.title||' '||w.he_title||' '||coalesce(w.index_metadata->>'titleVariants','')||' '||coalesce(w.index_metadata->>'heTitleVariants','')))>0)
  ) select jsonb_build_object('total',(select count(*) from matches),'revision',(select revision from private.source_policy_clock where singleton),
    'works',coalesce((select jsonb_agg(to_jsonb(p)-'index_metadata' order by p.title) from (select * from matches order by title limit 40 offset p_offset) p),'[]')) into result;
  return result;
end;
$$;
create function public.library_category_selection(p_category text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'approved',coalesce(a.approved,false),'category_keys',(select jsonb_agg(category_key) from public.library_memberships where work_id=w.id)))
    from public.library_works w left join public.library_approval_events a on a.id=w.current_approval_id where w.active and exists(select 1 from public.library_memberships m where m.work_id=w.id and m.category_key=p_category)),'[]');
end;
$$;
create function public.library_save(p_expected_revision bigint,p_changes jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare current_revision bigint; x jsonb; w public.library_works; approved_now boolean; event_id uuid; actor_name text;
begin
  if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  select revision into current_revision from private.source_policy_clock where singleton for update;
  if current_revision is distinct from p_expected_revision then raise exception 'Library changed; reload before saving' using errcode='PT409'; end if;
  if jsonb_typeof(p_changes)<>'array' or jsonb_array_length(p_changes)>20000 then raise exception 'Invalid selection' using errcode='22023'; end if;
  select display_name into actor_name from public.profiles where id=auth.uid();
  for x in select value from jsonb_array_elements(p_changes) loop
    if jsonb_typeof(x->'approved')<>'boolean' then raise exception 'Invalid approval' using errcode='22023'; end if;
    select * into w from public.library_works where id=(x->>'id')::uuid and active;
    if not found then raise exception 'Work unavailable; reload' using errcode='PT409'; end if;
    select coalesce(a.approved,false) into approved_now from public.library_approval_events a where a.id=w.current_approval_id;
    if coalesce(approved_now,false) is distinct from (x->>'approved')::boolean or w.current_approval_id is null then
      insert into public.library_approval_events(work_id,approved,revision,admin_id,admin_name) values(w.id,(x->>'approved')::boolean,current_revision+1,auth.uid(),actor_name) returning id into event_id;
      update public.library_works set current_approval_id=event_id where id=w.id;
    end if;
  end loop;
  update private.source_policy_clock set revision=revision+1 where singleton;
end;
$$;
revoke all on function public.library_overview(),public.library_page(text,text,text,integer),public.library_category_selection(text),public.library_save(bigint,jsonb) from public,anon;
grant execute on function public.library_overview(),public.library_page(text,text,text,integer),public.library_category_selection(text),public.library_save(bigint,jsonb) to authenticated;

create function public.library_work_server(p_actor uuid,p_id uuid,p_admin_only boolean default false) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.profiles where id=p_actor and (not p_admin_only or role='GLOBAL_ADMIN')) then raise exception 'Access denied' using errcode='42501'; end if;
  return (select to_jsonb(w) from public.library_works w where id=p_id and active);
end;
$$;
create function public.library_metadata(p_actor uuid,p_id uuid,p_metadata jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
  if not exists(select 1 from public.library_works where id=p_id and title=p_metadata->>'title') then raise exception 'Index identity mismatch' using errcode='22023'; end if;
  update public.library_works set index_metadata=p_metadata,metadata_fetched_at=now() where id=p_id;
end;
$$;
create function public.library_decide(p_actor uuid,p_session uuid,p_work uuid,p_version text default '') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare w public.library_works; a public.library_approval_events; r public.source_policy_rules;
begin
  if not exists(select 1 from public.learning_sessions where id=p_session and user_id=p_actor) then raise exception 'Session unavailable' using errcode='42501'; end if;
  select * into w from public.library_works where id=p_work and active;
  if not found then return jsonb_build_object('allowed',false,'state','DENIED','reason','WORK_UNAVAILABLE'); end if;
  select * into a from public.library_approval_events where id=w.current_approval_id and work_id=w.id and approved;
  if not found then return jsonb_build_object('allowed',false,'state','DENIED','reason','WORK_NOT_APPROVED'); end if;
  select * into r from public.source_policy_rules where active and (
    (scope_type='WORK' and scope_key='sefaria:work:'||w.id::text) or (scope_type='CATEGORY' and scope_key=any(w.policy_category_keys)) or
    (scope_type='AUTHOR' and scope_key in (select 'sefaria:author:'||lower(v->>'slug') from jsonb_array_elements(w.authors) v)) or (scope_type='VERSION' and scope_key=p_version))
    order by (state='EXCLUDED') desc,case scope_type when 'VERSION' then 4 when 'WORK' then 3 when 'AUTHOR' then 2 else 1 end desc,
      cardinality(string_to_array(scope_key,'/')) desc,(state='ON_REQUEST') desc,id limit 1;
  return jsonb_build_object('allowed',r.id is null or r.state='APPROVED','state',coalesce(r.state,'APPROVED'),
    'reason',case r.state when 'EXCLUDED' then 'GLOBAL_EXCLUSION' when 'ON_REQUEST' then 'SEFARIA_TEMPORARY_PERMISSION_NOT_ENABLED' else 'LIBRARY_APPROVAL' end,
    'rule_id',r.id,'library_approval_id',a.id,'revision',(select revision from private.source_policy_clock where singleton));
end;
$$;
create function public.library_available() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'he_title',w.he_title) order by w.title) from public.library_works w join public.library_approval_events a on a.id=w.current_approval_id where w.active and a.approved and not private.library_excluded(w)),'[]');
end;
$$;
revoke all on function public.library_available() from public,anon;
grant execute on function public.library_available() to authenticated;

alter table public.source_hits alter column policy_rule_id drop not null;
alter table public.source_hits add column library_work_id uuid references public.library_works(id);
alter table public.source_hits add column library_approval_id uuid references public.library_approval_events(id);
alter table public.source_hits add constraint source_hit_authority check(policy_rule_id is not null or library_approval_id is not null);
create function public.library_publish(p_actor uuid,p_session uuid,p_work uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb; w public.library_works; h public.source_hits;
begin
  perform 1 from private.source_policy_clock where singleton for share;
  perform 1 from public.learning_sessions where id=p_session and user_id=p_actor for share;
  d := public.library_decide(p_actor,p_session,p_work,p_data->>'version_key');
  if coalesce((d->>'allowed')::boolean,false) is not true then raise exception 'Source outside approved library' using errcode='PT403'; end if;
  select * into strict w from public.library_works where id=p_work and active;
  if p_data->>'title' is distinct from w.title or length(p_data->>'text') not between 1 and 200000 or nullif(p_data->>'canonical_ref','') is null or nullif(p_data->>'version_title','') is null then raise exception 'Invalid provider evidence' using errcode='22023'; end if;
  insert into public.source_hits(user_id,session_id,source_key,provider,canonical_ref,title,he_title,categories,work_key,author_keys,version_key,version_title,language,retrieved_text,is_mock,policy_rule_id,policy_decision,policy_snapshot,provenance_metadata,library_work_id,library_approval_id)
    values(p_actor,p_session,p_data->>'source_key','sefaria',p_data->>'canonical_ref',w.title,w.he_title,w.policy_category_keys,'sefaria:work:'||w.id::text,
      array(select 'sefaria:author:'||lower(v->>'slug') from jsonb_array_elements(w.authors) v),p_data->>'version_key',p_data->>'version_title',p_data->>'language',p_data->>'text',false,(d->>'rule_id')::uuid,'APPROVED',d,p_data->'provenance',w.id,(d->>'library_approval_id')::uuid) returning * into h;
  return to_jsonb(h);
end;
$$;
revoke all on function public.library_work_server(uuid,uuid,boolean),public.library_metadata(uuid,uuid,jsonb),public.library_decide(uuid,uuid,uuid,text),public.library_publish(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.library_work_server(uuid,uuid,boolean),public.library_metadata(uuid,uuid,jsonb),public.library_decide(uuid,uuid,uuid,text),public.library_publish(uuid,uuid,uuid,jsonb) to service_role;

create or replace function public.source_gateway_open(p_actor uuid,p_session_id uuid,p_hit_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare hit public.source_hits; decision jsonb;
begin
  perform 1 from private.source_policy_clock where singleton for share;
  select * into hit from public.source_hits where id=p_hit_id and user_id=p_actor and session_id=p_session_id;
  if not found then raise exception 'Source unavailable' using errcode='42501'; end if;
  perform 1 from public.learning_sessions where id=p_session_id and user_id=p_actor for share;
  decision := case when hit.provider='sefaria' then public.library_decide(p_actor,p_session_id,hit.library_work_id,hit.version_key) else private.evaluate_source(p_actor,p_session_id,hit.source_key) end;
  if coalesce((decision->>'allowed')::boolean,false) is not true then raise exception 'Saved source outside current approved library' using errcode='PT403'; end if;
  return to_jsonb(hit)||jsonb_build_object('current_access',decision);
end;
$$;
create or replace function public.source_gateway_history(p_actor uuid,p_session_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.learning_sessions where id=p_session_id and user_id=p_actor) then raise exception 'Session unavailable' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'title',h.title,'canonical_ref',h.canonical_ref,'retrieved_at',h.retrieved_at,'is_mock',h.is_mock,'policy_decision',h.policy_decision,'policy_rule_id',h.policy_rule_id,'library_approval_id',h.library_approval_id,
    'decision',case when h.provider='sefaria' then public.library_decide(p_actor,p_session_id,h.library_work_id,h.version_key) else private.evaluate_source(p_actor,p_session_id,h.source_key) end) order by h.retrieved_at desc) from public.source_hits h where h.user_id=p_actor and h.session_id=p_session_id),'[]');
end;
$$;
