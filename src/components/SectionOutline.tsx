import { useContentDimensions } from './ContentViewport';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { ContentSection } from '../domain/library';
import { filterSections, sectionContainsReference } from '../domain/reading-navigation';
import { colors, CompactButton, Paragraph } from './ui';

// One catalog level at a time; references always come from authorized metadata.
export function SectionOutline({
 contents,
 selected,
 onSelect,
 verseLabels = false,
 passages = [],
 defaultTab = 'CHAPTERS',
}: {
 contents: ContentSection[];
 selected: string;
 onSelect: (reference: string) => void;
 verseLabels?: boolean;
 passages?: string[];
 defaultTab?: 'CHAPTERS' | 'VERSES';
}) {
 const { width, height } = useContentDimensions();
 const [query, setQuery] = useState('');
 const [trail, setTrail] = useState<string[]>([]);
 const [showPassages, setShowPassages] = useState(defaultTab === 'VERSES' && passages.length > 0);

 const level = useMemo(() => {
  let nodes = contents;
  for (const ref of trail) {
   const node = nodes.find(n => n.reference === ref);
   if (!node) break;
   nodes = node.children;
  }
  return nodes;
 }, [contents, trail]);

 const nodes = useMemo(() => {
  if (showPassages) {
   const needle = query.trim().toLocaleLowerCase();
   return passages
    .filter(reference => !needle || reference.toLocaleLowerCase().includes(needle))
    .map(reference => ({ reference, label: reference, children: [] as ContentSection[] }));
  }
  return filterSections(level, query);
 }, [showPassages, passages, query, level]);

 // Long levels stay in one scrollable grid; no catalog choice is hidden
 // behind pagination, including nested commentary and complex-work sections.
 const total = showPassages ? passages.length : level.length;
 const long = total > 80;
 const currentReference = showPassages
  ? passages.find(ref=>ref===selected)
  : level.find(node=>sectionContainsReference(node,selected))?.reference;
 const dafLevel = level.some(node=>/ \d+[ab]$/.test(node.reference));
 const sectionLabel = dafLevel ? 'Dapim' : verseLabels ? 'Chapters' : 'Sections';
 const choiceLabel = showPassages ? (verseLabels ? 'verses' : 'passages') : dafLevel ? 'daf sides' : trail.length ? 'sections' : verseLabels ? 'chapters' : 'sections';
 const cols = width >= 960 ? 10 : width >= 640 ? 8 : 5;
 const tileBasis = `${(100 / cols) - 1.4}%` as const;

 function reset() {
  setQuery('');
 }

 function shortLabel(reference: string, label: string) {
  if (showPassages) {
   const prefix = passages[0]?.slice(0, passages[0].lastIndexOf(':') + 1);
   if (prefix && passages.every(ref=>ref.startsWith(prefix))) return reference.slice(prefix.length);
  }
  return reference.match(/ (\d+[ab]?(?::\d+)*)$/)?.[1]
   ?? label.replace(/^(Chapter \/ section|Chapter|Section) /, '');
 }

 const choices = <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    {nodes.map(node => {
     const short = shortLabel(node.reference, node.label);
     const checked = sectionContainsReference(node, selected);
     const isLong = short.length > 6;
     return (
      <Pressable
       key={node.reference}
       accessibilityRole="button"
       accessibilityLabel={node.children.length ? `Expand ${node.reference}` : node.reference}
       accessibilityState={{ selected: checked }}
       onPress={() => {
        if (node.children.length) {
         setTrail(t => [...t, node.reference]);
         reset();
        } else {
         onSelect(node.reference);
        }
       }}
       style={({ pressed }) => ({
        minWidth: isLong ? 96 : 48,
        flexBasis: isLong ? undefined : tileBasis,
        flexGrow: isLong ? 0 : 1,
        maxWidth: isLong ? '100%' : 110,
        flexShrink: isLong ? 1 : undefined,
        height: isLong ? undefined : 44,
        minHeight:44,
        paddingVertical:isLong?10:undefined,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: checked ? colors.ink : pressed ? colors.lineStrong : colors.line,
        borderRadius: 10,
        backgroundColor: checked ? colors.tintStrong : pressed ? colors.tint : colors.white,
        alignItems: 'center',
        justifyContent: 'center',
       })}
      >
       <Text
        numberOfLines={isLong?2:1}
        style={{
         color: checked ? colors.ink : colors.ink,
         fontSize: 14,
         fontWeight: checked ? '700' : '500',
        }}
       >
        {short}{node.children.length ? ' ›' : ''}
       </Text>
      </Pressable>
     );
    })}
   </View>;

 return (
  <View testID="section-outline" style={{ gap: 12 }}>
   <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
     {!!passages.length && (
      <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 9, padding: 3, borderWidth: 1, borderColor: colors.line }}>
       <Pressable
        accessibilityRole="tab"
        accessibilityLabel={sectionLabel} aria-selected={!showPassages} accessibilityState={{ selected: !showPassages }}
        onPress={() => { setTrail([]); setShowPassages(false); reset(); }}
        style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 7, backgroundColor: !showPassages ? colors.white : 'transparent' }}
       >
        <Text style={{ fontSize: 13, fontWeight: '600', color: !showPassages ? colors.ink : colors.muted }}>
         {sectionLabel}
        </Text>
       </Pressable>
       <Pressable
        accessibilityRole="tab"
        accessibilityLabel={verseLabels?'Verses in this section':'Passages in this section'} aria-selected={showPassages} accessibilityState={{ selected: showPassages }}
        onPress={() => { setShowPassages(true); reset(); }}
        style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 7, backgroundColor: showPassages ? colors.white : 'transparent' }}
       >
        <Text style={{ fontSize: 13, fontWeight: '600', color: showPassages ? colors.ink : colors.muted }}>
         {verseLabels ? `Verses (${passages.length})` : `Passages (${passages.length})`}
        </Text>
       </Pressable>
      </View>
     )}
     {!!trail.length && !showPassages && <CompactButton title="All sections" variant="ghost" onPress={()=>{setTrail([]);reset();}}/>}
     {!!trail.length && !showPassages && (
      <CompactButton
       title={`← ${trail[trail.length - 1]}`}
       variant="tint"
       onPress={() => { setTrail(t => t.slice(0, -1)); reset(); }}
      />
     )}
    </View>

    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: width < 520 ? 1 : undefined }}>
     {(
      <TextInput
       accessibilityLabel="Find a chapter or section"
       value={query}
       placeholder={showPassages ? (verseLabels?'Filter verse…':'Filter passage…') : dafLevel ? 'Filter daf (e.g. 23b)…' : 'Filter chapter / section…'}
       placeholderTextColor={colors.subtle}
       onChangeText={setQuery}
       style={{
        minWidth: 150,
        flex: width < 520 ? 1 : undefined,
        height: 34,
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.lineStrong,
        backgroundColor: colors.white,
        fontSize: 13,
        color: colors.ink,
       }}
      />
     )}
     <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '500' }}>
      {nodes.length === total ? total : `${nodes.length} / ${total}`} {choiceLabel}
     </Text>
    </View>
   </View>

   {(long || !!query) && <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'}}>
    {!!query&&<CompactButton title="Clear filter" onPress={()=>setQuery('')}/>}
    {long&&<CompactButton title="Show current selection" disabled={!currentReference} onPress={()=>setQuery(currentReference??'')}/>}
    {long&&<Text style={{color:colors.muted,fontSize:12}}>Scroll or filter to find a section. All choices are included.</Text>}
   </View>}
   {long ? <ScrollView testID="section-choices" nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator style={{height:Math.min(Math.max(60,Math.ceil(nodes.length/cols)*52+16),Math.max(180,Math.min(420,height*.5))),borderWidth:1,borderColor:colors.line,borderRadius:12}} contentContainerStyle={{padding:8}}>{choices}</ScrollView> : choices}

   {!nodes.length && <Paragraph>No sections match this search.</Paragraph>}
  </View>
 );
}
