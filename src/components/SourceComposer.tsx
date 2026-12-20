import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { editions, readingContents } from '../services/library';
import { readableSections, type ContentSection, type Edition } from '../domain/library';
import type { ReadingTab } from '../domain/reader';
import { Button, Card, colors, Field, Notice, Paragraph } from './ui';
import { Choice, SectionTitle } from './learning-ui';
import { messageOf } from '../services/auth/controller';
export interface ReadingWork{id:string;title:string;he_title:string}
export function SourceComposer({visible,works,sessionId,initial,onClose,onOpen}:{visible:boolean;works:ReadingWork[];sessionId:string;initial:ReadingTab|null;onClose:()=>void;onOpen:(value:Omit<ReadingTab,'id'|'hitIds'|'scrollY'>)=>void}){
 const [query,setQuery]=useState(''),[work,setWork]=useState<ReadingWork|null>(()=>works.find(w=>w.id===initial?.workId)??null),[choices,setChoices]=useState<Edition[]>([]),[contents,setContents]=useState<ContentSection[]>([]),[reference,setReference]=useState(initial?.reference??''),[hebrew,setHebrew]=useState<Edition|null>(null),[english,setEnglish]=useState<Edition|null>(null),[showChapters,setShowChapters]=useState(false),[chapterQuery,setChapterQuery]=useState(''),[showEditions,setShowEditions]=useState(false),[busy,setBusy]=useState(!!initial),[error,setError]=useState<string|null>(null);
 const request=useRef(0);
 async function choose(w:ReadingWork,existing:ReadingTab|null=null){const epoch=++request.current;setWork(w);setChoices([]);setContents([]);setBusy(true);setError(null);setShowEditions(false);setShowChapters(false);setReference(existing?.reference??'');await load(w,existing,epoch);}
 async function load(w:ReadingWork,existing:ReadingTab|null,epoch:number){
 try{const [allowed,sections]=await Promise.all([editions(w.id,sessionId),readingContents(w.id,sessionId)]);if(request.current!==epoch)return;setWork(w);setChoices(allowed);setContents(readableSections(sections));setReference(existing?.reference??readableSections(sections)[0]?.reference??'');
 const selected=(family:string,edition:Edition|null|undefined)=>allowed.find(e=>e.versionTitle===edition?.versionTitle&&e.language===edition?.language&&(family==='english'?e.languageFamilyName!=='hebrew':e.languageFamilyName===family))??allowed.find(e=>e.languageFamilyName===family&&e.preferred)??allowed.find(e=>e.languageFamilyName===family)??(family==='english'?allowed.find(e=>e.languageFamilyName!=='hebrew'):null)??null;
 setHebrew(existing&&existing.hebrew===null?null:selected('hebrew',existing?.hebrew));setEnglish(existing&&existing.english===null?null:selected('english',existing?.english));
 }catch(e){if(request.current===epoch)setError(messageOf(e));}finally{if(request.current===epoch)setBusy(false);}}
 useEffect(()=>{if(!visible)return;let active=true;if(initial){const w=works.find(w=>w.id===initial.workId);if(w)void load(w,initial,++request.current);else void Promise.resolve().then(()=>{if(active){setError('This work is no longer in your approved library.');setBusy(false);}});}const currentRequest=request;return()=>{active=false;currentRequest.current++;};
 // A new opening starts a fresh, policy-checked edition selection.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[visible,initial?.id,sessionId,works]);
 return <Modal visible={visible} animationType="slide" onRequestClose={onClose}><SafeAreaView style={{flex:1,backgroundColor:colors.paper}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14,maxWidth:800,width:'100%',alignSelf:'center'}}>
 <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><SectionTitle>{initial?'Chapter & editions':'Add a source'}</SectionTitle><Button title="Close source chooser" secondary onPress={onClose}/></View>
 <Field label="Find an approved work" value={query} onChangeText={setQuery}/>
 {!works.length&&<Notice>Your administrator needs to allow works and editions before they appear here.</Notice>}
 {(!work||!!query.trim())&&works.filter(w=>(w.title+' '+w.he_title).toLocaleLowerCase().includes(query.toLocaleLowerCase())).slice(0,20).map(w=><Button key={w.id} title={`${w.title} · ${w.he_title}`} secondary onPress={()=>{setQuery('');void choose(w);}}/>)}
 {busy&&<Paragraph>Loading chapters and allowed editions…</Paragraph>}{error&&<Notice error>{error}</Notice>}
 {work&&!busy&&<Card><SectionTitle>{work.title}</SectionTitle><Field label="Chapter, section or exact reference" value={reference} onChangeText={setReference} maxLength={300}/>
 <Button title={showChapters?'Hide chapter list':'Browse chapters / sections'} secondary onPress={()=>setShowChapters(x=>!x)}/>
 {showChapters&&<><Field label="Find a chapter or section" value={chapterQuery} onChangeText={setChapterQuery}/><Paragraph>{contents.length} sections · narrow your search to jump further</Paragraph>{contents.filter(s=>s.reference.toLocaleLowerCase().includes(chapterQuery.toLocaleLowerCase())).slice(0,30).map(s=><Button key={s.reference} title={s.reference} secondary onPress={()=>{setReference(s.reference);setShowChapters(false);}}/>)}</>}
 <Paragraph>Hebrew: {hebrew?.versionTitle??'Not selected'}{'\n'}Translation: {english?.versionTitle??'Not selected'}</Paragraph><Button title={showEditions?'Hide edition choices':'Change editions'} secondary onPress={()=>setShowEditions(x=>!x)}/>
 {showEditions&&(['hebrew','english'] as const).map(family=><View key={family} style={{gap:8}}><SectionTitle>{family==='hebrew'?'Hebrew / Aramaic':'Translation'}</SectionTitle><Choice label={`No ${family} edition`} selected={family==='hebrew'?!hebrew:!english} onPress={()=>family==='hebrew'?setHebrew(null):setEnglish(null)}/>{choices.filter(e=>family==='hebrew'?e.languageFamilyName==='hebrew':e.languageFamilyName!=='hebrew').map(e=><Choice key={e.version_key??e.versionTitle} label={`${e.versionTitle} · ${e.languageFamilyName}${e.preferred?' · Default':''}`} selected={(family==='hebrew'?hebrew:english)?.versionTitle===e.versionTitle} onPress={()=>family==='hebrew'?setHebrew(e):setEnglish(e)}/>)}</View>)}
 <Button title="Open source" disabled={!reference.trim()||(!hebrew&&!english)||!!error} onPress={()=>onOpen({workId:work.id,title:work.title,reference:reference.trim(),hebrew,english})}/></Card>}
 </ScrollView></SafeAreaView></Modal>;
}
