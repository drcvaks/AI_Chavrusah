create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table private.edition_index_settings (
 singleton boolean primary key default true check(singleton),
 worker_token text not null default (gen_random_uuid()::text||gen_random_uuid()::text),
 export_date timestamptz, export_loaded_at timestamptz
);
insert into private.edition_index_settings(singleton) values(true);
create table private.edition_export_candidates (
 work_id uuid not null references public.library_works(id) on delete cascade,
 bucket text not null check(bucket in ('he','en')), filename text not null,
 exported_at timestamptz not null, primary key(work_id,bucket,filename)
);
create index edition_export_candidate_match on private.edition_export_candidates(bucket,filename);
create table private.edition_index_jobs (
 work_id uuid primary key references public.library_works(id) on delete cascade,
 requested_by uuid not null references public.profiles(id) on delete cascade,
 state text not null default 'queued' check(state in ('queued','running','done','error')),
 priority integer not null default 10, attempts integer not null default 0,
 queued_at timestamptz not null default now(), retry_at timestamptz not null default now(),
 lease uuid, started_at timestamptz, finished_at timestamptz, last_error text
);
create index edition_index_queue on private.edition_index_jobs(priority,retry_at,queued_at) where state in ('queued','running');
revoke all on private.edition_index_settings,private.edition_export_candidates,private.edition_index_jobs from public,anon,authenticated;

create function private.edition_index_summary(category text) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('total',count(*),'indexed',count(*) filter(where w.editions_checked_at is not null),
 'fresh',count(*) filter(where w.editions_checked_at>now()-interval '7 days'),
 'queued',count(*) filter(where j.state='queued'),'running',count(*) filter(where j.state='running'),
 'failed',count(*) filter(where j.state='error'),'updated_at',max(w.editions_checked_at),
 'export_date',(select export_date from private.edition_index_settings where singleton))
 from public.library_works w left join private.edition_index_jobs j on j.work_id=w.id
 where w.active and (category is null or exists(select 1 from public.library_memberships m where m.work_id=w.id and m.category_key=category));
