-- The metadata-only work check uses an empty version key. Accepted evidence
-- must never use that shortcut, even through a privileged provider adapter.
create function private.guard_library_edition_evidence() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from private.source_policy_clock where singleton for share;
 if not exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id
  where e.version_key=new.version_key and e.work_id=new.library_work_id and e.version_title=new.version_title and e.language=new.language
   and e.active and s.allowed and new.policy_snapshot->>'edition_selection_id'=s.id::text) then
  raise exception 'Edition outside approved library' using errcode='PT403';
 end if;
 return new;
end;
$$;
revoke all on function private.guard_library_edition_evidence() from public,anon,authenticated,service_role;
create trigger guard_library_edition_evidence before insert on public.source_hits for each row when(new.provider='sefaria') execute function private.guard_library_edition_evidence();
