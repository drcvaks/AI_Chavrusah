import type { Fetcher } from './sefaria.ts';
import { record } from './catalog.ts';
export interface ReadingDivision { id:string; kind:'PARASHA'|'PEREK'; title:string; heTitle:string; reference:string; startRef:string; endRef:string; aliyot:{number:number;reference:string;startRef:string;endRef:string}[] }
export interface ReadingNavigation { portions:ReadingDivision[]; perakim:ReadingDivision[] }
const address=/^\d+[ab]?(?::\d+){0,3}$/;
export function rangeEndpoints(reference:string,title:string):{startRef:string;endRef:string}|null {
 const prefix=title+' ';if(!reference.startsWith(prefix)||reference.length>300)return null;
 const parts=reference.slice(prefix.length).split('-');if(parts.length>2||!address.test(parts[0])||(parts[1]&&!address.test(parts[1])))return null;
 const first=parts[0].split(':'),last=(parts[1]??parts[0]).split(':');
 const end=last.length<first.length?[...first.slice(0,first.length-last.length),...last]:last;
 const result={startRef:prefix+parts[0],endRef:prefix+end.join(':')};
 return compareReferences(result.startRef,result.endRef,title)<=0?result:null;
}
export function referenceAddress(reference:string,title:string):number[]|null {
 if(!reference.startsWith(title+' '))return null;const raw=reference.slice(title.length+1);if(!address.test(raw))return null;
 return raw.split(':').map((part,i)=>{const m=part.match(/^(\d+)([ab])?$/)!;return i===0&&m[2]?Number(m[1])*2+Number(m[2]==='b'):Number(m[1]);});
}
export function compareReferences(a:string,b:string,title:string):number {
 const aa=referenceAddress(a,title),bb=referenceAddress(b,title);if(!aa||!bb)return NaN;
 for(let i=0;i<Math.max(aa.length,bb.length);i++){const d=(aa[i]??0)-(bb[i]??0);if(d)return d;}return 0;
}
export function referenceInDivision(reference:string,division:Pick<ReadingDivision,'startRef'|'endRef'>,title:string):boolean {
 return compareReferences(reference,division.startRef,title)>=0&&compareReferences(reference,division.endRef,title)<=0;
}
export function parseReadingNavigation(index:Record<string,unknown>,title:string,terms:Record<string,unknown>={}):ReadingNavigation {
 if(index.title!==title)throw new Error('Navigation index identity mismatch.');
 const result:ReadingNavigation={portions:[],perakim:[]};const alt=index.alt_structs;if(!alt||typeof alt!=='object'||Array.isArray(alt))return result;
 let visited=0;
 for(const [key,value] of Object.entries(alt)){
  const kind=key==='Parasha'?'PARASHA':key==='Chapters'?'PEREK':null;if(!kind)continue;
  function walk(value:unknown,depth=0){
   if(depth>12||++visited>1000)throw new Error('Alternate structure too large.');
   if(!value||typeof value!=='object'||Array.isArray(value))return;const node=value as Record<string,unknown>;
   if(Array.isArray(node.nodes)){for(const child of node.nodes)walk(child,depth+1);return;}
   const ref=typeof node.wholeRef==='string'?node.wholeRef:'';const endpoints=rangeEndpoints(ref,title);if(!endpoints)return;
   const shared=typeof node.sharedTitle==='string'?node.sharedTitle:'';
   const term=shared&&terms[shared]&&typeof terms[shared]==='object'?terms[shared] as Record<string,unknown>:{};
   const titles=Array.isArray(node.titles)?node.titles:Array.isArray(term.titles)?term.titles:[];
   const label=(lang:string)=>{const matches=titles.filter((t:unknown)=>t&&typeof t==='object'&&(t as Record<string,unknown>).lang===lang) as Record<string,unknown>[];const v=matches.find(t=>t.primary===true)??matches[0];return typeof v?.text==='string'?v.text.slice(0,300):'';};
   const name=label('en')||shared;if(!name)return;
   const aliyot:ReadingDivision['aliyot']=[];
   if(kind==='PARASHA'&&Array.isArray(node.refs)&&node.refs.length<=20)for(const [i,r] of node.refs.entries()){
    if(typeof r!=='string')continue;const edge=rangeEndpoints(r,title);if(!edge||compareReferences(edge.startRef,endpoints.startRef,title)<0||compareReferences(edge.endRef,endpoints.endRef,title)>0)continue;
    aliyot.push({number:i+1,reference:r,...edge});
   }
   const group:ReadingDivision={id:kind+':'+ref,kind:kind!,title:name,heTitle:label('he'),reference:ref,...endpoints,aliyot};
   (kind==='PARASHA'?result.portions:result.perakim).push(group);
  }
  walk(value);
 }
 return result;
}
export async function fetchReadingNavigation(fetcher:Fetcher,title:string):Promise<ReadingNavigation> {
 const index=record(await fetcher('/api/v2/raw/index/'+encodeURIComponent(title)));if(index.title!==title)throw new Error('Navigation index identity mismatch.');
 const names=new Set<string>();
 function collect(value:unknown,depth=0){if(depth>12||names.size>64)throw new Error('Too many shared navigation titles.');if(!value||typeof value!=='object'||Array.isArray(value))return;const n=value as Record<string,unknown>;if(typeof n.sharedTitle==='string'&&n.sharedTitle.length<=160)names.add(n.sharedTitle);if(Array.isArray(n.nodes))for(const c of n.nodes)collect(c,depth+1);}
 const alt=index.alt_structs;if(alt&&typeof alt==='object'&&!Array.isArray(alt))for(const [key,value] of Object.entries(alt))if(key==='Parasha'||key==='Chapters')collect(value);
 const terms:Record<string,unknown>={};const queue=[...names];
 for(let i=0;i<queue.length;i+=4)await Promise.all(queue.slice(i,i+4).map(async name=>{try{terms[name]=await fetcher('/api/terms/'+encodeURIComponent(name));}catch{/* Keep official shared English title if a bilingual term is unavailable. */}}));
 return parseReadingNavigation(index,title,terms);
}
