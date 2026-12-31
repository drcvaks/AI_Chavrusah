import {useMemo,useState} from 'react';
import {Modal,Platform,Pressable,ScrollView,Text,View,type TextStyle} from 'react-native';
import type {PassageFormatting,PassageRun} from '../../supabase/functions/_shared/library/formatting';
import {displayHebrew,type ReadingAppearance} from '../domain/reading-appearance';
import {Button,colors} from './ui';

export function FormattedPassage({text,format,rtl=false,fontSize,expandNotes=false,hebrewDisplay}:{text:string;format?:PassageFormatting;rtl?:boolean;fontSize:number;expandNotes?:boolean;hebrewDisplay?:Pick<ReadingAppearance,'vowels'|'cantillation'>}){
 const content=useMemo(()=>format??{paragraphs:text.split(/\n\s*\n/).filter(Boolean).map(value=>[{text:value}]),notes:[]},[format,text]);
 const [openNote,setOpenNote]=useState<string|null>(null),[allNotes,setAllNotes]=useState(expandNotes);
 const noteMap=new Map(content.notes.map(note=>[note.id,note]));
 const visible=(value:string)=>rtl&&hebrewDisplay?displayHebrew(value,hebrewDisplay):value;
 const size=fontSize+(rtl?2:0);
 const readingStyle:TextStyle={color:colors.ink,fontFamily:Platform.OS==='web'?(rtl?'"Times New Roman", serif':'Georgia, "Times New Roman", serif'):'serif',fontSize:size,lineHeight:size*(rtl?1.9:1.7),writingDirection:rtl?'rtl':'ltr',textAlign:rtl?'right':'left'};
 function runs(values:PassageRun[],notes=false):React.ReactNode[]{return values.map((run,index)=>{
  const note=run.noteId?noteMap.get(run.noteId):null;
  return <Text key={index} accessibilityRole={note&&!notes?'button':undefined} accessibilityLabel={note&&!notes?`Footnote ${note.label}`:undefined} onPress={note&&!notes?()=>{setAllNotes(false);setOpenNote(current=>current===note.id?null:note.id);}:undefined}
   style={{fontStyle:run.italic?'italic':'normal',fontWeight:run.bold?'700':'400',textDecorationLine:run.underline?'underline':'none',...(run.noteId?{color:'#285E85',fontSize:Math.max(13,size*0.7),fontWeight:'600'}:run.superscript?{fontSize:size*0.72}:{})}}>{run.noteId?`\u2009${run.text}\u2009`:visible(run.text)}</Text>;
 });}
 const shown=allNotes?content.notes:[],activeNote=content.notes.find(note=>note.id===openNote);
 return <View style={{width:'100%',maxWidth:760,alignSelf:'center',gap:14}}>
  {content.paragraphs.map((paragraph,index)=><Text key={index} selectable style={readingStyle}>{runs(paragraph)}</Text>)}
  {!!content.notes.length&&<Pressable accessibilityRole="button" accessibilityLabel={allNotes?'Hide footnotes':`Show footnotes (${content.notes.length})`} onPress={()=>{setAllNotes(value=>!value);setOpenNote(null);}} style={{alignSelf:rtl?'flex-end':'flex-start',paddingVertical:6}}><Text style={{color:'#285E85',fontSize:13,fontWeight:'600'}}>{allNotes?'Hide footnotes':`Footnotes (${content.notes.length})`}</Text></Pressable>}
  {!!shown.length&&<View style={{backgroundColor:colors.paper,borderRadius:8,borderWidth:1,borderColor:colors.line,padding:14,gap:14}}>
   {shown.map(note=><View key={note.id} style={{gap:8}}><Text style={{color:'#285E85',fontSize:13,fontWeight:'700',textAlign:rtl?'right':'left'}}>[{note.label}]</Text>{note.paragraphs.map((paragraph,index)=><Text key={index} selectable style={[readingStyle,{fontSize:Math.max(16,size-3),lineHeight:Math.max(16,size-3)*1.65}]}>{runs(paragraph,true)}</Text>)}</View>)}
   <Pressable accessibilityRole="button" accessibilityLabel="Close footnotes" onPress={()=>{setAllNotes(false);setOpenNote(null);}} style={{alignSelf:rtl?'flex-end':'flex-start',paddingVertical:4}}><Text style={{color:'#285E85',fontSize:13}}>Close footnotes</Text></Pressable>
  </View>}
  {activeNote&&<Modal transparent animationType="none" onRequestClose={()=>setOpenNote(null)}><View style={{flex:1,backgroundColor:'#152F3680',justifyContent:'center',alignItems:'center',padding:24}}><View style={{width:'100%',maxWidth:640,maxHeight:'80%',backgroundColor:colors.white,borderRadius:14,padding:20,gap:16}}>
   <Text accessibilityRole="header" style={{color:colors.ink,fontSize:20,fontWeight:'600'}}>Footnote [{activeNote.label}]</Text>
   <ScrollView contentContainerStyle={{gap:14}}>{activeNote.paragraphs.map((paragraph,index)=><Text key={index} selectable style={[readingStyle,{fontSize:Math.max(17,size-2),lineHeight:Math.max(17,size-2)*1.7}]}>{runs(paragraph,true)}</Text>)}</ScrollView>
   <Button title="Close footnote" secondary onPress={()=>setOpenNote(null)}/>
  </View></View></Modal>}
 </View>;
}
