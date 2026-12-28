import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { linkedSources, retrieveLibrary } from '../services/library';
import type { LinkedSourceGroup } from '../domain/library';
import type { SourceHit } from '../domain/sources';
import {hitSegments,type ReadingTab} from '../domain/reader';
import { Button, colors, Notice, Paragraph } from './ui';
import { messageOf } from '../services/auth/controller';
import {FormattedPassage} from './FormattedPassage';
function CommentaryPassage({hit,fontSize}:{hit:SourceHit;fontSize:number}){
 const segments=useMemo(()=>hitSegments(hit),[hit]);
 return <View style={{gap:14}}>{segments.map(segment=><View key={segment.reference} style={{gap:8}}>{segments.length>1&&<Text style={{color:colors.muted,fontSize:12}}>{segment.reference}</Text>}{segment.text.trim()?<FormattedPassage text={segment.text} format={segment.format} rtl={hit.language==='he'} fontSize={fontSize}/>:<Paragraph>No text supplied at this position.</Paragraph>}</View>)}</View>;
}
function Group({group,sessionId,onTab,onEvidence,fontSize}:{group:LinkedSourceGroup;sessionId:string;onTab:(value:Omit<ReadingTab,'id'|'hitIds'|'scrollY'>)=>void;onEvidence:(hits:SourceHit[])=>void;fontSize:number}){
 const [open,setOpen]=useState(false),[hits,setHits]=useState<SourceHit[]>([]),[count,setCount]=useState(2),[error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const he=group.editions.find(e=>e.languageFamilyName==='hebrew'&&e.preferred)??group.editions.find(e=>e.languageFamilyName==='hebrew')??null;
 const en=group.editions.find(e=>e.languageFamilyName==='english'&&e.preferred)??group.editions.find(e=>e.languageFamilyName==='english')??group.editions.find(e=>e.languageFamilyName!=='hebrew')??null;
 useEffect(()=>{let active=true;if(!open)return;
 void Promise.all(group.references.slice(0,count).flatMap(ref=>[he,en].filter(e=>!!e).map(e=>retrieveLibrary(group.id,sessionId,ref.reference,e!)))).then(results=>{if(active)setHits(results);}).catch(e=>{if(active)setError(messageOf(e));}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};
 // Exact choices and group identities are fixed for the life of this row.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open,count,sessionId,group.id]);
 return <View style={{backgroundColor:'#F0F3EF',borderRadius:10,padding:12,gap:10}}>
 <Pressable accessibilityRole="button" accessibilityLabel={`${open?'Collapse':'Expand'} ${group.title}`} accessibilityState={{expanded:open}} onPress={()=>{setHits([]);setError(null);setBusy(!open);setOpen(x=>!x);}} style={{minHeight:36,justifyContent:'center'}}><Text style={{color:colors.ink,fontWeight:'600'}}>{open?'▾':'▸'} {group.title} · {group.references.length}</Text></Pressable>
 {open&&<>{busy&&<Paragraph>Opening approved commentary…</Paragraph>}{error&&<Notice error>{error}</Notice>}{hits.map(hit=><View key={hit.id} style={{gap:10}}><Text style={{color:colors.muted,fontSize:12}}>{hit.canonical_ref} · {hit.version_title}</Text><CommentaryPassage hit={hit} fontSize={fontSize}/><Button title={`Evidence for ${hit.canonical_ref}`} secondary onPress={()=>onEvidence([hit])}/></View>)}
 {!busy&&count<group.references.length&&<Button title={`More ${group.title} comments`} secondary onPress={()=>{setBusy(true);setHits([]);setCount(n=>n+2);}}/>}
 <Button title={`Open ${group.title} in a tab`} secondary onPress={()=>onTab({workId:group.id,title:group.title,reference:group.references[0].reference,hebrew:he,english:en})}/></>}
 </View>;
}
export function InlineCommentaries({workId,reference,sessionId,onTab,onEvidence,fontSize=21}:{workId:string;reference:string;sessionId:string;onTab:(value:Omit<ReadingTab,'id'|'hitIds'|'scrollY'>)=>void;onEvidence:(hits:SourceHit[])=>void;fontSize?:number}){
 const [open,setOpen]=useState(false),[groups,setGroups]=useState<LinkedSourceGroup[]>([]),[error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;if(!open)return;void linkedSources(workId,sessionId,reference).then(result=>{if(active)setGroups(result);}).catch(e=>{if(active)setError(messageOf(e));}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[open,workId,reference,sessionId]);
 return <View style={{gap:8}}><Pressable accessibilityRole="button" accessibilityLabel={`Commentaries for ${reference}`} accessibilityState={{expanded:open}} onPress={()=>{setGroups([]);setError(null);setBusy(!open);setOpen(x=>!x);}} style={{minHeight:36,justifyContent:'center'}}><Text style={{fontSize:13,fontWeight:'600',color:colors.accent}}>{open?'▾':'▸'} Commentaries</Text></Pressable>
 {open&&<>{busy&&<Paragraph>Finding approved commentaries…</Paragraph>}{error&&<Notice error>{error}</Notice>}{!busy&&!error&&!groups.length&&<Paragraph>No linked commentaries are currently available in your approved library.</Paragraph>}{groups.map(group=><Group key={group.id} group={group} sessionId={sessionId} onTab={onTab} onEvidence={onEvidence} fontSize={fontSize}/>)}</>}
 </View>;
}
