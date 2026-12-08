alter table public.library_approval_events add constraint library_approval_work_identity unique(work_id,id);
alter table public.library_works add constraint library_approval_same_work foreign key(id,current_approval_id) references public.library_approval_events(work_id,id);
alter table public.source_hits add constraint source_hit_library_authority foreign key(library_work_id,library_approval_id) references public.library_approval_events(work_id,id);
alter table public.source_hits add constraint source_hit_library_identity check(provider<>'sefaria' or (library_work_id is not null and library_approval_id is not null and not is_mock));
-- Keep established mock error contracts while rechecking Sefaria approval.
create or replace function public.source_gateway_open(p_actor uuid,p_session_id uuid,p_hit_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare hit public.source_hits; decision jsonb;
begin
  perform 1 from private.source_policy_clock where singleton for share;
  select * into hit from public.source_hits where id=p_hit_id and user_id=p_actor and session_id=p_session_id;
  if not found then raise exception 'Source record unavailable' using errcode='42501'; end if;
  perform 1 from public.learning_sessions where id=p_session_id and user_id=p_actor for share;
  decision := case when hit.provider='sefaria' then public.library_decide(p_actor,p_session_id,hit.library_work_id,hit.version_key) else private.evaluate_source(p_actor,p_session_id,hit.source_key) end;
  if coalesce((decision->>'allowed')::boolean,false) is not true then
    if hit.provider='sefaria' then raise exception 'Saved source outside current approved library' using errcode='PT403'; end if;
    raise exception 'Saved source blocked by current policy or permission' using errcode='PT403';
  end if;
  return to_jsonb(hit)||jsonb_build_object('current_access',decision);
end;
$$;