$$;
create function public.library_edition_index_status(p_category text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 return private.edition_index_summary(p_category);
end; $$;

create function private.queue_edition_index(actor uuid,category text,version text,force_refresh boolean) returns void
language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 if category is not null and not exists(select 1 from public.library_categories where key=category and active) then raise exception 'Category unavailable' using errcode='22023'; end if;
 insert into private.edition_index_jobs(work_id,requested_by,priority)
 select w.id,actor,case
  when exists(select 1 from private.edition_export_candidates c join public.library_editions e on e.version_key=version
   where c.work_id=w.id and c.bucket=e.language and c.filename=regexp_replace(e.version_title,'[/:()<>"|?*\r\n\t\\]','','g')) then 0
  when exists(select 1 from public.library_approval_events a where a.id=w.current_approval_id and a.approved) then 1
  when w.paths @> '[["Tanakh","Torah"]]'::jsonb or (w.metadata->>'dependence' is null and exists(select 1 from jsonb_array_elements(w.paths)p where p->>0='Talmud' and p->>1='Bavli')) then 2 else 10 end
 from public.library_works w where w.active
 and (category is null or exists(select 1 from public.library_memberships m where m.work_id=w.id and m.category_key=category))
 and (force_refresh or w.editions_checked_at is null or w.editions_checked_at<now()-interval '7 days')
 on conflict(work_id) do update set requested_by=excluded.requested_by,priority=least(edition_index_jobs.priority,excluded.priority),
 state='queued',attempts=0,retry_at=now(),queued_at=now(),last_error=null
 where edition_index_jobs.state in ('done','error');
 -- Raise priority of work already waiting without restarting active leases.
 update private.edition_index_jobs j set priority=0 from private.edition_export_candidates c,public.library_editions e
 where j.work_id=c.work_id and j.state='queued' and e.version_key=version and c.bucket=e.language
 and c.filename=regexp_replace(e.version_title,'[/:()<>"|?*\r\n\t\\]','','g')
 and (category is null or exists(select 1 from public.library_memberships m where m.work_id=j.work_id and m.category_key=category));
end; $$;

create function private.dispatch_edition_index() returns bigint language plpgsql security definer set search_path='' as $$
declare request_id bigint;
begin
 if (select count(*) from private.edition_index_jobs where state='running' and started_at>now()-interval '3 minutes')>=20 then return null; end if;
 if not exists(select 1 from private.edition_index_jobs where (state='queued' and retry_at<=now()) or (state='running' and started_at<now()-interval '3 minutes')) then return null; end if;
 select net.http_post(url:='https://mmkbwjprujnrvmryeapi.supabase.co/functions/v1/edition-index-worker',
 headers:=jsonb_build_object('Content-Type','application/json','x-job-token',(select worker_token from private.edition_index_settings where singleton)),body:='{}'::jsonb,timeout_milliseconds:=120000) into request_id;
 return request_id;
end; $$;
create function public.library_edition_index_request(p_category text default null,p_version text default null,p_force boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 if p_force is null then raise exception 'Invalid refresh request' using errcode='22023'; end if;
 perform private.queue_edition_index(auth.uid(),p_category,p_version,p_force);
 perform private.dispatch_edition_index();
 return private.edition_index_summary(p_category);
end; $$;

create function public.library_edition_index_claim(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare available integer;
begin
 perform 1 from private.edition_index_settings where singleton and worker_token=p_token for update;
 if not found then raise exception 'Worker access denied' using errcode='42501'; end if;
 select greatest(0,20-count(*))::integer into available from private.edition_index_jobs where state='running' and started_at>now()-interval '3 minutes';
 return (with candidates as (
  select j.work_id from private.edition_index_jobs j join public.library_works w on w.id=j.work_id and w.active
  where (j.state='queued' and j.retry_at<=now()) or (j.state='running' and j.started_at<now()-interval '3 minutes')
  order by j.priority,private.library_work_order(w) nulls last,j.queued_at,w.title limit least(available,12) for update of j skip locked
 ), claimed as (
  update private.edition_index_jobs j set state='running',lease=gen_random_uuid(),started_at=now(),attempts=attempts+1 from candidates c where j.work_id=c.work_id returning j.*
 ) select coalesce(jsonb_agg(jsonb_build_object('work_id',j.work_id,'actor',j.requested_by,'lease',j.lease,'title',w.title)),'[]') from claimed j join public.library_works w on w.id=j.work_id);
end; $$;
create function public.library_edition_index_finish(p_work uuid,p_lease uuid,p_editions jsonb default null) returns boolean language plpgsql security definer set search_path='' as $$
declare job private.edition_index_jobs;
begin
 select * into job from private.edition_index_jobs where work_id=p_work and lease=p_lease and state='running' for update;
 if not found then return false; end if;
 if p_editions is null then
  update private.edition_index_jobs set state=case when attempts>=4 then 'error' else 'queued' end,retry_at=now()+make_interval(secs=>least(3600,60*(attempts*attempts))),lease=null,last_error='Edition metadata could not be refreshed; previous index retained.' where work_id=p_work;
 else
  perform public.library_register_editions(job.requested_by,p_work,p_editions);
  update private.edition_index_jobs set state='done',lease=null,finished_at=now(),last_error=null where work_id=p_work;
 end if;
 return true;
end; $$;

create function public.library_edition_export_import(p_actor uuid,p_exported_at timestamptz,p_rows jsonb,p_final boolean default false) returns integer
language plpgsql security definer set search_path='' as $$
declare inserted integer;
begin
 if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>1000 or p_exported_at is null or p_exported_at>now()+interval '1 day' then raise exception 'Invalid export metadata' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows)x where x->>'bucket' not in ('he','en') or coalesce(length(x->>'title'),0) not between 1 and 1000 or coalesce(length(x->>'filename'),0) not between 1 and 1000 or x->>'filename'='merged') then raise exception 'Invalid export candidate' using errcode='22023'; end if;
 insert into private.edition_export_candidates(work_id,bucket,filename,exported_at)
 select w.id,x->>'bucket',x->>'filename',p_exported_at from jsonb_array_elements(p_rows)x join public.library_works w on w.title=x->>'title' and w.active
 on conflict(work_id,bucket,filename) do update set exported_at=excluded.exported_at;
 get diagnostics inserted=row_count;
 if p_final then
  delete from private.edition_export_candidates where exported_at<p_exported_at;
  update private.edition_index_settings set export_date=p_exported_at,export_loaded_at=now() where singleton;
 end if;
 return inserted;
end; $$;

-- Daily queue maintenance; per-book freshness is shared by all administrators.
create function private.enqueue_due_editions() returns void language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 select id into actor from public.profiles where role='GLOBAL_ADMIN' order by created_at limit 1;
 if actor is not null then perform private.queue_edition_index(actor,null,null,false); end if;
end; $$;

revoke all on function private.edition_index_summary(text),private.queue_edition_index(uuid,text,text,boolean),private.dispatch_edition_index(),private.enqueue_due_editions() from public,anon,authenticated;
revoke all on function public.library_edition_index_status(text),public.library_edition_index_request(text,text,boolean) from public,anon;
grant execute on function public.library_edition_index_status(text),public.library_edition_index_request(text,text,boolean) to authenticated;
revoke all on function public.library_edition_index_claim(text),public.library_edition_index_finish(uuid,uuid,jsonb),public.library_edition_export_import(uuid,timestamptz,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.library_edition_index_claim(text),public.library_edition_index_finish(uuid,uuid,jsonb),public.library_edition_export_import(uuid,timestamptz,jsonb,boolean) to service_role;
select cron.schedule('edition-index-worker','* * * * *',$job$select private.dispatch_edition_index();$job$);
select cron.schedule('edition-index-refresh','15 3 * * *',$job$select private.enqueue_due_editions();$job$);

create or replace function public.library_bulk_edition_targets(p_version text,p_category text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare origin public.library_editions;
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 select e.* into origin from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id and s.allowed
 join public.library_works w on w.id=e.work_id and w.active join public.library_approval_events a on a.id=w.current_approval_id and a.approved
 where e.version_key=p_version and e.active;
 if not found then raise exception 'Save and approve the origin work and edition first' using errcode='PT403'; end if;
 perform public.library_preview_permitted(auth.uid(),origin.work_id,p_version);
 if not exists(select 1 from public.library_categories where key=p_category and active) then raise exception 'Choose an active category' using errcode='22023'; end if;
 return jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),'index',private.edition_index_summary(p_category),'works',coalesce((
 select jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'he_title',w.he_title,'approved',coalesce(a.approved,false),
 'version_key',e.version_key,'allowed',coalesce(s.allowed,false),'preferred',coalesce(s.preferred,false),
 'needs_check',coalesce(w.editions_checked_at,(select max(v.fetched_at) from public.library_editions v where v.work_id=w.id and v.active),'-infinity'::timestamptz)<now()-interval '30 days',
 'blocked',private.library_excluded(w) or exists(select 1 from public.source_policy_rules r where r.active and r.state in ('EXCLUDED','ON_REQUEST') and (
 (r.scope_type='WORK' and r.scope_key='sefaria:work:'||w.id::text) or (r.scope_type='CATEGORY' and r.scope_key=any(w.policy_category_keys)) or
 (r.scope_type='AUTHOR' and r.scope_key in(select 'sefaria:author:'||lower(v->>'slug') from jsonb_array_elements(w.authors)v)) or (r.scope_type='VERSION' and r.scope_key=e.version_key))))
 order by private.library_work_order(w) nulls last,w.title,w.id)
 from public.library_works w join public.library_memberships m on m.work_id=w.id and m.category_key=p_category
 left join public.library_approval_events a on a.id=w.current_approval_id
 left join public.library_editions e on e.work_id=w.id and e.active and e.version_title=origin.version_title and e.language=origin.language and e.language_family=origin.language_family
 left join public.library_edition_events s on s.id=e.current_selection_id
 where w.active and w.id<>origin.work_id),'[]'));
end; $$;
