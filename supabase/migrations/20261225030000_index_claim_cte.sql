create or replace function public.library_edition_index_claim(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare available integer; result jsonb;
begin
 perform 1 from private.edition_index_settings where singleton and worker_token=p_token for update;
 if not found then raise exception 'Worker access denied' using errcode='42501'; end if;
 select greatest(0,20-count(*))::integer into available from private.edition_index_jobs where state='running' and started_at>now()-interval '3 minutes';
 with candidates as (
  select j.work_id from private.edition_index_jobs j join public.library_works w on w.id=j.work_id and w.active
  where (j.state='queued' and j.retry_at<=now()) or (j.state='running' and j.started_at<now()-interval '3 minutes')
  order by j.priority,private.library_work_order(w) nulls last,j.queued_at,w.title limit least(available,12) for update of j skip locked
 ), claimed as (
  update private.edition_index_jobs j set state='running',lease=gen_random_uuid(),started_at=now(),attempts=attempts+1 from candidates c where j.work_id=c.work_id returning j.*
 ) select coalesce(jsonb_agg(jsonb_build_object('work_id',j.work_id,'actor',j.requested_by,'lease',j.lease,'title',w.title)),'[]') into result from claimed j join public.library_works w on w.id=j.work_id;
 return result;
end; $$;
