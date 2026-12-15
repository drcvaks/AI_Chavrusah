-- Work approval and edition approval are independent mandatory gates.
create table public.library_editions (
 version_key text primary key, work_id uuid not null references public.library_works(id),
 version_title text not null, language text not null, language_family text not null,
 metadata jsonb not null, active boolean not null default true, fetched_at timestamptz not null default now(), current_selection_id uuid,
 unique(work_id,language,version_title)
);
create index library_editions_work on public.library_editions(work_id) where active;
create table public.library_edition_events (
 id uuid primary key default gen_random_uuid(), version_key text not null references public.library_editions(version_key),
 allowed boolean not null, preferred boolean not null default false check(not preferred or allowed),
 revision bigint not null, admin_id uuid references public.profiles(id) on delete set null,
 admin_name text not null, created_at timestamptz not null default now(), unique(version_key,id)
);
alter table public.library_editions add constraint edition_current_selection foreign key(version_key,current_selection_id) references public.library_edition_events(version_key,id);
alter table public.library_editions enable row level security;
alter table public.library_edition_events enable row level security;
revoke all on public.library_editions,public.library_edition_events from public,anon,authenticated;
grant select on public.library_editions,public.library_edition_events to authenticated;
grant all on public.library_editions,public.library_edition_events to service_role;
create policy edition_admin_read on public.library_editions for select to authenticated using((select public.is_global_admin()));
create policy edition_event_admin_read on public.library_edition_events for select to authenticated using((select public.is_global_admin()));

create function public.library_tree_works(p_category text,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 if p_offset<0 then raise exception 'Invalid offset' using errcode='22023'; end if;
 return (with matches as (
  select w.*,coalesce(a.approved,false) approved,private.library_excluded(w) excluded,
   coalesce((select jsonb_agg(category_key) from public.library_memberships where work_id=w.id),'[]') category_keys
  from public.library_works w join public.library_categories c on c.key=p_category and c.active
  left join public.library_approval_events a on a.id=w.current_approval_id
  where w.active and exists(select 1 from jsonb_array_elements(w.paths) p where p=to_jsonb(c.path))
 ) select jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),'total',(select count(*) from matches),
 'works',coalesce((select jsonb_agg(to_jsonb(t)-'index_metadata' order by title) from(select * from matches order by title limit 40 offset p_offset)t),'[]')));
end;
$$;
revoke all on function public.library_tree_works(text,integer) from public,anon;
grant execute on function public.library_tree_works(text,integer) to authenticated;

create function public.library_register_editions(p_actor uuid,p_work uuid,p_editions jsonb) returns void language plpgsql security definer set search_path='' as $$
declare lost boolean;
begin
 if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 if not exists(select 1 from public.library_works where id=p_work and active) or jsonb_typeof(p_editions)<>'array' or jsonb_array_length(p_editions)>1000 then raise exception 'Invalid edition catalog' using errcode='22023'; end if;
 perform 1 from private.source_policy_clock where singleton for update;
 select exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=p_work and e.active and s.allowed and not exists(select 1 from jsonb_array_elements(p_editions) x where x->>'version_key'=e.version_key and x->>'languageFamilyName'=e.language_family)) into lost;
 update public.library_editions e set active=false where work_id=p_work and e.active and not exists(select 1 from jsonb_array_elements(p_editions) x where x->>'version_key'=e.version_key);
 insert into public.library_editions(version_key,work_id,version_title,language,language_family,metadata)
 select x->>'version_key',p_work,x->>'versionTitle',x->>'language',x->>'languageFamilyName',x from jsonb_array_elements(p_editions) x
 on conflict(version_key) do update set active=true,metadata=excluded.metadata,fetched_at=now(),language_family=excluded.language_family,
  current_selection_id=case when not library_editions.active or library_editions.language_family<>excluded.language_family then null else library_editions.current_selection_id end
 where library_editions.work_id=p_work and library_editions.version_title=excluded.version_title and library_editions.language=excluded.language;
 if lost then update private.source_policy_clock set revision=revision+1 where singleton; end if;
end;
$$;
create function public.library_edition_config(p_actor uuid,p_work uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 return jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),
  'editions',coalesce((select jsonb_agg(e.metadata||jsonb_build_object('version_key',e.version_key,'allowed',coalesce(s.allowed,false),'preferred',coalesce(s.preferred,false)) order by e.language_family,e.version_title)
  from public.library_editions e left join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=p_work and e.active),'[]'));
