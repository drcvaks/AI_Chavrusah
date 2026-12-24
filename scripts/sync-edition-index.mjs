import {createClient} from '@supabase/supabase-js';
import {Buffer} from 'node:buffer';
import {normalizeExportMetadata} from '../supabase/functions/_shared/library/export-index.ts';
import {runSupabase,queryRows} from './supabase-cli.mjs';
const base=process.env.EXPO_PUBLIC_SUPABASE_URL;
if(new URL(base).hostname!=='mmkbwjprujnrvmryeapi.supabase.co')throw new Error('Only the authorized development project is supported.');
const secret=JSON.parse(runSupabase(['projects','api-keys','--project-ref','mmkbwjprujnrvmryeapi','--reveal','--output','json'])).find(k=>k.name==='service_role')?.api_key;
if(!secret)throw new Error('Authorized CLI project access is required.');
const client=createClient(base,secret,{auth:{persistSession:false,autoRefreshToken:false}});
async function rpc(name,args){const {data,error}=await client.rpc(name,args);if(error)throw new Error(error.message);return data;}
const actor=queryRows("select id from public.profiles where role='GLOBAL_ADMIN' order by created_at limit 1;")[0]?.id;
if(!actor)throw new Error('An existing global administrator is required.');
const response=await fetch('https://raw.githubusercontent.com/Sefaria/Sefaria-Export/master/books.json',{signal:AbortSignal.timeout(60000),redirect:'error'});
if(!response.ok)throw new Error('Official export index is unavailable; existing data is retained.');
const reader=response.body.getReader(),chunks=[];let size=0;
try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>64000000)throw new Error('Export metadata exceeds the configured limit.');chunks.push(value);}}finally{await reader.cancel();}
const index=normalizeExportMetadata(JSON.parse(Buffer.concat(chunks).toString('utf8')));
let imported=0;
for(let i=0;i<index.entries.length;i+=500){imported+=await rpc('library_edition_export_import',{p_actor:actor,p_exported_at:index.date,p_rows:index.entries.slice(i,i+500),p_final:false});}
await rpc('library_edition_export_import',{p_actor:actor,p_exported_at:index.date,p_rows:[],p_final:true});
console.log(`Imported ${imported} edition discovery records; no text bodies or approvals imported.`);
queryRows(`select private.queue_edition_index('${actor}',null,null,false);do $priorities$ declare v text;begin for v in select e.version_key from public.library_editions e join public.library_edition_events s on s.id=e.current_selection_id and s.allowed join public.library_works w on w.id=e.work_id join public.library_approval_events a on a.id=w.current_approval_id and a.approved where e.active loop perform private.queue_edition_index('${actor}',null,v,false);end loop;end;$priorities$;`);
const token=queryRows('select worker_token from private.edition_index_settings where singleton;')[0].worker_token;
const argument=process.argv.indexOf('--batches'),batches=argument<0?10:Number(process.argv[argument+1]);
if(!Number.isInteger(batches)||batches<0||batches>200)throw new Error('Use --batches between 0 and 200.');
for(let i=0;i<batches;i++){
 const warm=await fetch(base+'/functions/v1/edition-index-worker',{method:'POST',headers:{'Content-Type':'application/json','x-job-token':token},body:'{}',signal:AbortSignal.timeout(140000)});
 if(!warm.ok)throw new Error('Background index worker is unavailable. Queued work is retained for the scheduler.');
 const result=await warm.json();console.log(`Warm batch ${i+1}: ${result.completed} refreshed, ${result.failed} deferred.`);
}
const summary=queryRows("select private.edition_index_summary(null) as progress;")[0].progress;
console.log(JSON.stringify(summary));
