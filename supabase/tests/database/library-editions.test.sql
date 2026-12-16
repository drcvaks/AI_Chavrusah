begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(28);
insert into auth.users(id,email,raw_user_meta_data) values
 ('60000000-0000-0000-0000-000000000001','edition-sql-admin@example.invalid','{"display_name":"Edition SQL admin"}'),
 ('60000000-0000-0000-0000-000000000002','edition-sql-user@example.invalid','{"display_name":"Edition SQL learner"}');
update profiles set role='GLOBAL_ADMIN' where id='60000000-0000-0000-0000-000000000001';
insert into learning_sessions(id,user_id,title) values('61000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000002','Edition test session');
insert into library_categories(key,path,title,position) values('["EDITION TEST"]',array['EDITION TEST'],'EDITION TEST',0);
insert into library_works(id,title,he_title,paths,policy_category_keys,metadata) values('62000000-0000-0000-0000-000000000001','SQL EDITION WORK','בדיקה','[["EDITION TEST"]]',array['sefaria/edition-test'],'{}');
create temporary table edition_state(hit uuid);
insert into edition_state default values;
select public.library_register_editions('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','[
 {"version_key":"sql:edition:he-a","versionTitle":"Hebrew A","language":"he","languageFamilyName":"hebrew"},
 {"version_key":"sql:edition:he-b","versionTitle":"Hebrew B","language":"he","languageFamilyName":"hebrew"},
 {"version_key":"sql:edition:en-a","versionTitle":"English A","language":"en","languageFamilyName":"english"}]');
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:he-a')->>'reason','WORK_NOT_APPROVED','Edition cannot supply missing work approval');
select ok(public.library_preview_permitted('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:he-a'),'Explicit admin preview permitted before approval');
select is(public.library_review_permissions('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001',array['sql:edition:he-a','sql:edition:en-a'])->>'sql:edition:he-a','true','Whole-section review checks both editions without granting approval');
select throws_ok($q$select public.library_review_permissions('60000000-0000-0000-0000-000000000002','62000000-0000-0000-0000-000000000001',array['sql:edition:he-a'])$q$,'42501','Admin required','A service caller cannot pass a learner as review actor');
select is((select count(*)::integer from source_hits where library_work_id='62000000-0000-0000-0000-000000000001'),0,'Preview permission creates no accepted evidence');
set local role authenticated;
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000002',true);
select throws_ok($q$select public.library_save_editions('62000000-0000-0000-0000-000000000001',0,'[]')$q$,'42501','Admin required','Learner cannot change edition choices');
select throws_like($q$select public.library_register_editions('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','[]')$q$,'%permission denied%','Learner cannot impersonate edition registrar');
select throws_like($q$select public.library_preview_permitted('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:he-a')$q$,'%permission denied%','Learner cannot invoke privileged admin preview');
select throws_like($q$select public.library_review_permissions('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001',array['sql:edition:he-a'])$q$,'%permission denied%','Client cannot call privileged bilingual review policy');
select throws_like($q$update public.library_editions set active=true$q$,'%permission denied%','Direct edition mutations denied');
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000001',true);
select is((public.library_tree_works('["EDITION TEST"]')->>'total')::integer,1,'Leaf category exposes its actual work');
select public.library_save((public.library_overview()->>'revision')::bigint,'[{"id":"62000000-0000-0000-0000-000000000001","approved":true}]');
reset role;
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:he-a')->>'reason','EDITION_NOT_APPROVED','Work approval does not approve all editions');
set local role authenticated;
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000001',true);
select throws_ok($q$select public.library_save_editions('62000000-0000-0000-0000-000000000001',0,'[]')$q$,'PT409','Edition selections changed; reload before saving','Stale edition save rejected');
select throws_ok($q$select public.library_save_editions('62000000-0000-0000-0000-000000000001',(public.library_overview()->>'revision')::bigint,'[{"version_key":"sql:edition:he-a","allowed":true,"preferred":true},{"version_key":"sql:edition:he-b","allowed":true,"preferred":true}]')$q$,'22023','Choose one default per language','Two Hebrew defaults roll back atomically');
select public.library_save_editions('62000000-0000-0000-0000-000000000001',(public.library_overview()->>'revision')::bigint,'[{"version_key":"sql:edition:he-a","allowed":true,"preferred":true},{"version_key":"sql:edition:en-a","allowed":true,"preferred":true}]');
reset role;
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:he-a')->>'allowed','true','Selected Hebrew edition allowed');
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:he-b')->>'allowed','false','Unselected Hebrew edition denied');
select is(jsonb_array_length(public.library_allowed_editions('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001')),2,'Learner sees only selected editions');
select is((select count(*)::integer from library_editions e join library_edition_events s on s.id=e.current_selection_id where e.work_id='62000000-0000-0000-0000-000000000001' and s.preferred),2,'Separate Hebrew and English defaults retained');
update edition_state set hit=(public.library_publish('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001',
 '{"title":"SQL EDITION WORK","canonical_ref":"SQL EDITION WORK 1:1","source_key":"sql:edition:hit","version_key":"sql:edition:he-a","version_title":"Hebrew A","language":"he","text":"SYNTHETIC TEST ONLY","provenance":{}}')->>'id')::uuid;
select ok((select policy_snapshot->>'edition_selection_id' is not null from source_hits where id=(select hit from edition_state)),'Accepted hit records its edition authorization');
set local role authenticated;
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000001',true);
select public.library_save_editions('62000000-0000-0000-0000-000000000001',(public.library_overview()->>'revision')::bigint,'[{"version_key":"sql:edition:he-a","allowed":false,"preferred":false}]');
reset role;
select throws_ok($q$select public.source_gateway_open('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001',(select hit from edition_state))$q$,'PT403','Saved source outside current approved library','Removing only an edition blocks old cached passage');
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:en-a')->>'allowed','true','Removing Hebrew leaves selected English available');
select public.library_register_editions('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001',
 (select jsonb_agg(metadata) from library_editions where work_id='62000000-0000-0000-0000-000000000001')||'[{"version_key":"sql:edition:he-c","versionTitle":"Hebrew C","language":"he","languageFamilyName":"hebrew"}]'::jsonb);
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:he-c')->>'allowed','false','Newly discovered edition never inherits approval');
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:en-a')->>'allowed','true','Edition metadata refresh preserves previous selections');
insert into source_policy_rules(scope_type,scope_key,state,revision,admin_display_name) values('VERSION','sql:edition:en-a','EXCLUDED',0,'SQL fixture');
select is(public.library_decide('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:en-a')->>'allowed','false','Global edition exclusion wins');
select throws_ok($q$select public.library_preview_permitted('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','sql:edition:en-a')$q$,'PT403','Preview blocked by global policy','Admin samples cannot bypass an exclusion');
select is(public.library_review_permissions('60000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001',array['sql:edition:he-a','sql:edition:en-a']),'{"sql:edition:he-a":true,"sql:edition:en-a":false}'::jsonb,'Bilingual permission snapshot blocks excluded column and preserves permitted one');
select throws_like($q$select public.library_publish('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','{"version_key":"sql:edition:he-b"}')$q$,'%Source outside approved library%','Forged publication cannot bypass edition selection');
select throws_ok($q$select public.library_publish('60000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','{"title":"SQL EDITION WORK","canonical_ref":"SQL EDITION WORK 1:1","source_key":"sql:blank-edition","version_key":"","version_title":"Forged","language":"he","text":"SYNTHETIC ONLY","provenance":{}}')$q$,'PT403','Edition outside approved library','Empty metadata-only version key cannot publish evidence');
select * from finish();
rollback;
