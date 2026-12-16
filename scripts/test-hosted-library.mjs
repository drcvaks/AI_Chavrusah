import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { runSupabase, queryRows } from './supabase-cli.mjs';
const base=process.env.EXPO_PUBLIC_SUPABASE_URL, publicKey=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert.ok(base&&publicKey);const ref=new URL(base).hostname.split('.')[0];
assert.equal(ref,'mmkbwjprujnrvmryeapi','Only the agreed development project');
const keys=JSON.parse(runSupabase(['projects','api-keys','--project-ref',ref,'--reveal','--output','json']));
const secret=keys.find(k=>k.name==='service_role')?.api_key;assert.ok(secret);
let count=0;const created=[];const originals=[];const editionOriginals=[];const tag=randomBytes(8).toString('hex');
const password=`Catalog!${randomBytes(24).toString('hex')}`;
async function req(path,{token,admin=false,method='GET',body}={}){
 const r=await fetch(base+path,{method,headers:{apikey:admin?secret:publicKey,...(admin||token?{Authorization:`Bearer ${admin?secret:token}`} : {}),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(120000)});
 const text=await r.text();return {ok:r.ok,status:r.status,data:text?JSON.parse(text):null};
}
const rpc=(name,body,token)=>req('/rest/v1/rpc/'+name,{method:'POST',body,token});
const edge=(body,token)=>req('/functions/v1/source-library',{method:'POST',body,token});
function check(value,label){assert.ok(value,label);count++;console.log('PASS:',label);}
async function account(name){const email=`catalog-${tag}-${created.length}@example.invalid`;const r=await req('/auth/v1/admin/users',{admin:true,method:'POST',body:{email,password,email_confirm:true,user_metadata:{display_name:name}}});assert.ok(r.ok);created.push(r.data.id);const s=await req('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});assert.ok(s.ok);return {id:r.data.id,token:s.data.access_token};}
try{
 const admin=await account('Catalog integration test admin');const user=await account('Catalog integration test learner');queryRows(`update public.profiles set role='GLOBAL_ADMIN' where id='${admin.id}';`);
 check((await edge({action:'sync'},user.token)).status===403,'Normal learner cannot synchronize catalog');
 check((await edge({action:'sync'})).status===401,'Anonymous catalog administration denied');
 if(process.argv.includes('--sync')){const s=await edge({action:'sync'},admin.token);assert.ok(s.ok,JSON.stringify(s.data));console.log('SYNC:',JSON.stringify(s.data.sync));check(s.data.sync.work_count>6000,'Real Sefaria catalog synchronized server-side');}
 const overview=await rpc('library_overview',{},admin.token);check(overview.ok&&overview.data.total>6000,'Admin loads cached full catalog and counts');
 check((await rpc('library_overview',{},user.token)).status===403,'Normal learner cannot browse admin catalog');
 const gen=await rpc('library_page',{p_query:'Genesis',p_status:'ALL'},admin.token);const work=gen.data.works.find(w=>w.title==='Genesis');assert.ok(work);
 const heb=await rpc('library_page',{p_query:'בראשית',p_status:'ALL'},admin.token);check(heb.ok&&heb.data.works.some(w=>w.id===work.id),'Hebrew and English search share canonical work identity');
 const rashiPage=await rpc('library_page',{p_query:'Rashi on Genesis',p_status:'ALL'},admin.token);const rashi=rashiPage.data.works.find(w=>w.title==='Rashi on Genesis');assert.ok(rashi);
 const chullinPage=await rpc('library_page',{p_query:'Chullin',p_status:'ALL'},admin.token);const chullin=chullinPage.data.works.find(w=>w.title==='Chullin');assert.ok(chullin);
 for(const w of [work,rashi,chullin])originals.push({id:w.id,current_approval_id:w.current_approval_id});
 const genesisDetail=await edge({action:'detail',work_id:work.id},admin.token);assert.ok(genesisDetail.ok,JSON.stringify(genesisDetail.data));
 const chullinDetail=await edge({action:'detail',work_id:chullin.id},admin.token);assert.ok(chullinDetail.ok,JSON.stringify(chullinDetail.data));
 editionOriginals.push(...queryRows(`select version_key,current_selection_id from public.library_editions where work_id in ('${work.id}','${chullin.id}');`));
 const leaf=await rpc('library_tree_works',{p_category:'["Tanakh","Torah"]'},admin.token);check(leaf.ok&&leaf.data.total===5&&leaf.data.works.some(w=>w.id===work.id),'Expanding Torah exposes the five selectable works');
 const detail=await edge({action:'detail',work_id:rashi.id},admin.token);check(detail.ok&&detail.data.metadata.authors.some(a=>a.slug==='rashi'),'Real commentary metadata includes author and schema');
 const complexPage=await rpc('library_page',{p_query:'Pesach Haggadah',p_status:'ALL'},admin.token);const complex=complexPage.data.works.find(w=>w.title==='Pesach Haggadah');const complexDetail=await edge({action:'detail',work_id:complex.id},admin.token);check(complexDetail.ok&&complexDetail.data.metadata.schema.nodes.length>1,'Complex work retains actual multi-node schema');
 const session=await req('/rest/v1/learning_sessions',{admin:true,method:'POST',body:{id:crypto.randomUUID(),user_id:user.id,title:'Catalog API acceptance'}});
 assert.ok(session.ok);const sessionId=queryRows(`select id from public.learning_sessions where user_id='${user.id}';`)[0].id;
 async function save(changes){const o=await rpc('library_overview',{},admin.token);return rpc('library_save',{p_expected_revision:o.data.revision,p_changes:changes},admin.token);}
 async function saveEditions(id,choices){const o=await rpc('library_overview',{},admin.token);const result=await rpc('library_save_editions',{p_work:id,p_expected_revision:o.data.revision,p_choices:choices},admin.token);assert.ok(result.ok,JSON.stringify(result.data));}
 const hebrew=genesisDetail.data.editions.find(v=>v.versionTitle==='Miqra according to the Masorah'&&v.language==='he');assert.ok(hebrew);
 const english=genesisDetail.data.editions.find(v=>v.languageFamilyName==='english'&&v.license.toLowerCase().includes('public domain'))??genesisDetail.data.editions.find(v=>v.languageFamilyName==='english');assert.ok(english);
 const choices=(heAllowed=true)=>genesisDetail.data.editions.map(v=>({version_key:v.version_key,allowed:(v.version_key===hebrew.version_key&&heAllowed)||v.version_key===english.version_key,preferred:(v.version_key===hebrew.version_key&&heAllowed)||v.version_key===english.version_key}));
 await saveEditions(work.id,genesisDetail.data.editions.map(v=>({version_key:v.version_key,allowed:false,preferred:false})));
 assert.ok((await save([{id:work.id,approved:false},{id:rashi.id,approved:false}])).ok);
 check((await edge({action:'retrieve',work_id:work.id,session_id:sessionId,reference:'Genesis 1:1',version_title:'Miqra according to the Masorah',language:'he'},user.token)).status===403,'Unapproved work denied before provider text retrieval');
 check((await rpc('library_save',{p_expected_revision:0,p_changes:[{id:work.id,approved:true}]},user.token)).status===403,'Normal learner cannot change approvals');
 check((await req('/rest/v1/library_works?id=eq.'+work.id,{token:user.token,method:'PATCH',body:{active:false}})).status===403,'Direct catalog mutation denied');
 assert.ok((await save([{id:work.id,approved:true}])).ok);
 const empty=await edge({action:'versions',work_id:work.id,session_id:sessionId},user.token);check(empty.ok&&empty.data.versions.length===0,'Approving a work never silently approves its editions');
 const preview=await edge({action:'preview',work_id:work.id,version_key:hebrew.version_key,reference:'Genesis 1:1'},admin.token);check(preview.ok&&preview.data.preview.approved_evidence===false&&preview.data.preview.text.length>20,'Administrator can explicitly sample an unselected edition without accepting evidence');
 check((await edge({action:'preview',work_id:work.id,version_key:hebrew.version_key,reference:'Genesis 1:1'},user.token)).status===403,'Learner cannot use administrator preview');
 await saveEditions(work.id,choices());
 const versions=await edge({action:'versions',work_id:work.id,session_id:sessionId},user.token);check(versions.ok&&versions.data.versions.length>0,'Approved work provides edition choices');
 check(versions.data.versions.length===2&&versions.data.versions.every(v=>v.preferred),'Only the chosen Hebrew and English defaults reach learners');
 const edition=versions.data.versions.find(v=>v.versionTitle==='Miqra according to the Masorah'&&v.language==='he');assert.ok(edition);
 const result=await edge({action:'retrieve',work_id:work.id,session_id:sessionId,reference:'בראשית א:א',version_title:edition.versionTitle,language:edition.language},user.token);
 assert.ok(result.ok,JSON.stringify(result.data));check(result.data.hit.canonical_ref==='Genesis 1:1'&&result.data.hit.retrieved_text.length>20,'Approved real Hebrew passage resolves and retrieves exact canonical reference');
 check(result.data.hit.library_approval_id&&result.data.hit.provenance_metadata.license,'Accepted evidence includes positive approval and edition attribution');
 const unselected=genesisDetail.data.editions.find(v=>v.version_key!==hebrew.version_key&&v.version_key!==english.version_key);assert.ok(unselected);
 check((await edge({action:'retrieve',work_id:work.id,session_id:sessionId,reference:'Genesis 1:1',version_title:unselected.versionTitle,language:unselected.language},user.token)).status===403,'Forged request for an unselected real edition is blocked');
 await saveEditions(work.id,choices(false));
 check((await req('/functions/v1/source-gateway',{token:user.token,method:'POST',body:{action:'open',session_id:sessionId,hit_id:result.data.hit.id}})).status===403,'Revoking only the edition blocks cached text while the work stays approved');
 await saveEditions(work.id,choices());
 const mismatch=await edge({action:'retrieve',work_id:work.id,session_id:sessionId,reference:'Rashi on Genesis 1:1:1',version_title:edition.versionTitle,language:edition.language},user.token);
 check(!mismatch.ok&&!mismatch.data.hit,'Commentary cannot borrow the base work approval');
 assert.ok((await save([{id:work.id,approved:false}])).ok);
 const reopen=await req('/functions/v1/source-gateway',{token:user.token,method:'POST',body:{action:'open',session_id:sessionId,hit_id:result.data.hit.id}});check(reopen.status===403,'Removing approval blocks cached accepted text');
 const list=await rpc('library_available',{},user.token);check(list.ok&&!list.data.some(w=>w.id===work.id),'Removed work disappears from learner source availability');
 const invalid=await rpc('library_save',{p_expected_revision:0,p_changes:[{id:work.id,approved:true}]},admin.token);check(invalid.status===409,'Stale administrator selections fail without overwriting');
 assert.ok((await save([{id:chullin.id,approved:true}])).ok);
 const talmudPreferred=chullinDetail.data.editions.find(v=>v.languageFamilyName==='hebrew');assert.ok(talmudPreferred);
 await saveEditions(chullin.id,chullinDetail.data.editions.map(v=>({version_key:v.version_key,allowed:v.version_key===talmudPreferred.version_key,preferred:v.version_key===talmudPreferred.version_key})));
 const talmudVersions=await edge({action:'versions',work_id:chullin.id,session_id:sessionId},user.token);const talmudEdition=talmudVersions.data.versions.find(v=>v.language==='he');assert.ok(talmudEdition);
 const talmud=await edge({action:'retrieve',work_id:chullin.id,session_id:sessionId,reference:'Chullin 57a',version_title:talmudEdition.versionTitle,language:talmudEdition.language},user.token);
 assert.ok(talmud.ok,JSON.stringify(talmud.data));check(talmud.data.hit.canonical_ref==='Chullin 57a'&&talmud.data.hit.retrieved_text.length>100,'Real approved Chullin 57a section retrieved with exact canonical reference');
 check(talmud.data.hit.provenance_metadata.raw_text&&talmud.data.hit.provenance_metadata.version_title===talmudEdition.versionTitle,'Original provider text and exact edition preserved for later verification');
 const review=await edge({action:'review_section',work_id:work.id,reference:'Genesis 1',hebrew_version_key:hebrew.version_key,english_version_key:english.version_key},admin.token);
 assert.ok(review.ok,JSON.stringify(review.data));check(review.data.review.hebrew.segments.length===31&&review.data.review.english.segments.length===31,'Administrator receives all 31 Genesis 1 segments in Hebrew and English');
 check(review.data.review.approved_evidence===false&&review.data.review.english.segments[30].number===31,'Bilingual review preserves segment numbering and remains review-only');
 const review2=await edge({action:'review_section',work_id:work.id,reference:'Genesis 2',hebrew_version_key:hebrew.version_key,english_version_key:english.version_key},admin.token);
 check(review2.ok&&review2.data.review.hebrew.segments.length===25,'Chapter navigation retrieves the complete next chapter');
 check((await edge({action:'review_section',work_id:work.id,reference:'Genesis 1',hebrew_version_key:hebrew.version_key},user.token)).status===403,'Learner cannot use whole-section administrator review');
 const daf=await edge({action:'review_section',work_id:chullin.id,reference:'Chullin 57a',hebrew_version_key:talmudPreferred.version_key},admin.token);
 check(daf.ok&&daf.data.review.hebrew.segments.length>5,'Full Talmud section is available for administrator review');
}finally{
 for(const id of created.slice(1)){assert.ok((await req('/auth/v1/admin/users/'+id,{admin:true,method:'DELETE'})).ok,'Temporary learner cleanup');}
 if(created[0]){
  const restoration=originals.map(prior=>`update public.library_works w set current_approval_id=${prior.current_approval_id?`'${prior.current_approval_id}'`:'null'} where w.id='${prior.id}' and exists(select 1 from public.library_approval_events a where a.id=w.current_approval_id and a.admin_id='${created[0]}');`).join('\n');
  const restoreEditions=editionOriginals.map(prior=>`update public.library_editions e set current_selection_id=${prior.current_selection_id?`'${prior.current_selection_id}'`:'null'} where e.version_key='${prior.version_key}' and exists(select 1 from public.library_edition_events a where a.id=e.current_selection_id and a.admin_id='${created[0]}');`).join('\n');
  const cleanup=`begin; select 1 from private.source_policy_clock where singleton for update; ${restoration} ${restoreEditions} update private.source_policy_clock set revision=revision+1 where singleton; commit;`;
  try{queryRows(cleanup);}catch{queryRows(cleanup);}
  assert.ok((await req('/auth/v1/admin/users/'+created[0],{admin:true,method:'DELETE'})).ok,'Temporary admin cleanup');
 }
 console.log(`${count} hosted library assertions completed. Temporary accounts removed; original work selections restored.`);
}
