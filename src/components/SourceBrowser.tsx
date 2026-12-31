import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { browseSources, type ReadingWork, type SourceKind } from '../domain/source-browser';
import { colors, CompactButton, Paragraph } from './ui';

export function SourceBrowser({
 works,
 onChoose,
 onQuickOpen,
 onBrowseAll,
 selectedId,
 currentWorkTitle,
}: {
 works: ReadingWork[];
 onChoose: (work: ReadingWork) => void;
 onQuickOpen?: (work: ReadingWork) => void;
 onBrowseAll?: () => void;
 selectedId?: string;
 currentWorkTitle?: string;
}) {
 const [path, setPath] = useState<string[]>([]);
 const [query, setQuery] = useState('');
 const [kind, setKind] = useState<SourceKind>('ALL');
 const [limit, setLimit] = useState(50);
 const [showRelated, setShowRelated] = useState(true);

 const data = useMemo(() => browseSources(works, path, query, kind), [works, path, query, kind]);
 const relatedCommentaries = useMemo(
  () => (currentWorkTitle ? works.filter(w => w.base_titles?.includes(currentWorkTitle)) : []),
  [works, currentWorkTitle],
 );

 return (
  <View style={{ flex: 1, gap: 10, minHeight: 200 }}>
   {/* Quick Search Input */}
   <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 9, backgroundColor: colors.white, paddingHorizontal: 10, height: 38, gap: 6 }}>
    <Text style={{ color: colors.subtle, fontSize: 13 }}>⌕</Text>
    <TextInput
     accessibilityLabel="Find an approved work"
     value={query}
     placeholder="Search approved works…"
     placeholderTextColor={colors.subtle}
     onChangeText={value => { setQuery(value); setLimit(50); }}
     style={{ flex: 1, fontSize: 13, color: colors.ink, paddingVertical: 4 }}
    />
    {!!query && (
     <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => { setQuery(''); setLimit(50); }} style={{ paddingHorizontal: 4 }}>
      <Text style={{ color: colors.muted, fontSize: 14, fontWeight: '600' }}>×</Text>
     </Pressable>
    )}
   </View>

   {/* Compact Primary / Commentary Filter */}
   <View style={{ flexDirection: 'row', backgroundColor: colors.paper, borderRadius: 9, padding: 3, borderWidth: 1, borderColor: colors.line }}>
    {(['ALL', 'PRIMARY', 'COMMENTARY'] as const).map(value => {
     const label = value === 'ALL' ? 'All' : value === 'PRIMARY' ? 'Primary' : 'Commentaries';
     const active = kind === value;
     return (
      <Pressable
       key={value}
       accessibilityRole="checkbox"
       accessibilityLabel={label}
       aria-checked={active}
       accessibilityState={{ checked: active }}
       onPress={() => { setKind(value); setLimit(50); }}
       style={{
        flex: 1,
        minWidth: 0,
        height: 30,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? colors.ink : 'transparent',
       }}
      >
       <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: active ? colors.white : colors.muted }}>
        {label}
       </Text>
      </Pressable>
     );
    })}
   </View>

   {/* Quick All Books Grid Button */}
   {onBrowseAll && (
    <CompactButton
     title="⊞  All Approved Books"
     accessibilityLabel="Browse all approved books"
     variant="tint"
     onPress={onBrowseAll}
     style={{ justifyContent: 'flex-start', paddingHorizontal: 12, minHeight: 36 }}
    />
   )}

   {/* Breadcrumbs when browsing tree */}
   {!query.trim() && (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 2, paddingHorizontal: 2 }}>
     <Crumb label="Library" active={!path.length} onPress={() => { setPath([]); setLimit(50); }} />
     {path.map((p, i) => (
      <View key={`${p}-${i}`} style={{ flexDirection: 'row', alignItems: 'center' }}>
       <Text style={{ color: colors.subtle, fontSize: 12 }}> / </Text>
       <Crumb label={p} active={i === path.length - 1} onPress={() => { setPath(path.slice(0, i + 1)); setLimit(50); }} />
      </View>
     ))}
    </View>
   )}

   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 5, paddingBottom: 20 }}>
    {/* Context-aware Commentaries on Currently Open Book */}
    {!query.trim() && !path.length && !!relatedCommentaries.length && kind !== 'PRIMARY' && (
     <View style={{ marginBottom: 8, backgroundColor: colors.accentSoft, borderRadius: 10, borderWidth: 1, borderColor: colors.accentBorder, padding: 10, gap: 6 }}>
      <Pressable
       accessibilityRole="button"
       onPress={() => setShowRelated(x => !x)}
       style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
       <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: colors.accent, textTransform: 'uppercase' }}>
        Commentaries on {currentWorkTitle}
       </Text>
       <Text style={{ fontSize: 12, color: colors.accent, fontWeight: '700' }}>
        {showRelated ? '▾' : '▸'} {relatedCommentaries.length}
       </Text>
      </Pressable>
      {showRelated && relatedCommentaries.slice(0, 8).map(work => (
       <Pressable
        key={`rel-${work.id}`}
        accessibilityRole="button"
        accessibilityLabel={`Open commentary ${work.title}`}
        onPress={() => onChoose(work)}
        style={({ pressed }) => ({
         paddingVertical: 7,
         paddingHorizontal: 9,
         borderRadius: 7,
         backgroundColor: selectedId === work.id ? colors.ink : pressed ? colors.white : '#FFFFFFCC',
         flexDirection: 'row',
         alignItems: 'center',
         justifyContent: 'space-between',
         gap: 6,
        })}
       >
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 13, fontWeight: '600', color: selectedId === work.id ? colors.white : colors.ink }}>
         {work.title}
        </Text>
        <Text style={{ fontSize: 12, color: selectedId === work.id ? '#D0DCE5' : colors.accent }}>›</Text>
       </Pressable>
      ))}
     </View>
    )}

    {!works.length && (
     <View style={{ padding: 10 }}>
      <Paragraph>Your administrator needs to allow works and editions before they appear here.</Paragraph>
     </View>
    )}

    {/* Category Rows */}
    {data.categories.map(c => (
     <Pressable
      key={c.title}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${[...path, c.title].join(' / ')}`}
      onPress={() => { setPath([...path, c.title]); setLimit(50); }}
      style={({ pressed }) => ({
       paddingHorizontal: 11,
       paddingVertical: 9,
       borderRadius: 9,
       backgroundColor: pressed ? colors.tint : colors.white,
       borderWidth: 1,
       borderColor: colors.line,
       flexDirection: 'row',
       justifyContent: 'space-between',
       alignItems: 'center',
       gap: 8,
      })}
     >
      <Text numberOfLines={1} style={{ flex: 1, color: colors.ink, fontWeight: '600', fontSize: 14 }}>
       {c.title}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
       <View style={{ backgroundColor: colors.paper, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
        <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '600' }}>{c.count}</Text>
       </View>
       <Text style={{ color: colors.subtle, fontSize: 16 }}>›</Text>
      </View>
     </Pressable>
    ))}

    {/* Approved Work Rows */}
    {data.works.slice(0, limit).map(work => {
     const active = selectedId === work.id;
     return (
      <View
       key={work.id}
       style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 9,
        borderColor: active ? colors.ink : colors.line,
        backgroundColor: active ? colors.tintStrong : colors.white,
        overflow: 'hidden',
       }}
      >
       <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${work.title} · ${work.he_title}`}
        onPress={() => onChoose(work)}
        style={({ pressed }) => ({
         flex: 1,
         paddingHorizontal: 11,
         paddingVertical: 9,
         gap: 2,
         backgroundColor: pressed && !active ? colors.tint : 'transparent',
        })}
       >
        <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 13.5, fontWeight: active ? '700' : '600' }}>
         {work.title}
        </Text>
        {!!work.he_title && (
         <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12.5, textAlign: 'right', writingDirection: 'rtl' }}>
          {work.he_title}
         </Text>
        )}
       </Pressable>
       {onQuickOpen && (
        <Pressable
         accessibilityRole="button"
         accessibilityLabel={`Quick open ${work.title}`}
         onPress={() => onQuickOpen(work)}
         style={({ pressed }) => ({
          paddingHorizontal: 10,
          paddingVertical: 12,
          borderLeftWidth: 1,
          borderColor: colors.line,
          backgroundColor: pressed ? colors.tint : 'transparent',
         })}
        >
         <Text style={{ fontSize: 12, color: colors.muted, fontWeight: '700' }}>↗</Text>
        </Pressable>
       )}
      </View>
     );
    })}

    {data.works.length > limit && (
     <CompactButton
      title={`Show more (${data.works.length - limit} remaining)`}
      variant="ghost"
      onPress={() => setLimit(n => n + 50)}
     />
    )}

    {!!works.length && !data.categories.length && !data.works.length && (
     <View style={{ padding: 10 }}>
      <Paragraph>No approved works match. Try another search or category.</Paragraph>
     </View>
    )}
   </ScrollView>
  </View>
 );
}

function Crumb({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
 return (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingVertical: 4, paddingHorizontal: 2 }}>
   <Text style={{ fontSize: 12, color: active ? colors.ink : colors.muted, fontWeight: active ? '700' : '500' }}>
    {label}
   </Text>
  </Pressable>
 );
}
