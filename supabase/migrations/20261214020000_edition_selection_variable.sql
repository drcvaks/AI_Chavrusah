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
  select * into old from public.library_edition_events where id=edition_row.current_selection_id;
  if old.id is null or old.allowed is distinct from (x->>'allowed')::boolean or old.preferred is distinct from (x->>'preferred')::boolean then
   insert into public.library_edition_events(version_key,allowed,preferred,revision,admin_id,admin_name)
   values(edition_row.version_key,(x->>'allowed')::boolean,(x->>'preferred')::boolean,rev+1,auth.uid(),actor_name) returning id into event_id;
   update public.library_editions set current_selection_id=event_id where version_key=edition_row.version_key;
  end if;
 end loop;
 if exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=p_work and e.active and s.allowed and s.preferred group by e.language_family having count(*)>1) then raise exception 'Choose one default per language' using errcode='22023'; end if;
 update private.source_policy_clock set revision=revision+1 where singleton;
end;
$$;
