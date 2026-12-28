-- Preserve the Sefaria category positions as well as each work's canonical order.
create or replace function public.library_available() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'title',w.title,'he_title',w.he_title,'paths',w.paths,'base_titles',coalesce(w.metadata->'base_text_titles',w.index_metadata->'base_text_titles','[]'),'collective_title',coalesce(w.metadata->'collectiveTitle',w.index_metadata->'collective_title'),'category_positions',(select jsonb_object_agg(c.key,c.position) from public.library_memberships m join public.library_categories c on c.key=m.category_key where m.work_id=w.id)) order by private.library_work_order(w) nulls last,w.title,w.id)
 from public.library_works w join public.library_approval_events a on a.id=w.current_approval_id where w.active and a.approved and not private.library_excluded(w) and exists(select 1 from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id where e.work_id=w.id and e.active and s.allowed)),'[]');
end;
$$;
