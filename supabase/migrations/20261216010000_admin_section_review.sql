-- Check both preview editions against one policy snapshot before returning a
-- bilingual section. This grants no learning permission and stores no text.
create function public.library_review_permissions(p_actor uuid,p_work uuid,p_versions text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare version text; result jsonb:='{}';
begin
 perform 1 from private.source_policy_clock where singleton for share;
 if not exists(select 1 from public.profiles where id=p_actor and role='GLOBAL_ADMIN') then raise exception 'Admin required' using errcode='42501'; end if;
 if cardinality(p_versions) not between 1 and 2 then raise exception 'Select one or two review editions' using errcode='22023'; end if;
 foreach version in array p_versions loop
  begin
   perform public.library_preview_permitted(p_actor,p_work,version);
   result:=result||jsonb_build_object(version,true);
  exception when sqlstate 'PT403' then result:=result||jsonb_build_object(version,false);
  end;
 end loop;
 return result;
end;
$$;
revoke all on function public.library_review_permissions(uuid,uuid,text[]) from public,anon,authenticated;
grant execute on function public.library_review_permissions(uuid,uuid,text[]) to service_role;
