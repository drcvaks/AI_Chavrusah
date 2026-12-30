import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ContentSection } from '../domain/library';
import { filterSections, referenceWithin } from '../domain/reading-navigation';
import { Button, colors, Field, Paragraph } from './ui';

const PAGE_SIZE = 24;
// One catalog level at a time; references always come from authorized metadata.
export function SectionOutline({ contents, selected, onSelect, verseLabels = false, passages = [] }: {
 contents: ContentSection[]; selected: string; onSelect: (reference: string) => void; verseLabels?: boolean; passages?: string[];
}) {
 const [query,setQuery]=useState(''),[trail,setTrail]=useState<string[]>([]),[page,setPage]=useState(0),[showPassages,setShowPassages]=useState(false);
 const level=useMemo(()=>{let nodes=contents;for(const ref of trail){const node=nodes.find(n=>n.reference===ref);if(!node)break;nodes=node.children;}return nodes;},[contents,trail]);
 const nodes=showPassages?passages.filter(reference=>reference.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(reference=>({reference,label:reference,children:[] as ContentSection[]})):filterSections(level,query);
 const pages=Math.max(1,Math.ceil(nodes.length/PAGE_SIZE)),current=Math.min(page,pages-1);
 function reset(){setPage(0);setQuery('');}
 return <View testID="section-outline" style={{gap:12,padding:14,borderWidth:1,borderColor:colors.line,borderRadius:12,backgroundColor:colors.white}}>
  <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><Button title={verseLabels?'Chapters':'Sections'} secondary onPress={()=>{setTrail([]);setShowPassages(false);reset();}}/>{!!passages.length&&<Button title={verseLabels?'Verses in this section':'Passages in this section'} secondary onPress={()=>{setShowPassages(true);reset();}}/>}</View>
  {!!trail.length&&!showPassages&&<Button title={`Back · ${trail[trail.length-1]}`} secondary onPress={()=>{setTrail(t=>t.slice(0,-1));reset();}}/>}
  <Field label="Find a chapter or section" value={query} placeholder="Chapter, daf or reference" onChangeText={v=>{setQuery(v);setPage(0);}}/>
  <Text style={{color:colors.muted,fontSize:12}}>{showPassages?'Current section':trail.at(-1)??(verseLabels?'Choose a chapter':'Choose a section')} · {nodes.length} choices</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{nodes.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(node=>{
   const short=node.reference.match(/ (\d+[ab]?(?::\d+)*)$/)?.[1]??node.label.replace(/^(Chapter \/ section|Chapter|Section) /,'');
   const checked=referenceWithin(selected,node.reference);
   return <Pressable key={node.reference} accessibilityRole="button" accessibilityLabel={node.children.length?`Expand ${node.reference}`:node.reference} accessibilityState={{selected:checked}} onPress={()=>{if(node.children.length){setTrail(t=>[...t,node.reference]);reset();}else onSelect(node.reference);}} style={{minWidth:52,minHeight:46,padding:12,borderWidth:1,borderColor:checked?colors.ink:colors.line,borderRadius:8,backgroundColor:checked?'#E8EEE7':colors.paper,alignItems:'center',justifyContent:'center'}}><Text style={{color:colors.ink,fontWeight:checked?'700':'400'}}>{short}{node.children.length?' ›':''}</Text></Pressable>;
  })}</View>
  {pages>1&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><Button title="‹" accessibilityLabel="Previous choices" secondary disabled={!current} onPress={()=>setPage(current-1)}/><Text style={{color:colors.muted}}>{current+1} / {pages}</Text><Button title="›" accessibilityLabel="Next choices" secondary disabled={current===pages-1} onPress={()=>setPage(current+1)}/></View>}
  {!nodes.length&&<Paragraph>No sections match this search.</Paragraph>}
 </View>;
}
