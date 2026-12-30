import type { Edition, EditionChoice, ShortlistSnapshot } from './library';
import type { SourceHit } from './sources';
import { plainText } from '../../supabase/functions/_shared/library/catalog';
import {formatPassage,formattedPlainText,type PassageFormatting} from '../../supabase/functions/_shared/library/formatting';
import { MAX_READING_PAGES, MAX_READING_TABS } from './reading-navigation';
export function shortlistMatches(snapshot:ShortlistSnapshot,editions:EditionChoice[]){return snapshot.data.editions.map(candidate=>{const matches=editions.filter(e=>e.versionTitle===candidate.title&&e.languageFamilyName===candidate.family);return {...candidate,status:matches.length===1?'MATCHED' as const:matches.length?'AMBIGUOUS' as const:'UNAVAILABLE' as const,key:matches.length===1?matches[0].version_key:null};});}
export interface ReadingPagePointer {reference:string;hitIds:string[]}
export interface ReadingTab {id:string;workId:string;title:string;reference:string;hebrew:Edition|null;english:Edition|null;hitIds:string[];scrollY:number;pages?:ReadingPagePointer[];positionRef?:string}
export interface ReadingWorkspace {tabs:ReadingTab[];activeId:string|null}
function editionMetadata(e:Edition|null):Edition|null{return e?{versionTitle:e.versionTitle,language:e.language,languageFamilyName:e.languageFamilyName,license:e.license,versionSource:e.versionSource,...(e.version_key?{version_key:e.version_key}:{}),...(e.preferred?{preferred:true}:{})}:null;}
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(s);
function storedEdition(v:unknown):v is Edition {if(!v||typeof v!=='object')return false;const e=v as Edition;return typeof e.versionTitle==='string'&&e.versionTitle.length<=1000&&typeof e.language==='string'&&typeof e.languageFamilyName==='string'&&typeof e.license==='string'&&typeof e.versionSource==='string';}
export function parseWorkspace(raw:string|null):ReadingWorkspace {
 try {const data=JSON.parse(raw??'null');if(!data||!Array.isArray(data.tabs))return {tabs:[],activeId:null};
 const seen=new Set<string>();
 const tabs:ReadingTab[]=data.tabs.slice(0,MAX_READING_TABS).flatMap((t:ReadingTab)=>{
 if(!uuid(t?.id)||seen.has(t.id)||!uuid(t.workId)||typeof t.title!=='string'||typeof t.reference!=='string'||t.reference.length>300||!(t.hebrew===null||storedEdition(t.hebrew))||!(t.english===null||storedEdition(t.english))||!Array.isArray(t.hitIds)||t.hitIds.length>2||!t.hitIds.every(uuid))return [];
 seen.add(t.id);
 const pages=Array.isArray(t.pages)&&t.pages.length>0&&t.pages.length<=MAX_READING_PAGES&&t.pages.every(p=>p&&typeof p.reference==='string'&&p.reference.length<=300&&Array.isArray(p.hitIds)&&p.hitIds.length>0&&p.hitIds.length<=2&&p.hitIds.every(uuid))&&new Set(t.pages.map(p=>p.reference)).size===t.pages.length?t.pages.map(p=>({reference:p.reference,hitIds:[...p.hitIds]})):undefined;
 return [{id:t.id,workId:t.workId,title:t.title.slice(0,300),reference:t.reference,hebrew:editionMetadata(t.hebrew),english:editionMetadata(t.english),hitIds:t.hitIds,scrollY:Math.max(0,Math.min(1000000,Number(t.scrollY)||0)),...(pages?{pages}:{}),...(typeof t.positionRef==='string'&&t.positionRef.length<=300?{positionRef:t.positionRef}:{})}];});
 return {tabs,activeId:tabs.some(t=>t.id===data.activeId)?data.activeId:tabs[0]?.id??null};
 }catch{return {tabs:[],activeId:null};}
}
export interface ReadingSegment {reference:string;text:string;format?:PassageFormatting}
function readingSegment(reference:string,raw:string):ReadingSegment {
 if(/<\/?[A-Za-z]/.test(raw))try{const format=formatPassage(raw);return {reference,text:formattedPlainText(format),format};}catch{/* Older/unusual markup remains readable as plain text. */}
 return {reference,text:plainText(raw)};
}
function wholeHitSegment(hit:SourceHit):ReadingSegment {
 let size=0,nodes=0;
 function markup(value:unknown,depth=0):string|null {
  if(++nodes>20000||depth>16)return null;
  if(typeof value==='string'){size+=value.length;return size<=400000?value:null;}
  if(!Array.isArray(value)||!value.length||depth>16)return null;
  const parts=value.map(child=>markup(child,depth+1));size+=Math.max(0,parts.length-1)*8;return size>400000||parts.some(p=>p===null)?null:parts.join('<br><br>');
 }
 const raw=markup(hit.provenance_metadata.raw_text);
 return raw!==null?readingSegment(hit.canonical_ref,raw):{reference:hit.canonical_ref,text:hit.retrieved_text};
}
export function hitSegments(hit:SourceHit):ReadingSegment[]{
 const refs=hit.provenance_metadata.segment_refs,raw=hit.provenance_metadata.raw_text;
 if(Array.isArray(refs)&&Array.isArray(raw)&&refs.length===raw.length&&refs.length>0&&refs.every(r=>typeof r==='string')&&raw.every(t=>typeof t==='string'))return refs.map((reference,i)=>readingSegment(reference,raw[i]));
 return [wholeHitSegment(hit)];
}
export function hitSegment(hit:SourceHit,reference:string){return hitSegments(hit).find(segment=>segment.reference===reference)??(reference===hit.canonical_ref?wholeHitSegment(hit):undefined);}
// Serialize only navigation and edition metadata, never retrieved passages.
export function serializeWorkspace(value:ReadingWorkspace){return JSON.stringify({activeId:value.activeId,tabs:value.tabs.slice(0,MAX_READING_TABS).map(t=>({id:t.id,workId:t.workId,title:t.title,reference:t.reference,hebrew:editionMetadata(t.hebrew),english:editionMetadata(t.english),hitIds:t.hitIds,scrollY:t.scrollY,...(t.pages?{pages:t.pages.slice(0,MAX_READING_PAGES).map(p=>({reference:p.reference,hitIds:p.hitIds}))}:{}),...(t.positionRef?{positionRef:t.positionRef}:{})}))});}
