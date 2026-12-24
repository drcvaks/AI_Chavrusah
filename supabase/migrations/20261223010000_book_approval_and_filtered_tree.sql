create or replace function public.library_save_editions(p_work uuid,p_expected_revision bigint,p_choices jsonb) returns void language plpgsql security definer set search_path='' as $$
declare rev bigint; x jsonb; edition_row public.library_editions; old public.library_edition_events; event_id uuid; actor_name text;
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 select revision into rev from private.source_policy_clock where singleton for update;
 if rev is distinct from p_expected_revision then raise exception 'Edition selections changed; reload before saving' using errcode='PT409'; end if;
 if jsonb_typeof(p_choices)<>'array' or jsonb_array_length(p_choices)>1000 or (select count(distinct value->>'version_key') from jsonb_array_elements(p_choices))<>jsonb_array_length(p_choices) then raise exception 'Invalid edition selection' using errcode='22023'; end if;
 select display_name into actor_name from public.profiles where id=auth.uid();
 for x in select value from jsonb_array_elements(p_choices) loop
  if jsonb_typeof(x->'allowed') is distinct from 'boolean' or jsonb_typeof(x->'preferred') is distinct from 'boolean' or ((x->>'preferred')::boolean and not (x->>'allowed')::boolean) then raise exception 'Invalid edition preference' using errcode='22023'; end if;
  select * into edition_row from public.library_editions where version_key=x->>'version_key' and work_id=p_work and active;
  if not found then raise exception 'Edition unavailable; reload' using errcode='PT409'; end if;
  if (x->>'allowed')::boolean then perform public.library_preview_permitted(auth.uid(),p_work,edition_row.version_key); end if;
  select * into old from public.library_edition_events where id=edition_row.current_selection_id;
  if old.id is null or old.allowed is distinct from (x->>'allowed')::boolean or old.preferred is distinct from (x->>'preferred')::boolean then
   insert into public.library_edition_events(version_key,allowed,preferred,revision,admin_id,admin_name)
   values(edition_row.version_key,(x->>'allowed')::boolean,(x->>'preferred')::boolean,rev+1,auth.uid(),actor_name) returning id into event_id;
   update public.library_editions set current_selection_id=event_id where version_key=edition_row.version_key;
  end if;
 end loop;
 if exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=p_work and e.active and s.allowed and s.preferred group by e.language_family having count(*)>1) then raise exception 'Choose one default per language' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_choices) v where (v->>'allowed')::boolean) and not exists(select 1 from public.library_works w join public.library_approval_events a on a.id=w.current_approval_id and a.approved where w.id=p_work) then
  perform public.library_save(rev,jsonb_build_array(jsonb_build_object('id',p_work,'approved',true)));
 end if;
 update private.source_policy_clock set revision=greatest(revision,rev+1) where singleton;
end;
$$;

create function private.library_work_order(w public.library_works) returns numeric[]
language sql stable set search_path='' as $$
 select coalesce(private.library_canonical_order(w.metadata),(
  select private.library_canonical_order(b.metadata) from jsonb_array_elements(
   case when jsonb_typeof(w.metadata->'base_text_titles')='array' then w.metadata->'base_text_titles'
    when jsonb_typeof(w.index_metadata->'base_text_titles')='array' then w.index_metadata->'base_text_titles' else '[]'::jsonb end) t
  join public.library_works b on b.title=case jsonb_typeof(t) when 'string' then t#>>'{}' when 'object' then t->>'en' end and b.active
  where private.library_canonical_order(b.metadata) is not null order by private.library_canonical_order(b.metadata),b.id limit 1));
$$;
revoke all on function private.library_work_order(public.library_works) from public,anon,authenticated;

drop function public.library_tree_works(text,integer);
create function public.library_tree_works(p_category text,p_offset integer default 0,p_status text default 'ALL') returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 if p_offset<0 or p_status not in ('ALL','APPROVED','UNAPPROVED','REVIEW') then raise exception 'Invalid filter' using errcode='22023'; end if;
 return (with matches as (
  select w.*,coalesce(a.approved,false) approved,private.library_excluded(w) excluded,private.library_work_order(w) canonical_order,
   coalesce((select jsonb_agg(category_key) from public.library_memberships where work_id=w.id),'[]') category_keys
  from public.library_works w join public.library_categories c on c.key=p_category and c.active
  left join public.library_approval_events a on a.id=w.current_approval_id
  where w.active and exists(select 1 from jsonb_array_elements(w.paths) p where p=to_jsonb(c.path))
   and (p_status='ALL' or (p_status='APPROVED' and a.approved) or (p_status='UNAPPROVED' and not coalesce(a.approved,false)) or (p_status='REVIEW' and w.current_approval_id is null))
 ) select jsonb_build_object('revision',(select revision from private.source_policy_clock where singleton),'total',(select count(*) from matches),
 'works',coalesce((select jsonb_agg(to_jsonb(t)-'index_metadata'-'canonical_order' order by canonical_order nulls last,title,id) from(select * from matches order by canonical_order nulls last,title,id limit 40 offset p_offset)t),'[]')));
end; $$;
revoke all on function public.library_tree_works(text,integer,text) from public,anon;
grant execute on function public.library_tree_works(text,integer,text) to authenticated;

create function public.library_get_work(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
 return (select (to_jsonb(w)-'index_metadata')||jsonb_build_object('approved',coalesce(a.approved,false),'excluded',private.library_excluded(w),
 'category_keys',coalesce((select jsonb_agg(category_key) from public.library_memberships where work_id=w.id),'[]'))
 from public.library_works w left join public.library_approval_events a on a.id=w.current_approval_id where w.id=p_id and w.active);
end; $$;
revoke all on function public.library_get_work(uuid) from public,anon;
grant execute on function public.library_get_work(uuid) to authenticated;

create or replace function public.library_page(p_query text default '',p_category text default null,p_status text default 'ALL',p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not public.is_global_admin() then raise exception 'Admin required' using errcode='42501'; end if;
  if p_status not in ('ALL','APPROVED','UNAPPROVED','REVIEW') or p_offset<0 or length(p_query)>200 then raise exception 'Invalid filter' using errcode='22023'; end if;
  with matches as (
    select w.*,coalesce(a.approved,false) approved,private.library_excluded(w) excluded,private.library_work_order(w) canonical_order,
      coalesce((select jsonb_agg(m.category_key) from public.library_memberships m where m.work_id=w.id),'[]') category_keys
    from public.library_works w left join public.library_approval_events a on a.id=w.current_approval_id where w.active
      and (p_category is null or exists(select 1 from public.library_memberships m where m.work_id=w.id and m.category_key=p_category))
      and (p_status='ALL' or (p_status='APPROVED' and a.approved) or (p_status='UNAPPROVED' and not coalesce(a.approved,false)) or (p_status='REVIEW' and w.current_approval_id is null))
      and (p_query='' or position(private.library_search(p_query) in private.library_search(w.title||' '||w.he_title||' '||coalesce(w.index_metadata->>'titleVariants','')||' '||coalesce(w.index_metadata->>'heTitleVariants','')))>0)
  ) select jsonb_build_object('total',(select count(*) from matches),'revision',(select revision from private.source_policy_clock where singleton),
    'works',coalesce((select jsonb_agg(to_jsonb(p)-'index_metadata'-'canonical_order' order by p.canonical_order nulls last,p.title,p.id) from (select * from matches order by canonical_order nulls last,title,id limit 40 offset p_offset) p),'[]')) into result;
  return result;
end;
$$;
