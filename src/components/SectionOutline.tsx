import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ContentSection } from '../domain/library';
import { filterSections, referenceWithin } from '../domain/reading-navigation';
import { Button, colors, Field, Paragraph } from './ui';

export function SectionOutline({ contents, selected, onSelect, verseLabels = false }: {
 contents: ContentSection[]; selected: string; onSelect: (reference: string) => void; verseLabels?: boolean;
}) {
 const [query, setQuery] = useState(''), [limit, setLimit] = useState(30);
 const filtered = useMemo(() => filterSections(contents, query), [contents, query]);
 return <View testID="section-outline" style={{ gap: 12 }}>
  <Field label="Find a chapter or section" value={query} placeholder="Chapter, daf or exact reference…" onChangeText={value => { setQuery(value); setLimit(30); }} />
  <Paragraph>{contents.length} chapter / section groups</Paragraph>
  {filtered.slice(0, limit).map(node => <OutlineNode key={node.reference} node={node} depth={0} selected={selected} onSelect={onSelect} searching={!!query.trim()} verseLabels={verseLabels} />)}
  {filtered.length > limit && <Button title="Show more chapters" secondary onPress={() => setLimit(n => n + 30)} />}
  {!filtered.length && <Paragraph>No chapters or sections match this search.</Paragraph>}
 </View>;
}
function OutlineNode({ node, depth, selected, onSelect, searching, verseLabels }: {
 node: ContentSection; depth: number; selected: string; onSelect: (reference: string) => void; searching: boolean; verseLabels: boolean;
}) {
 const [expanded, setExpanded] = useState(() => referenceWithin(selected, node.reference)), [limit, setLimit] = useState(35);
 const open = searching || expanded, branch = !!node.children.length;
 const label = node.label.replace('Chapter / section ', verseLabels ? 'Chapter ' : 'Chapter / section ').replace(/^Section /, verseLabels && depth === 1 ? 'Verse ' : 'Section ');
 return <View style={{ borderWidth: 1, borderColor: referenceWithin(selected, node.reference) ? '#9FAE9F' : colors.line, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.white }}>
  <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46 }}>
   {branch ? <Pressable accessibilityRole="button" accessibilityLabel={`${open ? 'Collapse' : 'Expand'} ${node.reference}`} aria-expanded={open} accessibilityState={{ expanded: open }} onPress={() => setExpanded(value => !value)} style={{ flex: 1, padding: 13 }}><Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>{open ? '▾' : '▸'} {label} <Text style={{ color: colors.muted, fontWeight: '400', fontSize: 12 }}>· {node.children.length}</Text></Text></Pressable> : <Pressable accessibilityRole="checkbox" accessibilityLabel={node.reference} aria-checked={selected === node.reference} accessibilityState={{ checked: selected === node.reference }} onPress={() => onSelect(node.reference)} style={{ flex: 1, padding: 13, backgroundColor: selected === node.reference ? '#E8EEE7' : colors.white }}><Text style={{ fontSize: 14, color: colors.ink, fontWeight: selected === node.reference ? '700' : '400' }}>{selected === node.reference ? '✓ ' : ''}{depth ? label : node.reference}</Text></Pressable>}
  </View>
  {branch && open && <View style={{ padding: 10, paddingTop: 0, gap: 7 }}>{node.children.slice(0, limit).map(child => <OutlineNode key={child.reference} node={child} depth={depth + 1} selected={selected} onSelect={onSelect} searching={searching} verseLabels={verseLabels} />)}{node.children.length > limit && <Button title={`More sections in ${node.reference}`} secondary onPress={() => setLimit(n => n + 35)} />}</View>}
 </View>;
}
