import { useContentDimensions } from './ContentViewport';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { ContentSection } from '../domain/library';
import { filterSections, referenceWithin } from '../domain/reading-navigation';
import { colors, CompactButton, Paragraph } from './ui';

const PASSAGE_PAGE_SIZE = 24;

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
 const { width } = useContentDimensions();
 const [query, setQuery] = useState('');
 const [trail, setTrail] = useState<string[]>([]);
 const [page, setPage] = useState(0);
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

 // Keep every chapter together; only deeper verse/comment choices are paged.
 const pageSize = showPassages || trail.length ? PASSAGE_PAGE_SIZE : Math.max(1, nodes.length);
 const pages = Math.max(1, Math.ceil(nodes.length / pageSize));
 const current = Math.min(page, pages - 1);
 const cols = width >= 960 ? 10 : width >= 640 ? 8 : 5;
 const tileBasis = `${(100 / cols) - 1.4}%` as const;

 function reset() {
  setPage(0);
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

 return (
  <View testID="section-outline" style={{ gap: 12 }}>
   <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
     {!!passages.length && (
      <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 9, padding: 3, borderWidth: 1, borderColor: colors.line }}>
       <Pressable
        accessibilityRole="tab"
        accessibilityLabel={verseLabels?'Chapters':'Sections'} aria-selected={!showPassages} accessibilityState={{ selected: !showPassages }}
        onPress={() => { setTrail([]); setShowPassages(false); reset(); }}
        style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 7, backgroundColor: !showPassages ? colors.white : 'transparent' }}
       >
        <Text style={{ fontSize: 13, fontWeight: '600', color: !showPassages ? colors.ink : colors.muted }}>
         {verseLabels ? 'Chapters' : 'Sections'}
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
       placeholder={showPassages ? 'Filter verse…' : 'Filter chapter / daf…'}
       placeholderTextColor={colors.subtle}
       onChangeText={v => { setQuery(v); setPage(0); }}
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
      {nodes.length} {showPassages ? (verseLabels ? 'verses' : 'passages') : (verseLabels ? 'chapters' : 'sections')}
     </Text>
    </View>
   </View>

   <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    {nodes.slice(current * pageSize, (current + 1) * pageSize).map(node => {
     const short = shortLabel(node.reference, node.label);
     const checked = referenceWithin(selected, node.reference);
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
        maxWidth: isLong ? undefined : 110,
        height: 44,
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
        numberOfLines={1}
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
   </View>

   {pages > 1 && (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4 }}>
     <CompactButton
      title="‹ Previous"
      accessibilityLabel="Previous choices"
      disabled={!current}
      onPress={() => setPage(current - 1)}
     />
     <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600' }}>
      Page {current + 1} of {pages}
     </Text>
     <CompactButton
      title="Next ›"
      accessibilityLabel="Next choices"
      disabled={current === pages - 1}
      onPress={() => setPage(current + 1)}
     />
    </View>
   )}

   {!nodes.length && <Paragraph>No sections match this search.</Paragraph>}
  </View>
 );
}
