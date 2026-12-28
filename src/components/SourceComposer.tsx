import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { editions, readingContents } from '../services/library';
import { readableSections, type ContentSection, type Edition } from '../domain/library';
import type { ReadingTab } from '../domain/reader';
import { Button, Card, colors, Field, Notice, Paragraph } from './ui';
import { Choice, SectionTitle } from './learning-ui';
import { messageOf } from '../services/auth/controller';
import { SourceBrowser } from './SourceBrowser';
import type { ReadingWork } from '../domain/source-browser';
export type { ReadingWork } from '../domain/source-browser';
export function SourceComposer({visible,works,sessionId,initial,startWork,onClose,onOpen}:{visible:boolean;works:ReadingWork[];sessionId:string;initial:ReadingTab|null;startWork?:ReadingWork|null;onClose:()=>void;onOpen:(value:Omit<ReadingTab,'id'|'hitIds'|'scrollY'>)=>void}){
 const {width}=useWindowDimensions();const wide=width>=900;
 const [work,setWork]=useState<ReadingWork|null>(()=>works.find(w=>w.id===initial?.workId)??startWork??null),[choices,setChoices]=useState<Edition[]>([]),[contents,setContents]=useState<ContentSection[]>([]),[reference,setReference]=useState(initial?.reference??''),[hebrew,setHebrew]=useState<Edition|null>(null),[english,setEnglish]=useState<Edition|null>(null),[showChapters,setShowChapters]=useState(true),[chapterQuery,setChapterQuery]=useState(''),[chapterLimit,setChapterLimit]=useState(36),[showEditions,setShowEditions]=useState(false),[busy,setBusy]=useState(!!initial||!!startWork),[error,setError]=useState<string|null>(null);
 const request=useRef(0);
 async function choose(w:ReadingWork,existing:ReadingTab|null=null){const epoch=++request.current;setWork(w);setChoices([]);setContents([]);setBusy(true);setError(null);setShowEditions(false);setShowChapters(true);setChapterQuery('');setChapterLimit(36);setReference(existing?.reference??'');await load(w,existing,epoch);}
 async function load(w:ReadingWork,existing:ReadingTab|null,epoch:number){
 try{const [allowed,sections]=await Promise.all([editions(w.id,sessionId),readingContents(w.id,sessionId)]);if(request.current!==epoch)return;setWork(w);setChoices(allowed);setContents(readableSections(sections));setReference(existing?.reference??readableSections(sections)[0]?.reference??'');
 const selected=(family:string,edition:Edition|null|undefined)=>allowed.find(e=>e.versionTitle===edition?.versionTitle&&e.language===edition?.language&&(family==='english'?e.languageFamilyName!=='hebrew':e.languageFamilyName===family))??allowed.find(e=>e.languageFamilyName===family&&e.preferred)??allowed.find(e=>e.languageFamilyName===family)??(family==='english'?allowed.find(e=>e.languageFamilyName!=='hebrew'):null)??null;
 setHebrew(existing&&existing.hebrew===null?null:selected('hebrew',existing?.hebrew));setEnglish(existing&&existing.english===null?null:selected('english',existing?.english));
 }catch(e){if(request.current===epoch)setError(messageOf(e));}finally{if(request.current===epoch)setBusy(false);}}
 useEffect(()=>{if(!visible)return;let active=true;if(initial||startWork){const w=works.find(w=>w.id===(initial?.workId??startWork?.id));if(w)void load(w,initial,++request.current);else void Promise.resolve().then(()=>{if(active){setError('This work is no longer in your approved library.');setBusy(false);}});}const currentRequest=request;return()=>{active=false;currentRequest.current++;};
 // A new opening starts a fresh, policy-checked edition selection.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[visible,initial?.id,startWork?.id,sessionId,works]);
 const related=work?works.filter(w=>w.base_titles?.includes(work.title)):[];
 const chapters=contents.filter(s=>s.reference.toLocaleLowerCase().includes(chapterQuery.toLocaleLowerCase()));
 return <Modal visible={visible} animationType="slide" onRequestClose={onClose}><SafeAreaView style={{flex:1,backgroundColor:colors.paper}}>
 <View style={{padding:wide?24:16,borderBottomWidth:1,borderColor:colors.line,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}><View style={{flex:1}}><SectionTitle>{initial?'Chapter & editions':'Open your next source'}</SectionTitle><Text style={{fontSize:12,color:colors.muted,marginTop:5}}>Your administrator’s approved library</Text></View><Button title="Close" accessibilityLabel="Close source chooser" secondary onPress={onClose}/></View>
 <View style={{flex:1,flexDirection:wide?'row':'column',maxWidth:1300,width:'100%',alignSelf:'center'}}>
 {(wide||!work)&&<View style={{width:wide?340:'100%',flex:wide?undefined:1,padding:18,borderRightWidth:wide?1:0,borderColor:colors.line}}><SourceBrowser works={works} selectedId={work?.id} onChoose={w=>{void choose(w);}}/></View>}
 {(wide||work)&&<ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{padding:wide?28:16,gap:16}}>
 {!wide&&work&&<Button title="Back to approved library" secondary onPress={()=>{request.current++;setWork(null);setBusy(false);setError(null);}}/>}
 {busy&&<Paragraph>Loading chapters and allowed editions…</Paragraph>}{error&&<Notice error>{error}</Notice>}
 {!work&&<View style={{paddingVertical:48,gap:16}}><SectionTitle>A source, its commentaries, your learning</SectionTitle><Paragraph>Browse Torah, Mishnah, Talmud and other approved works. Open a section, follow linked commentaries and collect passages into a source sheet.</Paragraph></View>}
 {work&&!busy&&<><Card><SectionTitle>{work.title}</SectionTitle>{!!work.he_title&&<Text style={{fontSize:24,color:colors.ink,textAlign:'right'}}>{work.he_title}</Text>}<Field label="Chapter, section or exact reference" value={reference} onChangeText={setReference} maxLength={300}/>
 <Button title="Open source" disabled={!reference.trim()||(!hebrew&&!english)||!!error} onPress={()=>onOpen({workId:work.id,title:work.title,reference:reference.trim(),hebrew,english})}/>
 <Button title={showChapters?'Hide chapter list':'Browse chapters / sections'} secondary onPress={()=>setShowChapters(x=>!x)}/>
 {showChapters&&<><Field label="Find a chapter or section" value={chapterQuery} onChangeText={value=>{setChapterQuery(value);setChapterLimit(36);}}/><Paragraph>{contents.length} sections</Paragraph><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{chapters.slice(0,chapterLimit).map(s=><Choice key={s.reference} label={s.reference} selected={reference===s.reference} onPress={()=>setReference(s.reference)}/>)}</View>{chapters.length>chapterLimit&&<Button title="Show more sections" secondary onPress={()=>setChapterLimit(n=>n+36)}/>}</>}
 <Paragraph>Hebrew: {hebrew?.versionTitle??'Not selected'}{'\n'}Translation: {english?.versionTitle??'Not selected'}</Paragraph><Button title={showEditions?'Hide edition choices':'Change editions'} secondary onPress={()=>setShowEditions(x=>!x)}/>
 {showEditions&&(['hebrew','english'] as const).map(family=><View key={family} style={{gap:8}}><SectionTitle>{family==='hebrew'?'Hebrew / Aramaic':'Translation'}</SectionTitle><Choice label={`No ${family} edition`} selected={family==='hebrew'?!hebrew:!english} onPress={()=>family==='hebrew'?setHebrew(null):setEnglish(null)}/>{choices.filter(e=>family==='hebrew'?e.languageFamilyName==='hebrew':e.languageFamilyName!=='hebrew').map(e=><Choice key={e.version_key??e.versionTitle} label={`${e.versionTitle} · ${e.languageFamilyName}${e.preferred?' · Default':''}`} selected={(family==='hebrew'?hebrew:english)?.versionTitle===e.versionTitle} onPress={()=>family==='hebrew'?setHebrew(e):setEnglish(e)}/>)}</View>)}
 </Card>{!!related.length&&<Card><SectionTitle>Commentaries on this work</SectionTitle><Paragraph>Each opens with its own approved editions. Follow commentaries on a commentary in the same way.</Paragraph>{related.map(w=><Button key={w.id} title={`Browse ${w.title}`} secondary onPress={()=>{void choose(w);}}/>)}</Card>}</>}
 </ScrollView>}
 </View></SafeAreaView></Modal>;
}
