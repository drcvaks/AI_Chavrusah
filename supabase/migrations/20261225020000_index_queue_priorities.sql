create or replace function private.queue_edition_index(actor uuid,category text,version text,force_refresh boolean) returns void
language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 if category is not null and not exists(select 1 from public.library_categories where key=category and active) then raise exception 'Category unavailable' using errcode='22023'; end if;
 insert into private.edition_index_jobs(work_id,requested_by,priority)
 select w.id,actor,case
  when exists(select 1 from private.edition_export_candidates c join public.library_editions e on e.version_key=version
   where c.work_id=w.id and c.bucket=e.language and c.filename=regexp_replace(e.version_title,'[/:()<>"|?*\r\n\t\\]','','g')) then 0
  when exists(select 1 from public.library_approval_events a where a.id=w.current_approval_id and a.approved) then 1
  when exists(select 1 from jsonb_array_elements(w.paths)p where p='["Tanakh","Torah"]'::jsonb) or (w.metadata->>'dependence' is null and exists(select 1 from jsonb_array_elements(w.paths)p where p->>0='Talmud' and p->>1='Bavli')) then 2 else 10 end
 from public.library_works w where w.active
 and (category is null or exists(select 1 from public.library_memberships m where m.work_id=w.id and m.category_key=category))
 and (force_refresh or w.editions_checked_at is null or w.editions_checked_at<now()-interval '7 days')
 on conflict(work_id) do update set requested_by=excluded.requested_by,priority=least(edition_index_jobs.priority,excluded.priority),
 state='queued',attempts=0,retry_at=now(),queued_at=now(),last_error=null
 where edition_index_jobs.state in ('done','error') or (edition_index_jobs.state='queued' and not exists(select 1 from public.profiles where id=edition_index_jobs.requested_by and role='GLOBAL_ADMIN'));
 -- Raise priority of work already waiting without restarting active leases.
 update private.edition_index_jobs j set priority=0 from private.edition_export_candidates c,public.library_editions e
 where j.work_id=c.work_id and j.state='queued' and e.version_key=version and c.bucket=e.language
 and c.filename=regexp_replace(e.version_title,'[/:()<>"|?*\r\n\t\\]','','g')
 and (category is null or exists(select 1 from public.library_memberships m where m.work_id=j.work_id and m.category_key=category));
end; $$;
revoke execute on all functions in schema net from public,anon,authenticated;
