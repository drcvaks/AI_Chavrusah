-- Preserve Sefaria's numeric ordering; textual title order is only a fallback.
create function private.library_canonical_order(metadata jsonb) returns numeric[]
language sql immutable set search_path='' as $$
 select case jsonb_typeof(metadata->'order')
  when 'number' then array[(metadata->>'order')::numeric]
  when 'array' then case when jsonb_array_length(metadata->'order')>0 and not exists(select 1 from jsonb_array_elements(metadata->'order') v where jsonb_typeof(v)<>'number')
   then array(select (v #>> '{}')::numeric from jsonb_array_elements(metadata->'order') with ordinality x(v,n) order by n) end
 end;
$$;
revoke all on function private.library_canonical_order(jsonb) from public,anon,authenticated;

create or replace function public.library_tree_works(p_category text,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 if p_offset<0 then raise exception 'Invalid offset' using errcode='22023'; end if;
 return (with matches as (
  select w.*,coalesce(a.approved,false) approved,private.library_excluded(w) excluded,
   private.library_canonical_order(w.metadata) canonical_order,
   coalesce((select jsonb_agg(category_key) from public.library_memberships where work_id=w.id),'[]') category_keys
  from public.library_works w join public.library_categories c on c.key=p_category and c.active
  left join public.library_approval_events a on a.id=w.current_approval_id
  where w.active and exists(select 1 from jsonb_array_elements(w.paths) p where p=to_jsonb(c.path))
 ) select jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),'total',(select count(*) from matches),
 'works',coalesce((select jsonb_agg(to_jsonb(t)-'index_metadata'-'canonical_order' order by canonical_order nulls last,title,id) from(select * from matches order by canonical_order nulls last,title,id limit 40 offset p_offset)t),'[]')));
end;
$$;

create index library_editions_matching_choice on public.library_editions(version_title,language,language_family) where active;
create or replace function public.library_edition_config(p_actor uuid,p_work uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 return jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),
  'editions',coalesce((select jsonb_agg(e.metadata||jsonb_build_object('version_key',e.version_key,'allowed',coalesce(s.allowed,false),'preferred',coalesce(s.preferred,false),'allowed_elsewhere',usage.works)
   order by e.language_family,(jsonb_array_length(usage.works)>0) desc,coalesce(s.preferred,false) desc,e.version_title)
  from public.library_editions e left join public.library_edition_events s on s.id=e.current_selection_id
  cross join lateral (
   select coalesce(jsonb_agg(jsonb_build_object('work_id',w.id,'title',w.title,'he_title',w.he_title,'preferred',prior.preferred) order by private.library_canonical_order(w.metadata) nulls last,w.title,w.id),'[]') works
   from public.library_editions other join public.library_edition_events prior on prior.id=other.current_selection_id and prior.allowed
   join public.library_works w on w.id=other.work_id and w.active
   join public.library_approval_events a on a.id=w.current_approval_id and a.approved
   where other.active and other.work_id<>p_work and other.version_title=e.version_title and other.language=e.language and other.language_family=e.language_family
   and not exists(select 1 from public.source_policy_rules r where r.active and r.state in ('EXCLUDED','ON_REQUEST') and (
    (r.scope_type='WORK' and r.scope_key='sefaria:work:'||w.id::text) or (r.scope_type='CATEGORY' and r.scope_key=any(w.policy_category_keys)) or
    (r.scope_type='AUTHOR' and r.scope_key in(select 'sefaria:author:'||lower(v->>'slug') from jsonb_array_elements(w.authors)v)) or (r.scope_type='VERSION' and r.scope_key=other.version_key)))
  ) usage
  where e.work_id=p_work and e.active),'[]'));
end;
$$;
-- Existing service-only config permissions and admin-only browser grants remain.
