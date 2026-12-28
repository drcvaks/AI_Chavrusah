-- Sheets store ordered pointers and the learner's own notes, never copied text.
create table public.source_sheets (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 200),
 introduction text not null default '' check(length(introduction)<=10000),
 entries jsonb not null default '[]' check(jsonb_typeof(entries)='array' and jsonb_array_length(entries)<=150 and octet_length(entries::text)<=250000),
 revision integer not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.source_sheets enable row level security;
revoke all on public.source_sheets from public,anon,authenticated;
create index source_sheets_owner_time on public.source_sheets(owner_id,updated_at desc);

create function public.source_sheet_list() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'count',jsonb_array_length(s.entries),'updated_at',s.updated_at) order by s.updated_at desc,s.id) from public.source_sheets s where s.owner_id=auth.uid()),'[]');
end;
$$;

create function public.source_sheet_save(p_id uuid,p_revision integer,p_title text,p_introduction text,p_entries jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.source_sheets; entry jsonb; previous jsonb; normalized jsonb:='[]'; ids uuid[]:='{}'; hit_ids uuid[]; hit_id uuid; h public.source_hits; work_id uuid; seen_languages text[];
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 perform 1 from private.source_policy_clock where singleton for share;
 if p_title is null or length(btrim(p_title)) not between 1 and 200 or p_introduction is null or length(p_introduction)>10000 or jsonb_typeof(p_entries) is distinct from 'array' or jsonb_array_length(p_entries)>150 or octet_length(p_entries::text)>250000 then raise exception 'Invalid source sheet' using errcode='22023'; end if;
 if p_id is not null then
  select * into s from public.source_sheets where id=p_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Sheet unavailable' using errcode='42501'; end if;
  if s.revision is distinct from p_revision then raise exception 'Sheet changed elsewhere; reload before saving' using errcode='PT409'; end if;
 end if;
 for entry in select value from jsonb_array_elements(p_entries) loop
  if jsonb_typeof(entry) is distinct from 'object' or (entry->>'id') is null or jsonb_typeof(entry->'reference') is distinct from 'string' or length(entry->>'reference') not between 1 and 300 or jsonb_typeof(entry->'hit_ids') is distinct from 'array' or jsonb_array_length(entry->'hit_ids') not between 1 and 2 or jsonb_typeof(entry->'note') is distinct from 'string' or length(entry->>'note')>10000 then raise exception 'Invalid sheet entry' using errcode='22023'; end if;
  if (entry->>'id')::uuid=any(ids) then raise exception 'Duplicate sheet entry' using errcode='22023'; end if;
  ids:=array_append(ids,(entry->>'id')::uuid);
  hit_ids:=array(select value::uuid from jsonb_array_elements_text(entry->'hit_ids'));
  if cardinality(hit_ids)<>(select count(distinct v) from unnest(hit_ids)v) then raise exception 'Duplicate source record' using errcode='22023'; end if;
  -- Existing pointers may remain in a sheet after revocation. They never expose
  -- text on open, and cannot be changed into different, unauthorized pointers.
  select value into previous from jsonb_array_elements(coalesce(s.entries,'[]')) where value->>'id'=entry->>'id';
  if previous is null or previous->>'reference' is distinct from entry->>'reference' or previous->'hit_ids' is distinct from entry->'hit_ids' then
   work_id:=null; seen_languages:='{}';
   foreach hit_id in array hit_ids loop
    select * into h from public.source_hits where id=hit_id and user_id=auth.uid() and provider='sefaria' and not is_mock;
    if not found then raise exception 'Source unavailable' using errcode='42501'; end if;
    perform public.source_gateway_open(auth.uid(),h.session_id,h.id);
    if work_id is not null and h.library_work_id<>work_id or h.language=any(seen_languages) then raise exception 'Choose editions of the same work in different languages' using errcode='22023'; end if;
    work_id:=h.library_work_id; seen_languages:=array_append(seen_languages,h.language);
    if entry->>'reference'<>h.canonical_ref and not coalesce((
     jsonb_typeof(h.provenance_metadata->'segment_refs')='array' and jsonb_typeof(h.provenance_metadata->'raw_text')='array'
     and jsonb_array_length(h.provenance_metadata->'segment_refs')=jsonb_array_length(h.provenance_metadata->'raw_text')
     and not exists(select 1 from jsonb_array_elements(h.provenance_metadata->'raw_text')t where jsonb_typeof(t)<>'string')
     and h.provenance_metadata->'segment_refs' ? (entry->>'reference')),false) then raise exception 'Reference is not in the retrieved source' using errcode='22023'; end if;
   end loop;
  end if;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('id',entry->>'id','reference',entry->>'reference','hit_ids',to_jsonb(hit_ids),'note',entry->>'note'));
 end loop;
 if p_id is null then
  insert into public.source_sheets(owner_id,title,introduction,entries) values(auth.uid(),btrim(p_title),p_introduction,normalized) returning * into s;
 else
  update public.source_sheets set title=btrim(p_title),introduction=p_introduction,entries=normalized,revision=revision+1,updated_at=now() where id=s.id returning * into s;
 end if;
 return jsonb_build_object('id',s.id,'revision',s.revision);
end;
$$;

create function public.source_sheet_open(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.source_sheets; entry jsonb; hit_id uuid; session_id uuid; hits jsonb; result jsonb:='[]'; blocked boolean;
begin
 perform 1 from private.source_policy_clock where singleton for share;
 select * into s from public.source_sheets where id=p_id and owner_id=auth.uid();
 if not found then raise exception 'Sheet unavailable' using errcode='42501'; end if;
 for entry in select value from jsonb_array_elements(s.entries) loop
  hits:='[]'; blocked:=false;
  begin
   for hit_id in select value::uuid from jsonb_array_elements_text(entry->'hit_ids') loop
    select h.session_id into session_id from public.source_hits h where h.id=hit_id and h.user_id=auth.uid();
    if session_id is null then raise exception 'Source unavailable' using errcode='42501'; end if;
    hits:=hits||jsonb_build_array(public.source_gateway_open(auth.uid(),session_id,hit_id));
   end loop;
  exception when sqlstate 'PT403' or insufficient_privilege then hits:='[]'; blocked:=true;
  end;
  result:=result||jsonb_build_array(entry||jsonb_build_object('hits',hits,'blocked',blocked));
 end loop;
 return jsonb_build_object('id',s.id,'title',s.title,'introduction',s.introduction,'revision',s.revision,'entries',result);
end;
$$;

revoke all on function public.source_sheet_list(),public.source_sheet_save(uuid,integer,text,text,jsonb),public.source_sheet_open(uuid) from public,anon;
grant execute on function public.source_sheet_list(),public.source_sheet_save(uuid,integer,text,text,jsonb),public.source_sheet_open(uuid) to authenticated;

-- Approved metadata only. Exact contents and every edition still use the gateway.
create or replace function public.library_available() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'he_title',w.he_title,'paths',w.paths,'base_titles',coalesce(w.metadata->'base_text_titles',w.index_metadata->'base_text_titles','[]'),'collective_title',coalesce(w.metadata->'collectiveTitle',w.index_metadata->'collective_title'),'category_order',(select min(c.position) from public.library_memberships m join public.library_categories c on c.key=m.category_key where m.work_id=w.id)) order by private.library_work_order(w) nulls last,w.title,w.id)
 from public.library_works w join public.library_approval_events a on a.id=w.current_approval_id where w.active and a.approved and not private.library_excluded(w) and exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=w.id and e.active and s.allowed)),'[]');
end;
$$;
