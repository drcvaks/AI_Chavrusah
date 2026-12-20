import { record } from './catalog.ts';
export interface ShortlistEdition { title: string; family: 'hebrew' | 'english'; license: string }
export interface ShortlistData { status: 'AVAILABLE' | 'NOT_LISTED'; source_url: string; digest: string; editions: ShortlistEdition[] }
export interface ShortlistSnapshot { id: string; observed_at: string; data: ShortlistData }
export function parseShortlist(value: unknown, title: string): ShortlistEdition[] {
 const envelope=record(value); const data=record(envelope.data);
 if(envelope.kind!=='book'||envelope.apiVersion!=='0.1-beta'||data.book!==title) throw new Error('TorahLM metadata could not be matched to this exact work.');
 const editions:ShortlistEdition[]=[];
 if(typeof data.version_he==='string'&&data.version_he.trim()) editions.push({title:data.version_he,family:'hebrew',license:typeof data.license_he==='string'?data.license_he:'Unspecified'});
 if(!Array.isArray(data.versions_en)||data.versions_en.length>99) throw new Error('Unexpected TorahLM edition metadata.');
 for(const raw of data.versions_en){const e=record(raw);if(typeof e.name!=='string'||!e.name.trim()||e.name.length>1000)throw new Error('Unexpected TorahLM edition title.');editions.push({title:e.name,family:'english',license:typeof e.license==='string'?e.license:'Unspecified'});}
 return editions;
}
export async function fetchShortlist(title: string):Promise<ShortlistData>{
 const source_url='https://torahlm.org/json/book/'+encodeURIComponent(title);
 const r=await fetch(source_url+'?src=aichavrusah',{redirect:'error',signal:AbortSignal.timeout(20000)});
 if(r.status===404)return {status:'NOT_LISTED',source_url,digest:'',editions:[]};
 if(!r.ok)throw new Error('TorahLM is unavailable. Your saved choices have not changed.');
 const reader=r.body?.getReader();if(!reader)throw new Error('TorahLM metadata unavailable.');let bytes=0;const parts:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>512000)throw new Error('TorahLM metadata response is too large.');parts.push(value);}}finally{await reader.cancel();}
 const raw=new Uint8Array(bytes);let offset=0;for(const p of parts){raw.set(p,offset);offset+=p.length;}
 const editions=parseShortlist(JSON.parse(new TextDecoder().decode(raw)),title);
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(editions))))].map(b=>b.toString(16).padStart(2,'0')).join('');
 return {status:'AVAILABLE',source_url,digest,editions};
}
