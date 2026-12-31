import {useMemo,useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import type {ContentSection,ReadingNavigation} from '../domain/library';
import {sectionsInDivision} from '../domain/structured-navigation';
import {referenceInDivision} from '../../supabase/functions/_shared/library/navigation';
import {SectionOutline} from './SectionOutline';
import {colors,CompactButton,Notice} from './ui';
import {useContentDimensions} from './ContentViewport';

export function StructuredSectionPicker({title,contents,selected,onSelect,verseLabels,passages=[],defaultTab,navigation,loading=false,error,onRetry}:{title:string;contents:ContentSection[];selected:string;onSelect:(ref:string)=>void;verseLabels?:boolean;passages?:string[];defaultTab?:'CHAPTERS'|'VERSES';navigation?:ReadingNavigation;loading?:boolean;error?:string|null;onRetry?:()=>void}) {
 const {width}=useContentDimensions();
 const [chosen,setChosen]=useState<'STANDARD'|'PORTIONS'|'PERAKIM'|null>(null),[query,setQuery]=useState(''),[expanded,setExpanded]=useState<Record<string,boolean>>({});
 const mode=chosen??'STANDARD';
 const groups=useMemo(()=>mode==='PORTIONS'?navigation?.portions??[]:navigation?.perakim??[],[mode,navigation]);
 const filtered=useMemo(()=>groups.filter(group=>!query.trim()||`${group.title} ${group.heTitle} ${group.reference}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())),[groups,query]);
 const hasAlternates=!!navigation&&(navigation.portions.length>0||navigation.perakim.length>0);
 return <View testID="structured-section-picker" style={{gap:12}}>
  {hasAlternates&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
   <CompactButton title={verseLabels?'Chapters / verses':'All dapim / sections'} accessibilityLabel="Standard chapter and daf navigation" active={mode==='STANDARD'} onPress={()=>setChosen('STANDARD')}/>
   {!!navigation?.portions.length&&<CompactButton title="Torah portions & aliyot" active={mode==='PORTIONS'} onPress={()=>setChosen('PORTIONS')}/>}
   {!!navigation?.perakim.length&&<CompactButton title="Named perakim" active={mode==='PERAKIM'} onPress={()=>setChosen('PERAKIM')}/>}
  </View>}
  {loading&&<Text style={{color:colors.muted,fontSize:12}}>Loading portion / perek navigation…</Text>}
  {error&&<View style={{gap:6}}><Notice>Portion / perek navigation is unavailable. Chapters and dapim still work.</Notice>{onRetry&&<CompactButton title="Retry portion / perek navigation" onPress={onRetry}/>}</View>}
  {mode==='STANDARD'?<SectionOutline contents={contents} selected={selected} onSelect={onSelect} verseLabels={verseLabels} passages={passages} defaultTab={defaultTab}/>:<>
   <TextInput accessibilityLabel="Find a portion or perek" value={query} onChangeText={setQuery} placeholder="English or Hebrew name…" style={{borderWidth:1,borderColor:colors.lineStrong,borderRadius:9,padding:10,fontSize:14,color:colors.ink,backgroundColor:colors.white}}/>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{filtered.map(group=>{
    const current=referenceInDivision(selected,group,title),open=expanded[group.id]??current;
    const parts=group.kind==='PEREK'?sectionsInDivision(contents,group,title):[];
    return <View key={group.id} testID={`division-${group.id}`} style={{width:group.kind==='PARASHA'&&width>=1000?'48%':'100%',borderWidth:1,borderColor:current?colors.ink:colors.line,borderRadius:12,padding:14,gap:10,backgroundColor:colors.white}}>
     <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
      {group.kind==='PEREK'?<Pressable accessibilityRole="button" accessibilityLabel={`Toggle ${group.title}`} aria-expanded={open} accessibilityState={{expanded:open}} onPress={()=>setExpanded(values=>({...values,[group.id]:!open}))} style={{flex:1,minHeight:44,justifyContent:'center'}}><Text style={{color:colors.ink,fontWeight:'700',fontSize:16}}>{open?'▾':'▸'} {group.title}</Text></Pressable>:<CompactButton title={group.title} accessibilityLabel={`Open portion ${group.title}`} variant="tint" onPress={()=>onSelect(group.startRef)}/>}
      {!!group.heTitle&&<Text style={{flexShrink:1,color:colors.muted,writingDirection:'rtl',textAlign:'right'}}>{group.heTitle}</Text>}
     </View>
     <Text style={{color:colors.muted,fontSize:11}}>{group.reference}</Text>
     {group.kind==='PARASHA'?<View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{group.aliyot.map(aliyah=><Pressable key={aliyah.number} accessibilityRole="button" accessibilityLabel={`${group.title}, Aliyah ${aliyah.number}: ${aliyah.reference}`} onPress={()=>onSelect(aliyah.startRef)} style={{minWidth:36,minHeight:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:colors.lineStrong,borderRadius:7,backgroundColor:colors.paper}}><Text style={{color:colors.ink,fontWeight:'600'}}>{aliyah.number}</Text></Pressable>)}</View>:open&&<View style={{gap:10}}>
      <CompactButton title="Start perek" accessibilityLabel={`Start ${group.title}`} variant="tint" onPress={()=>onSelect(group.startRef)}/>
      <SectionOutline contents={parts} selected={selected} onSelect={ref=>onSelect(ref===parts[0]?.reference?group.startRef:ref)}/>
     </View>}
    </View>;
   })}</View>
   {!filtered.length&&<Text style={{color:colors.muted}}>No portions or perakim match this search.</Text>}
  </>}
 </View>;
}