end;
$$;
create function public.library_save_editions(p_work uuid,p_expected_revision bigint,p_choices jsonb) returns void language plpgsql security definer set search_path='' as $$
declare rev bigint; x jsonb; e public.library_editions; old public.library_edition_events; event_id uuid; actor_name text;
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 select revision into rev from private.source_policy_clock where singleton for update;
 if rev is distinct from p_expected_revision then raise exception 'Edition selections changed; reload before saving' using errcode='PT409'; end if;
 if jsonb_typeof(p_choices)<>'array' or jsonb_array_length(p_choices)>1000 or (select count(distinct value->>'version_key') from jsonb_array_elements(p_choices))<>jsonb_array_length(p_choices) then raise exception 'Invalid edition selection' using errcode='22023'; end if;
 select display_name into actor_name from public.profiles where id=auth.uid();
 for x in select value from jsonb_array_elements(p_choices) loop
  if jsonb_typeof(x->'allowed') is distinct from 'boolean' or jsonb_typeof(x->'preferred') is distinct from 'boolean' or ((x->>'preferred')::boolean and not (x->>'allowed')::boolean) then raise exception 'Invalid edition preference' using errcode='22023'; end if;
  select * into e from public.library_editions where version_key=x->>'version_key' and work_id=p_work and active;
  if not found then raise exception 'Edition unavailable; reload' using errcode='PT409'; end if;
  select * into old from public.library_edition_events where id=e.current_selection_id;
  if old.id is null or old.allowed is distinct from (x->>'allowed')::boolean or old.preferred is distinct from (x->>'preferred')::boolean then
   insert into public.library_edition_events(version_key,allowed,preferred,revision,admin_id,admin_name)
   values(e.version_key,(x->>'allowed')::boolean,(x->>'preferred')::boolean,rev+1,auth.uid(),actor_name) returning id into event_id;
   update public.library_editions set current_selection_id=event_id where version_key=e.version_key;
  end if;
 end loop;
 if exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=p_work and e.active and s.allowed and s.preferred group by e.language_family having count(*)>1) then raise exception 'Choose one default per language' using errcode='22023'; end if;
 update private.source_policy_clock set revision=revision+1 where singleton;
end;
$$;
revoke all on function public.library_save_editions(uuid,bigint,jsonb) from public,anon;
grant execute on function public.library_save_editions(uuid,bigint,jsonb) to authenticated;
revoke all on function public.library_register_editions(uuid,uuid,jsonb),public.library_edition_config(uuid,uuid) from public,anon,authenticated;
grant execute on function public.library_register_editions(uuid,uuid,jsonb),public.library_edition_config(uuid,uuid) to service_role;

alter function public.library_decide(uuid,uuid,uuid,text) rename to library_decide_work;
alter function public.library_decide_work(uuid,uuid,uuid,text) set schema private;
revoke all on function private.library_decide_work(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
create function public.library_decide(p_actor uuid,p_session uuid,p_work uuid,p_version text default '') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; selection_id uuid;
begin
 result:=private.library_decide_work(p_actor,p_session,p_work,p_version);
 if coalesce((result->>'allowed')::boolean,false) is not true or p_version='' then return result; end if;
 select s.id into selection_id from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.version_key=p_version and e.work_id=p_work and e.active and s.allowed;
 if not found then return result||jsonb_build_object('allowed',false,'state','DENIED','reason','EDITION_NOT_APPROVED'); end if;
 return result||jsonb_build_object('edition_selection_id',selection_id);
end;
$$;
revoke all on function public.library_decide(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.library_decide(uuid,uuid,uuid,text) to service_role;
create function public.library_allowed_editions(p_actor uuid,p_session uuid,p_work uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce((public.library_decide(p_actor,p_session,p_work)->>'allowed')::boolean,false) is not true then raise exception 'Work outside approved library' using errcode='PT403'; end if;
 return coalesce((select jsonb_agg(e.metadata||jsonb_build_object('version_key',e.version_key,'allowed',true,'preferred',s.preferred) order by s.preferred desc,e.language_family,e.version_title) from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id
 where e.work_id=p_work and e.active and s.allowed and (public.library_decide(p_actor,p_session,p_work,e.version_key)->>'allowed')::boolean),'[]');
end;
$$;
revoke all on function public.library_allowed_editions(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.library_allowed_editions(uuid,uuid,uuid) to service_role;
create or replace function public.library_available() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'he_title',w.he_title) order by w.title) from public.library_works w join public.library_approval_events a on a.id=w.current_approval_id
 where w.active and a.approved and not private.library_excluded(w) and exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=w.id and e.active and s.allowed)),'[]');
end;
$$;

-- Admin inspection of a not-yet-selected edition is explicit and never produces
-- accepted SourceHits or AI evidence. Global exclusions still apply.
create function public.library_preview_permitted(p_actor uuid,p_work uuid,p_version text) returns boolean language plpgsql security definer set search_path='' as $$
declare w public.library_works;
begin
 perform 1 from private.source_policy_clock where singleton for share;
 if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 select * into w from public.library_works where id=p_work and active;
 if not found or not exists(select 1 from public.library_editions where work_id=p_work and version_key=p_version and active) then raise exception 'Edition unavailable' using errcode='PT403'; end if;
 if exists(select 1 from public.source_policy_rules r where r.active and r.state in ('EXCLUDED','ON_REQUEST') and (
  (r.scope_type='WORK' and r.scope_key='sefaria:work:'||w.id::text) or (r.scope_type='CATEGORY' and r.scope_key=any(w.policy_category_keys)) or
  (r.scope_type='AUTHOR' and r.scope_key in(select 'sefaria:author:'||lower(v->>'slug') from jsonb_array_elements(w.authors)v)) or (r.scope_type='VERSION' and r.scope_key=p_version))) then raise exception 'Preview blocked by global policy' using errcode='PT403'; end if;
 return true;
end;
$$;
revoke all on function public.library_preview_permitted(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.library_preview_permitted(uuid,uuid,text) to service_role;
