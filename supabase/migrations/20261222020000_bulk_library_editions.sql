-- Bulk review is an explicit snapshot of exact matches, never a future wildcard.
create function public.library_bulk_edition_targets(p_version text,p_category text) returns jsonb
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
 'needs_check',not exists(select 1 from public.library_editions v where v.work_id=w.id and v.active and v.fetched_at>now()-interval '1 day'),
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

create function public.library_apply_edition(p_version text,p_category text,p_expected_revision bigint,p_work_ids uuid[],p_default boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare rev bigint; snapshot jsonb; target jsonb; target_id uuid; choices jsonb; origin public.library_editions;
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 select revision into rev from private.source_policy_clock where singleton for update;
 if rev is distinct from p_expected_revision then raise exception 'Library changed; review the matches again' using errcode='PT409'; end if;
 if p_default is null or coalesce(cardinality(p_work_ids),0)<1 or cardinality(p_work_ids)>2000 or (select count(distinct id) from unnest(p_work_ids) id)<>cardinality(p_work_ids) then raise exception 'Select distinct target books' using errcode='22023'; end if;
 snapshot:=public.library_bulk_edition_targets(p_version,p_category);
 select * into origin from public.library_editions where version_key=p_version;
 foreach target_id in array p_work_ids loop
  select v into target from jsonb_array_elements(snapshot->'works') v where v->>'id'=target_id::text;
  if target is null or target->>'version_key' is null or (target->>'blocked')::boolean or (target->>'needs_check')::boolean then raise exception 'A target is unavailable; review the matches again' using errcode='PT409'; end if;
  perform public.library_preview_permitted(auth.uid(),target_id,target->>'version_key');
  choices:=jsonb_build_array(jsonb_build_object('version_key',target->>'version_key','allowed',true,'preferred',p_default or (target->>'preferred')::boolean));
  if p_default then
   choices:=choices||coalesce((select jsonb_agg(jsonb_build_object('version_key',e.version_key,'allowed',s.allowed,'preferred',false)) from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=target_id and e.active and e.language_family=origin.language_family and e.version_key<>target->>'version_key' and s.preferred),'[]');
  end if;
  select revision into rev from private.source_policy_clock where singleton;
  perform public.library_save_editions(target_id,rev,choices);
 end loop;
 return jsonb_build_object('applied',cardinality(p_work_ids),'revision',(select revision from private.source_policy_clock where singleton));
end; $$;
revoke all on function public.library_bulk_edition_targets(text,text),public.library_apply_edition(text,text,bigint,uuid[],boolean) from public,anon;
grant execute on function public.library_bulk_edition_targets(text,text),public.library_apply_edition(text,text,bigint,uuid[],boolean) to authenticated;
