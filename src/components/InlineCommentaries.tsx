import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { linkedSources, retrieveLibrary } from '../services/library';
import type { LinkedSourceGroup } from '../domain/library';
import type { SourceHit } from '../domain/sources';
import { hitSegments, type ReadingTab } from '../domain/reader';
import { colors, CompactButton, Notice, Paragraph } from './ui';
import { messageOf } from '../services/auth/controller';
import { FormattedPassage } from './FormattedPassage';

function CommentaryPassage({ hit, fontSize }: { hit: SourceHit; fontSize: number }) {
 const segments = useMemo(() => hitSegments(hit), [hit]);
 return (
  <View style={{ gap: 12 }}>
   {segments.map(segment => (
    <View key={segment.reference} style={{ gap: 6 }}>
     {segments.length > 1 && <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '600' }}>{segment.reference}</Text>}
     {segment.text.trim()
      ? <FormattedPassage text={segment.text} format={segment.format} rtl={hit.language === 'he'} fontSize={fontSize} />
      : <Paragraph>No text supplied at this position.</Paragraph>}
    </View>
   ))}
  </View>
 );
}

function Group({ group, sessionId, onTab, onEvidence, onCollect, fontSize }: {
 group: LinkedSourceGroup;
 sessionId: string;
 onTab: (value: Omit<ReadingTab, 'id' | 'hitIds' | 'scrollY'>) => void;
 onEvidence: (hits: SourceHit[]) => void;
 onCollect?: (reference: string, hits: SourceHit[]) => void;
 fontSize: number;
}) {
 const [open, setOpen] = useState(false), [hits, setHits] = useState<SourceHit[]>([]), [count, setCount] = useState(2), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
 const he = group.editions.find(e => e.languageFamilyName === 'hebrew' && e.preferred) ?? group.editions.find(e => e.languageFamilyName === 'hebrew') ?? null;
 const en = group.editions.find(e => e.languageFamilyName === 'english' && e.preferred) ?? group.editions.find(e => e.languageFamilyName === 'english') ?? group.editions.find(e => e.languageFamilyName !== 'hebrew') ?? null;
 const tab = (reference: string) => onTab({ workId: group.id, title: group.title, reference, hebrew: he, english: en });

 useEffect(() => {
  let active = true;
  if (!open) return;
  void Promise.all(group.references.slice(0, count).flatMap(ref => [he, en].filter(e => !!e).map(e => retrieveLibrary(group.id, sessionId, ref.reference, e!))))
   .then(results => { if (active) setHits(results); })
   .catch(e => { if (active) setError(messageOf(e)); })
   .finally(() => { if (active) setBusy(false); });
  return () => { active = false; };
  // Exact choices and group identities are fixed for the life of this row.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [open, count, sessionId, group.id]);

 return (
  <View style={{ backgroundColor: colors.sidebar, borderRadius: 10, borderWidth: 1, borderColor: colors.line, padding: 11, gap: 10 }}>
   <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
    <Pressable
     accessibilityRole="button"
     accessibilityLabel={`${open ? 'Collapse' : 'Expand'} ${group.title}`}
     accessibilityState={{ expanded: open }}
     onPress={() => { setHits([]); setError(null); setBusy(!open); setOpen(x => !x); }}
     style={{ flex: 1, paddingVertical: 4 }}
    >
     <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 13.5 }}>
      {open ? '▾' : '▸'} {group.title} <Text style={{ color: colors.muted, fontWeight: '500' }}>({group.references.length})</Text>
     </Text>
    </Pressable>
    <CompactButton
     title="Open in tab ↗"
     accessibilityLabel={`Open ${group.title} in a tab`}
     variant="ghost"
     onPress={() => tab(group.references[0].reference)}
    />
   </View>

   {open && (
    <>
     {busy && <Paragraph>Opening approved commentary…</Paragraph>}
     {error && <Notice error>{error}</Notice>}
     {hits.map(hit => (
      <View key={hit.id} style={{ gap: 10, backgroundColor: colors.white, borderRadius: 8, borderWidth: 1, borderColor: colors.line, padding: 12 }}>
       <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '600' }}>{hit.canonical_ref} · {hit.version_title}</Text>
       <CommentaryPassage hit={hit} fontSize={fontSize} />
       <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <CompactButton title="Evidence" accessibilityLabel={`Evidence for ${hit.canonical_ref}`} onPress={() => onEvidence([hit])} />
        <CompactButton title="Open in tab ↗" accessibilityLabel={`Open ${hit.canonical_ref} in tab`} onPress={() => tab(hit.canonical_ref)} />
        {onCollect && <CompactButton title="Add to sheet" accessibilityLabel={`Collect ${hit.canonical_ref}`} variant="tint" onPress={() => onCollect(hit.canonical_ref, hits.filter(h => h.canonical_ref === hit.canonical_ref))} />}
       </View>
      </View>
     ))}
     {!busy && count < group.references.length && (
      <View style={{ alignItems: 'flex-start' }}>
       <CompactButton title={`Show more ${group.title} comments`} variant="tint" onPress={() => { setBusy(true); setHits([]); setCount(n => n + 2); }} />
      </View>
     )}
    </>
   )}
  </View>
 );
}

export function InlineCommentaries({ workId, reference, sessionId, onTab, onEvidence, onCollect, tools, fontSize = 21 }: {
 workId: string;
 reference: string;
 sessionId: string;
 onTab: (value: Omit<ReadingTab, 'id' | 'hitIds' | 'scrollY'>) => void;
 onEvidence: (hits: SourceHit[]) => void;
 onCollect?: (reference: string, hits: SourceHit[]) => void;
 tools?: React.ReactNode;
 fontSize?: number;
}) {
 const [open, setOpen] = useState(false), [groups, setGroups] = useState<LinkedSourceGroup[]>([]), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);

 useEffect(() => {
  let active = true;
  if (!open) return;
  void linkedSources(workId, sessionId, reference)
   .then(result => { if (active) setGroups(result); })
   .catch(e => { if (active) setError(messageOf(e)); })
   .finally(() => { if (active) setBusy(false); });
  return () => { active = false; };
 }, [open, workId, reference, sessionId]);

 return (
  <View style={{ gap: 8 }}>
   <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
    <Pressable
     accessibilityRole="button"
     accessibilityLabel={`Commentaries for ${reference}`}
     accessibilityState={{ expanded: open }}
     onPress={() => { setGroups([]); setError(null); setBusy(!open); setOpen(x => !x); }}
     style={{
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 7,
      backgroundColor: open ? colors.accentSoft : colors.tint,
      borderWidth: 1,
      borderColor: open ? colors.accentBorder : colors.tintStrong,
     }}
    >
     <Text style={{ fontSize: 12.5, fontWeight: '700', color: open ? colors.accent : colors.ink }}>
      {open ? '▾' : '▸'} Commentaries
     </Text>
    </Pressable>
    {tools}
   </View>

   {open && (
    <>
     {busy && <Paragraph>Finding approved commentaries…</Paragraph>}
     {error && <Notice error>{error}</Notice>}
     {!busy && !error && !groups.length && <Paragraph>No linked commentaries are currently available in your approved library.</Paragraph>}
     {groups.map(group => (
      <Group key={group.id} group={group} sessionId={sessionId} onTab={onTab} onEvidence={onEvidence} onCollect={onCollect} fontSize={fontSize} />
     ))}
    </>
   )}
  </View>
 );
}
