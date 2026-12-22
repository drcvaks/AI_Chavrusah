alter table public.library_works add column editions_checked_at timestamptz;
create or replace function public.library_register_editions(p_actor uuid,p_work uuid,p_editions jsonb) returns void language plpgsql security definer set search_path='' as $$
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
 update public.library_works set editions_checked_at=now() where id=p_work;
 if lost then update private.source_policy_clock set revision=revision+1 where singleton; end if;
end;
$$;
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
 return jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),'works',coalesce((
 select jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'he_title',w.he_title,'approved',coalesce(a.approved,false),
 'version_key',e.version_key,'allowed',coalesce(s.allowed,false),'preferred',coalesce(s.preferred,false),
 'needs_check',coalesce(w.editions_checked_at,(select max(v.fetched_at) from public.library_editions v where v.work_id=w.id and v.active),'-infinity'::timestamptz)<now()-interval '1 day',
 'blocked',private.library_excluded(w) or exists(select 1 from public.source_policy_rules r where r.active and r.state in ('EXCLUDED','ON_REQUEST') and (
 (r.scope_type='WORK' and r.scope_key='sefaria:work:'||w.id::text) or (r.scope_type='CATEGORY' and r.scope_key=any(w.policy_category_keys)) or
 (r.scope_type='AUTHOR' and r.scope_key in(select 'sefaria:author:'||lower(v->>'slug') from jsonb_array_elements(w.authors)v)) or (r.scope_type='VERSION' and r.scope_key=e.version_key))))
 order by private.library_canonical_order(w.metadata) nulls last,w.title,w.id)
 from public.library_works w join public.library_memberships m on m.work_id=w.id and m.category_key=p_category
 left join public.library_approval_events a on a.id=w.current_approval_id
 left join public.library_editions e on e.work_id=w.id and e.active and e.version_title=origin.version_title and e.language=origin.language and e.language_family=origin.language_family
 left join public.library_edition_events s on s.id=e.current_selection_id
 where w.active and w.id<>origin.work_id),'[]'));
end; $$;
