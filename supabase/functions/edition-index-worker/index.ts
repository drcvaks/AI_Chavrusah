import {createClient} from 'npm:@supabase/supabase-js@2.117.2';
import {createEditionIndexWorker} from '../_shared/library/index-worker.ts';
import {sefariaFetch} from '../_shared/library/sefaria.ts';
const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createEditionIndexWorker(async(name,args)=>{const {data,error}=await client.rpc(name,args);if(error)throw error;return data;},path=>sefariaFetch(path,12000)));
