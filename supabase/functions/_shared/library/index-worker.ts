import { getVersions, identifyEditions, type Fetcher } from './sefaria.ts';
import type { GatewayServices } from '../sources/handler.ts';

export function createEditionIndexWorker(rpc:GatewayServices['rpc'],provider:Fetcher){
  return async(request:Request)=>{
    if(request.method!=='POST')return new Response('Use POST.',{status:405});
    const token=request.headers.get('x-job-token');
    if(!token||token.length!==72)return new Response('Worker access denied.',{status:401});
    let tasks:{work_id:string;title:string;lease:string}[];
    try{tasks=await rpc('library_edition_index_claim',{p_token:token}) as typeof tasks;}
    catch(error){const denied=!!error&&typeof error==='object'&&'code' in error&&error.code==='42501';return new Response(denied?'Worker access denied.':'Index queue unavailable.',{status:denied?401:503});}
    let next=0,completed=0,failed=0;
    const worker=async()=>{while(next<tasks.length){const task=tasks[next++];try{
      const editions=await identifyEditions(task.work_id,await getVersions(provider,task.title));
      const saved=await rpc('library_edition_index_finish',{p_work:task.work_id,p_lease:task.lease,p_editions:editions});
      if(saved)completed++;
    }catch{failed++;await rpc('library_edition_index_finish',{p_work:task.work_id,p_lease:task.lease,p_editions:null}).catch(()=>{});}}};
    await Promise.all([worker(),worker()]);
    return Response.json({completed,failed},{headers:{'Cache-Control':'no-store'}});
  };
}
