begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(22);
insert into auth.users(id,email,raw_user_meta_data) values
 ('a0000000-0000-0000-0000-000000000001','tree-sql-admin@example.invalid','{"display_name":"Tree SQL admin"}'),
 ('a0000000-0000-0000-0000-000000000002','tree-sql-user@example.invalid','{"display_name":"Tree SQL learner"}');
update profiles set role='GLOBAL_ADMIN' where id='a0000000-0000-0000-0000-000000000001';
insert into library_categories(key,path,title,position) values('tree-base',array['TREE BASE'],'TREE BASE',0),('tree-rashi',array['TREE RASHI'],'TREE RASHI',1);
insert into library_works(id,title,paths,policy_category_keys,metadata)
select ('a1000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'SYNTHETIC '||book,'[["TREE BASE"]]',array['sefaria/tree-base'],jsonb_build_object('order',n)
from unnest(array['Genesis','Exodus','Leviticus','Numbers','Deuteronomy']) with ordinality t(book,n);
insert into library_works(id,title,paths,policy_category_keys,metadata)
select ('a2000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'SYNTHETIC Rashi on '||book,'[["TREE RASHI"]]',array['sefaria/tree-rashi'],jsonb_build_object('base_text_titles',jsonb_build_array('SYNTHETIC '||book))
from unnest(array['Genesis','Exodus','Leviticus','Numbers','Deuteronomy']) with ordinality t(book,n);
insert into library_memberships(work_id,category_key) select id,case when title like 'SYNTHETIC Rashi%' then 'tree-rashi' else 'tree-base' end from library_works where id::text like 'a1000000-%' or id::text like 'a2000000-%';
select library_register_editions('a0000000-0000-0000-0000-000000000001','a2000000-0000-0000-0000-000000000001','[{"version_key":"tree:he","versionTitle":"SYNTHETIC Hebrew","language":"he","languageFamilyName":"hebrew"},{"version_key":"tree:en","versionTitle":"SYNTHETIC English","language":"en","languageFamilyName":"english"}]');
select library_register_editions('a0000000-0000-0000-0000-000000000001','a2000000-0000-0000-0000-000000000003','[{"version_key":"tree:blocked","versionTitle":"SYNTHETIC blocked","language":"he","languageFamilyName":"hebrew"}]');
set local role authenticated;
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000001',true);
select library_save((library_overview()->>'revision')::bigint,'[{"id":"a2000000-0000-0000-0000-000000000002","approved":true},{"id":"a2000000-0000-0000-0000-000000000004","approved":true}]');
select is((select array_agg(w->>'title' order by n) from jsonb_array_elements(library_tree_works('tree-rashi')->'works') with ordinality t(w,n)),array['SYNTHETIC Rashi on Genesis','SYNTHETIC Rashi on Exodus','SYNTHETIC Rashi on Leviticus','SYNTHETIC Rashi on Numbers','SYNTHETIC Rashi on Deuteronomy'],'Commentaries inherit canonical order from exact base titles');
select is((select array_agg(w->>'title' order by n) from jsonb_array_elements(library_tree_works('tree-rashi',0,'APPROVED')->'works') with ordinality t(w,n)),array['SYNTHETIC Rashi on Exodus','SYNTHETIC Rashi on Numbers'],'Approved tree contains only approved books in canonical order');
select is((select array_agg(w->>'title' order by n) from jsonb_array_elements(library_tree_works('tree-rashi',0,'UNAPPROVED')->'works') with ordinality t(w,n)),array['SYNTHETIC Rashi on Genesis','SYNTHETIC Rashi on Leviticus','SYNTHETIC Rashi on Deuteronomy'],'Unapproved tree contains only unapproved canonical books');
select is(library_tree_works('tree-rashi',1,'APPROVED')->'works'->0->>'title','SYNTHETIC Rashi on Numbers','Approved filtering and canonical sorting precede pagination');
select is(library_page('SYNTHETIC Rashi',null,'ALL',0)->'works'->0->>'title','SYNTHETIC Rashi on Genesis','Search also uses base canonical order');
select is(library_get_work('a2000000-0000-0000-0000-000000000002')->>'approved','true','Selected work summary returns actual saved approval');
select is(library_get_work('a2000000-0000-0000-0000-000000000001')->>'approved','false','Discovering editions does not approve the book');
select library_save_editions('a2000000-0000-0000-0000-000000000001',(library_overview()->>'revision')::bigint,'[{"version_key":"tree:he","allowed":true,"preferred":true}]');
select is(library_get_work('a2000000-0000-0000-0000-000000000001')->>'approved','true','Saving an allowed edition also approves its book');
reset role;
select is((select count(*)::integer from library_editions e join library_edition_events s on s.id=e.current_selection_id where e.work_id='a2000000-0000-0000-0000-000000000001' and s.allowed),1,'Only the explicitly selected language is allowed');
set local role authenticated;
select library_save_editions('a2000000-0000-0000-0000-000000000001',(library_overview()->>'revision')::bigint,'[{"version_key":"tree:en","allowed":true,"preferred":true}]');
reset role;
select is((select count(*)::integer from library_approval_events where work_id='a2000000-0000-0000-0000-000000000001'),1,'Subsequent edition saves do not duplicate book approval events');
set local role authenticated;
select library_save_editions('a2000000-0000-0000-0000-000000000001',(library_overview()->>'revision')::bigint,'[{"version_key":"tree:he","allowed":false,"preferred":false},{"version_key":"tree:en","allowed":false,"preferred":false}]');
select is((select count(*)::integer from jsonb_array_elements(library_available())w where w->>'id'='a2000000-0000-0000-0000-000000000001'),0,'No allowed editions means no learner availability');
select is(library_get_work('a2000000-0000-0000-0000-000000000001')->>'approved','true','Removing editions preserves the independent explicit book status');
select library_save_editions('a2000000-0000-0000-0000-000000000003',(library_overview()->>'revision')::bigint,'[]');
select is(library_get_work('a2000000-0000-0000-0000-000000000003')->>'approved','false','An empty save never approves an unapproved book');
reset role;
insert into source_policy_rules(scope_type,scope_key,state,revision,admin_display_name) values('VERSION','tree:blocked','EXCLUDED',0,'Tree SQL fixture');
set local role authenticated;
select throws_ok($q$select library_save_editions('a2000000-0000-0000-0000-000000000003',(library_overview()->>'revision')::bigint,'[{"version_key":"tree:blocked","allowed":true,"preferred":false}]')$q$,'PT403','Preview blocked by global policy','Excluded edition cannot automatically approve its book');
reset role;
select is((select count(*)::integer from library_edition_events where version_key='tree:blocked'),0,'Rejected approval leaves no edition decision');
set local role authenticated;
select is(library_get_work('a2000000-0000-0000-0000-000000000003')->>'approved','false','Rejected approval leaves the book unapproved');
select library_save_editions('a2000000-0000-0000-0000-000000000001',(library_overview()->>'revision')::bigint,'[{"version_key":"tree:he","allowed":true,"preferred":true}]');
select library_save((library_overview()->>'revision')::bigint,'[{"id":"a2000000-0000-0000-0000-000000000001","approved":false}]');
select is(library_get_work('a2000000-0000-0000-0000-000000000001')->>'approved','false','Explicit removal still blocks a book with saved allowed editions');
select library_save((library_overview()->>'revision')::bigint,'[{"id":"a2000000-0000-0000-0000-000000000001","approved":true}]');
select is((select count(*)::integer from jsonb_array_elements(library_available())w where w->>'id'='a2000000-0000-0000-0000-000000000001'),1,'Explicit book approval repairs previously saved edition selections');
select set_config('request.jwt.claim.sub','a0000000-0000-0000-0000-000000000002',true);
select throws_ok($q$select library_get_work('a2000000-0000-0000-0000-000000000001')$q$,'42501','Admin required','Learner cannot access admin work summary');
select throws_ok($q$select library_tree_works('tree-rashi',0,'APPROVED')$q$,'42501','Admin required','Learner cannot access filtered admin tree');
set local role anon;
select throws_like($q$select library_get_work('a2000000-0000-0000-0000-000000000001')$q$,'%permission denied%','Anonymous access to summary is denied');
select throws_like($q$select library_tree_works('tree-rashi',0,'UNAPPROVED')$q$,'%permission denied%','Anonymous filtered tree access is denied');
reset role;
select * from finish();
rollback;
