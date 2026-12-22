begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(18);
insert into auth.users(id,email,raw_user_meta_data) values
 ('80000000-0000-0000-0000-000000000001','order-sql-admin@example.invalid','{"display_name":"Order SQL admin"}'),
 ('80000000-0000-0000-0000-000000000002','order-sql-user@example.invalid','{"display_name":"Order SQL learner"}');
update profiles set role='GLOBAL_ADMIN' where id='80000000-0000-0000-0000-000000000001';
insert into library_categories(key,path,title,position) values('["BROWSER ORDER FIXTURE"]',array['BROWSER ORDER FIXTURE'],'BROWSER ORDER FIXTURE',0);
insert into library_works(id,title,paths,policy_category_keys,metadata) values
 ('82000000-0000-0000-0000-000000000001','SYNTHETIC Z first','[["BROWSER ORDER FIXTURE"]]',array['sefaria/order-fixture'],'{"order":1}'),
 ('82000000-0000-0000-0000-000000000002','SYNTHETIC A second','[["BROWSER ORDER FIXTURE"]]',array['sefaria/order-fixture'],'{"order":2}'),
 ('82000000-0000-0000-0000-000000000003','SYNTHETIC M tenth','[["BROWSER ORDER FIXTURE"]]',array['sefaria/order-fixture'],'{"order":10}'),
 ('82000000-0000-0000-0000-000000000004','SYNTHETIC unknown A','[["BROWSER ORDER FIXTURE"]]',array['sefaria/order-fixture'],'{}'),
 ('82000000-0000-0000-0000-000000000005','SYNTHETIC unknown Z','[["BROWSER ORDER FIXTURE"]]',array['sefaria/order-fixture'],'{"order":"invalid"}');
select is(private.library_canonical_order('{"order":10}'),array[10]::numeric[],'Canonical numbers are numeric, not title sorting');
select ok(private.library_canonical_order('{"order":[1,2]}')<private.library_canonical_order('{"order":[1,10]}'),'Array positions retain numeric hierarchy');
select is(private.library_canonical_order('{"order":[1,"bad"]}'),null::numeric[],'Invalid provider ordering uses fallback safely');
select is(private.library_canonical_order('{}'),null::numeric[],'Missing order has a stable title fallback');
set local role authenticated;
select set_config('request.jwt.claim.sub','80000000-0000-0000-0000-000000000001',true);
select is((select array_agg(v->>'title' order by n) from jsonb_array_elements(public.library_tree_works('["BROWSER ORDER FIXTURE"]')->'works') with ordinality x(v,n)),array['SYNTHETIC Z first','SYNTHETIC A second','SYNTHETIC M tenth','SYNTHETIC unknown A','SYNTHETIC unknown Z'],'Tree returns canonical works followed by stable fallback titles');
select is(public.library_tree_works('["BROWSER ORDER FIXTURE"]',1)->'works'->0->>'title','SYNTHETIC A second','Pagination is applied after canonical sorting');
select throws_like($q$select public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')$q$,'%permission denied%','Ordinary clients cannot impersonate the privileged edition inspector');
reset role;
select public.library_register_editions('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001','[{"version_key":"hint:target:he","versionTitle":"SYNTHETIC shared edition","language":"he","languageFamilyName":"hebrew"}]');
select public.library_register_editions('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000002','[{"version_key":"hint:origin:he","versionTitle":"SYNTHETIC shared edition","language":"he","languageFamilyName":"hebrew"}]');
select public.library_register_editions('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000003','[{"version_key":"hint:wrong-family","versionTitle":"SYNTHETIC shared edition","language":"he","languageFamilyName":"yiddish"}]');
select is(jsonb_array_length(public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')->'editions'->0->'allowed_elsewhere'),0,'Unselected editions create no suggestions');
select throws_ok($q$select public.library_edition_config('80000000-0000-0000-0000-000000000002','82000000-0000-0000-0000-000000000001')$q$,'42501','Admin required','Learner actor cannot read cross-book approval details');
set local role authenticated;
select set_config('request.jwt.claim.sub','80000000-0000-0000-0000-000000000001',true);
select public.library_save((public.library_overview()->>'revision')::bigint,'[{"id":"82000000-0000-0000-0000-000000000002","approved":true},{"id":"82000000-0000-0000-0000-000000000003","approved":true}]');
select public.library_save_editions('82000000-0000-0000-0000-000000000002',(public.library_overview()->>'revision')::bigint,'[{"version_key":"hint:origin:he","allowed":true,"preferred":true}]');
select public.library_save_editions('82000000-0000-0000-0000-000000000003',(public.library_overview()->>'revision')::bigint,'[{"version_key":"hint:wrong-family","allowed":true,"preferred":true}]');
reset role;
select is(jsonb_array_length(public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')->'editions'->0->'allowed_elsewhere'),1,'Suggestion requires exact language family as well as version title');
select is(public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')->'editions'->0->'allowed_elsewhere'->0->>'title','SYNTHETIC A second','Suggestion names the exact origin work');
select is(public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')->'editions'->0->>'allowed','false','A prior choice never approves the current book');
select is(public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')->'editions'->0->>'preferred','false','A prior default never becomes the current default');
select is((select count(*)::integer from public.library_edition_events where version_key='hint:target:he'),0,'Reading suggestions creates no target decision events');
insert into source_policy_rules(scope_type,scope_key,state,revision,admin_display_name) values('VERSION','hint:origin:he','EXCLUDED',0,'SQL fixture');
select is(jsonb_array_length(public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')->'editions'->0->'allowed_elsewhere'),0,'An excluded origin edition is not suggested');
update source_policy_rules set active=false where scope_key='hint:origin:he';
set local role authenticated;
select set_config('request.jwt.claim.sub','80000000-0000-0000-0000-000000000001',true);
select public.library_save_editions('82000000-0000-0000-0000-000000000002',(public.library_overview()->>'revision')::bigint,'[{"version_key":"hint:origin:he","allowed":false,"preferred":false}]');
reset role;
select is(jsonb_array_length(public.library_edition_config('80000000-0000-0000-0000-000000000001','82000000-0000-0000-0000-000000000001')->'editions'->0->'allowed_elsewhere'),0,'Removing the origin edition removes its suggestion');
set local role authenticated;
select set_config('request.jwt.claim.sub','80000000-0000-0000-0000-000000000002',true);
select throws_ok($q$select public.library_tree_works('["BROWSER ORDER FIXTURE"]')$q$,'42501','Admin required','Canonical browsing remains administrator-only');
reset role;
select is((select count(*)::integer from public.library_works where id='82000000-0000-0000-0000-000000000001' and current_approval_id is not null),0,'Suggestion review never approves the target work');
select * from finish();
rollback;
